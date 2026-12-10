from pathlib import Path
import logging
from uuid import uuid4
from pypdf.errors import PdfReadError

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    UploadFile,
)
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.auth_dependency import get_current_user
from app.db.database import get_db
from app.schemas.resource import ResourceResponse
from app.services.resource_service import (
    create_resource,
    get_resource,
    get_resources,
    update_resource,
    delete_resource,
)

from app.ai.extraction.pdf_extractor import (
    extract_text_from_pdf,
    pdf_needs_ocr,
)

from app.ai.extraction.ocr_service import (
    extract_text_with_ocr,
)

from app.ai.processing.indexer import index_document
from app.ai.vector_store.faiss_store import vector_store
from app.ai.prompt_generation.prompt_generator import generate_study_prompt
from app.schemas.study_prompt import StudyPromptResponse


router = APIRouter(
    prefix="/resources",
    tags=["Resources"],
)



logger = logging.getLogger(__name__)

PDF_MAGIC = b"%PDF-"
MAX_UPLOAD_BYTES = 50 * 1024 * 1024

UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(
    parents=True,
    exist_ok=True,
)


def _resolve_upload_path(stored_path: str) -> Path | None:
    """Absolute path of a stored upload, or None if it escapes UPLOAD_DIR."""
    try:
        candidate = Path(stored_path).resolve()
    except (OSError, RuntimeError):
        return None
    if not candidate.is_relative_to(UPLOAD_DIR.resolve()):
        return None
    return candidate



@router.post(
    "/",
    response_model=ResourceResponse,
    status_code=201,
)
def upload_resource(
    title: str = Form(..., max_length=255),
    description: str | None = Form(None),
    subject: str | None = Form(None, max_length=255),
    semester: int | None = Form(None, ge=1, le=12),
    university: str | None = Form(None, max_length=255),
    college: str | None = Form(None, max_length=255),
    branch: str | None = Form(None, max_length=100),
    current_user=Depends(get_current_user),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    # A plain `def` endpoint: FastAPI runs it on a worker thread, so the slow
    # PDF parsing, OCR and embedding below no longer freeze the event loop
    # (and with it every other user's requests).
    title = title.strip()
    if not title:
        raise HTTPException(status_code=422, detail="Title is required.")

    if not file.filename:
        raise HTTPException(status_code=400, detail="File name is missing")

    safe_filename = Path(file.filename).name
    if not safe_filename or safe_filename in (".", ".."):
        raise HTTPException(status_code=400, detail="Invalid filename")

    # Only PDFs are processed by the AI pipeline. Accepting anything else also
    # let users upload HTML that would later be served back from our origin.
    if not safe_filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=415, detail="Only PDF files can be uploaded.")

    head = file.file.read(len(PDF_MAGIC))
    if head != PDF_MAGIC:
        raise HTTPException(status_code=415, detail="This file is not a valid PDF.")
    file.file.seek(0)

    file_path = UPLOAD_DIR / f"{uuid4().hex}.pdf"
    extracted_text = ""
    try:
        with file_path.open("xb") as buffer:
            size = 0
            while chunk := file.file.read(1024 * 1024):
                size += len(chunk)
                if size > MAX_UPLOAD_BYTES:
                    raise HTTPException(status_code=413, detail="File exceeds 50 MB.")
                buffer.write(chunk)

        try:
            extracted_text = extract_text_from_pdf(str(file_path))
            if pdf_needs_ocr(str(file_path), extracted_text):
                extracted_text = extract_text_with_ocr(str(file_path)) or extracted_text
        except (PdfReadError, ValueError, RuntimeError, OSError) as exc:
            raise HTTPException(status_code=422, detail="Unable to read this PDF.") from exc
    except Exception:
        file_path.unlink(missing_ok=True)
        raise

    resource = create_resource(
        db=db,
        title=title,
        description=description,
        file_name=safe_filename,
        file_path=str(file_path),
        file_type="application/pdf",
        subject=subject,
        semester=semester,
        university=university,
        college=college,
        branch=branch,
        uploader_id=current_user.id,
        extracted_text=extracted_text,
    )

    if extracted_text:
        try:
            index_document(resource_id=resource.id, text=extracted_text)
        except Exception as exc:
            # Don't leave a resource that exists but can never be found by
            # search or chat: undo the upload and report the failure.
            logger.exception("Indexing failed for resource %s", resource.id)
            vector_store.delete_resource_vectors(resource.id)
            db.delete(resource)
            db.commit()
            file_path.unlink(missing_ok=True)
            raise HTTPException(
                status_code=500,
                detail="The PDF was received but could not be indexed. Please try again.",
            ) from exc

    return resource


@router.get(
    "/",
    response_model=list[ResourceResponse],
)
def list_resources(
    subject: str | None = None,
    semester: int | None = None,
    university: str | None = None,
    college: str | None = None,
    branch: str | None = None,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return get_resources(
        db=db,
        subject=subject,
        semester=semester,
        university=university,
        college=college,
        branch=branch,
    )


@router.get(
    "/{resource_id}",
    response_model=ResourceResponse,
)
def resource_details(
    resource_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    resource = get_resource(
        db=db,
        resource_id=resource_id,
    )

    if not resource:
        raise HTTPException(
            status_code=404,
            detail="Resource not found",
        )

    return resource


@router.patch(
    "/{resource_id}",
    response_model=ResourceResponse,
)
def update_resource_route(
    resource_id: int,
    title: str | None = Form(None),
    description: str | None = Form(None),
    subject: str | None = Form(None),
    semester: int | None = Form(None),
    university: str | None = Form(None),
    college: str | None = Form(None),
    branch: str | None = Form(None),
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    resource = update_resource(
        uploader_id=current_user.id,
        db=db,
        resource_id=resource_id,
        title=title,
        description=description,
        subject=subject,
        semester=semester,
        university=university,
        college=college,
        branch=branch,
    )

    if not resource:
        raise HTTPException(
            status_code=404,
            detail="Resource not found",
        )

    return resource


@router.delete(
    "/{resource_id}",
)
def delete_resource_route(
    resource_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    deleted_file_path = delete_resource(
        uploader_id=current_user.id,
        db=db,
        resource_id=resource_id,
    )

    if deleted_file_path is None:
        raise HTTPException(
            status_code=404,
            detail="Resource not found",
        )

    # Synchronize FAISS vector store by removing deleted resource vectors
    vector_store.delete_resource_vectors(resource_id)

    # Remove the uploaded file too, but only if it really lives in UPLOAD_DIR.
    stored = _resolve_upload_path(deleted_file_path)
    if stored is not None:
        stored.unlink(missing_ok=True)

    return {
        "success": True,
        "message": "Resource deleted successfully",
    }


@router.get(
    "/{resource_id}/download",
)
def download_resource(
    resource_id: int,
    inline: bool = False,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Stream the original uploaded file as an attachment or inline.

    - Any authenticated user may download/preview any resource.
    - Returns 404 if the resource record is missing.
    - Returns 404 if the file is no longer present on disk.
    """
    resource = get_resource(db=db, resource_id=resource_id)

    if not resource:
        raise HTTPException(status_code=404, detail="Resource not found.")

    file_path = _resolve_upload_path(resource.file_path)
    if file_path is None:
        raise HTTPException(status_code=403, detail="Access denied.")

    if not file_path.is_file():
        raise HTTPException(
            status_code=404,
            detail="File is no longer available on disk.",
        )

    # Only real PDFs (checked by content, not by the stored type) may be shown
    # inline. Any other legacy upload is forced to download as opaque bytes so
    # a stored HTML/SVG file can never run as a page on this origin.
    with file_path.open("rb") as handle:
        is_pdf = handle.read(len(PDF_MAGIC)) == PDF_MAGIC

    headers = {"X-Content-Type-Options": "nosniff"}
    if not is_pdf:
        headers["Content-Security-Policy"] = "sandbox"

    return FileResponse(
        path=file_path,
        filename=resource.file_name,
        media_type="application/pdf" if is_pdf else "application/octet-stream",
        content_disposition_type="inline" if (inline and is_pdf) else "attachment",
        headers=headers,
    )


@router.post(
    "/{resource_id}/study-prompt",
    response_model=StudyPromptResponse,
    summary="Generate a comprehensive study prompt from a resource's document content",
)
def generate_resource_study_prompt(
    resource_id: int,
    current_user=Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Generate a ready-to-use master study prompt from the resource's extracted text.

    The returned prompt is structured to work with any major AI assistant
    (ChatGPT, Claude, Gemini). It includes ROLE, LEARNING OBJECTIVES,
    DOCUMENT ANALYSIS, TEACHING STYLE, EXAM PREP, and embedded document content.

    Returns 422 if the resource has no extractable text.
    Returns 503 if the LLM is unavailable — never returns a mock/fake response.
    """
    resource = get_resource(db=db, resource_id=resource_id)

    if not resource:
        raise HTTPException(
            status_code=404,
            detail="Resource not found.",
        )

    prompt_text = generate_study_prompt(
        extracted_text=resource.extracted_text or "",
        resource_title=resource.title,
    )

    return StudyPromptResponse(
        resource_id=resource.id,
        title=resource.title,
        prompt=prompt_text,
        character_count=len(prompt_text),
        extracted_text_length=len(resource.extracted_text or ""),
    )

