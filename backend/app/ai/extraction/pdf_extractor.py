from pathlib import Path

import fitz
from pypdf import PdfReader


def extract_text_from_pdf(file_path: str) -> str:
    path = Path(file_path)

    if not path.exists():
        raise FileNotFoundError(
            f"File not found: {file_path}"
        )

    if path.suffix.lower() != ".pdf":
        raise ValueError(
            "Only PDF files are supported"
        )

    reader = PdfReader(str(path))

    pages = []

    for page in reader.pages:
        text = page.extract_text()

        if text:
            pages.append(text)

    extracted_text = "\n\n".join(pages).strip()

    return extracted_text


def pdf_needs_ocr(
    file_path: str,
    extracted_text: str,
    min_chars_per_page: int = 50,
) -> bool:
    """
    Determine whether a PDF probably needs OCR based on page count
    and amount of extracted text.
    """
    cleaned_text = extracted_text.strip()

    path = Path(file_path)
    if not path.exists():
        return False

    doc = fitz.open(file_path)

    try:
        num_pages = len(doc)
        if num_pages == 0:
            return False

        return len(cleaned_text) < (num_pages * min_chars_per_page)
    except Exception:
        return not bool(cleaned_text)
    finally:
        doc.close()