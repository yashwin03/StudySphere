import logging
import sys
import threading
import fitz

logger = logging.getLogger(__name__)

_reader = None
_reader_lock = threading.Lock()


def _get_reader():
    """Load the EasyOCR model once per process; it takes seconds and ~100 MB."""
    global _reader
    with _reader_lock:
        if _reader is None:
            import easyocr

            _reader = easyocr.Reader(
                ["en"],
                gpu=False,
                verbose=False,
            )
        return _reader


def extract_text_with_ocr(file_path: str) -> str:
    # Ensure stdout/stderr don't crash on Windows with cp1252 when easyocr prints progress bars
    try:
        if hasattr(sys.stdout, "reconfigure"):
            sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        if hasattr(sys.stderr, "reconfigure"):
            sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

    try:
        reader = _get_reader()

        doc = fitz.open(file_path)
        pages_text = []

        try:
            for page in doc:
                pixmap = page.get_pixmap(
                    matrix=fitz.Matrix(2, 2)
                )

                image_bytes = pixmap.tobytes("png")

                results = reader.readtext(
                    image_bytes,
                    detail=0,
                )

                page_text = "\n".join(str(result) for result in results)

                if page_text.strip():
                    pages_text.append(page_text)

        finally:
            doc.close()

        return "\n\n".join(pages_text).strip()

    except Exception as exc:
        logger.warning("OCR extraction failed for %s: %s", file_path, exc)
        return ""
