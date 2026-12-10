from pathlib import Path
import os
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



UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(
    parents=True,
    exist_ok=True,
)


@router.post(
    "/",
    response_model=ResourceResponse,
    status_code=201,
)
async def upload_resource(
    title: str = Form(...),
    description: str | None = Form(None),
    subject: str | None = Form(None),
    semester: int | None = Form(None),
    university: str | None = Form(None),
    college: str | None = Form(None),
    branch: str | None = Form(None),
    current_user=Depends(get_current_user),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    if not file.filename:
        raise HTTPException(
            status_code=400,
            detail="File name is missing",
        )

    safe_filename = Path(file.filename).name
    if not safe_filename or safe_filename in (".", ".."):
        raise HTTPException(
            status_code=400,
            detail="Invalid filename",
        )

    is_pdf = file.content_type == "application/pdf" or safe_filename.lower().endswith(".pdf")
    file_path = UPLOAD_DIR / (uuid4().hex + (".pdf" if is_pdf else ""))
    extracted_text = ""
    try:
        with file_path.open("xb") as buffer:
            size = 0
            while chunk := await file.read(1024 * 1024):
                size += len(chunk)
                if size > 50 * 1024 * 1024:
                    raise HTTPException(status_code=413, detail="File exceeds 50 MB.")
                buffer.write(chunk)

        if is_pdf:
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
        file_type=(
            file.content_type
            or "application/octet-stream"
        ),
        subject=subject,
        semester=semester,
        university=university,
        college=college,
        branch=branch,
        uploader_id=current_user.id,
        extracted_text=extracted_text,
    )

    if extracted_text:
        index_document(
            resource_id=resource.id,
            text=extracted_text,
        )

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
    resource = delete_resource(
        uploader_id=current_user.id,
        db=db,
        resource_id=resource_id,
    )

    if not resource:
        raise HTTPException(
            status_code=404,
            detail="Resource not found",
        )

    # Synchronize FAISS vector store by removing deleted resource vectors
    vector_store.delete_resource_vectors(resource_id)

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

    # Validate file path remains inside UPLOAD_DIR
    try:
        abs_upload_dir = UPLOAD_DIR.resolve()
        abs_file_path = Path(resource.file_path).resolve()
        if not abs_file_path.is_relative_to(abs_upload_dir):
            raise HTTPException(
                status_code=403,
                detail="Access denied.",
            )
    except Exception:
        raise HTTPException(
            status_code=400,
            detail="Invalid file path structure.",
        )

    if not os.path.exists(resource.file_path):
        raise HTTPException(
            status_code=404,
            detail="File is no longer available on disk.",
        )

    disposition = "inline" if inline else "attachment"
    return FileResponse(
        path=resource.file_path,
        filename=resource.file_name,
        media_type=resource.file_type or "application/octet-stream",
        content_disposition_type=disposition,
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
