import io
import os
import re
from dataclasses import dataclass

import fitz
import pytesseract
from PIL import Image
from pytesseract import Output

EXTRACTOR_VERSION = "page-extractor-1.0.0"
MAX_PAGES = 100
MAX_PAGE_TEXT_CHARS = 1_000_000


@dataclass
class PageResult:
    page_number: int
    text: str
    method: str
    ocr_engine: str | None = None
    ocr_language: str | None = None
    mean_ocr_confidence: float | None = None


def validate_page_count(page_count: int) -> None:
    if page_count < 1 or page_count > MAX_PAGES:
        raise ValueError("page_limit_exceeded")


def _clean_text(value: str) -> str:
    value = value.replace("\x00", "")
    value = re.sub(r"\r\n?", "\n", value)
    value = re.sub(r"[ \t]+\n", "\n", value)
    return value.strip()[:MAX_PAGE_TEXT_CHARS]


def _ocr_image(image: Image.Image, page_number: int, languages: str) -> PageResult:
    image = image.convert("RGB")
    data = pytesseract.image_to_data(
        image, lang=languages, output_type=Output.DICT
    )
    text = _clean_text(pytesseract.image_to_string(image, lang=languages))
    confidences = []
    for raw in data.get("conf", []):
        try:
            confidence = float(raw)
            if confidence >= 0:
                confidences.append(confidence / 100.0)
        except (TypeError, ValueError):
            continue
    mean_confidence = sum(confidences) / len(confidences) if confidences else None
    return PageResult(
        page_number=page_number,
        text=text,
        method="ocr",
        ocr_engine=f"tesseract-{pytesseract.get_tesseract_version()}",
        ocr_language=languages,
        mean_ocr_confidence=mean_confidence,
    )


def extract_pages(content: bytes, mime_type: str) -> list[PageResult]:
    languages = os.getenv("OCR_LANGUAGES", "eng")
    results: list[PageResult] = []

    if mime_type == "application/pdf":
        with fitz.open(stream=content, filetype="pdf") as pdf:
            if pdf.needs_pass:
                raise ValueError("encrypted_pdf")
            validate_page_count(pdf.page_count)
            for index, page in enumerate(pdf, start=1):
                text = _clean_text(page.get_text("text"))
                if text:
                    results.append(PageResult(index, text, "embedded_text"))
                else:
                    pix = page.get_pixmap(matrix=fitz.Matrix(2, 2), alpha=False)
                    image = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
                    results.append(_ocr_image(image, index, languages))
    elif mime_type in {"image/jpeg", "image/png"}:
        image = Image.open(io.BytesIO(content))
        results.append(_ocr_image(image, 1, languages))
    else:
        raise ValueError("unsupported_mime_type")

    return results
