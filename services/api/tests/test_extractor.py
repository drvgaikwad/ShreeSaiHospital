import fitz
import pytest

from app.extractor import MAX_PAGES, extract_pages


def test_extracts_embedded_pdf_text_with_page_number():
    pdf = fitz.open()
    page = pdf.new_page()
    page.insert_text((72, 72), "Property deed page one")
    content = pdf.tobytes()
    pdf.close()

    pages = extract_pages(content, "application/pdf")

    assert len(pages) == 1
    assert pages[0].page_number == 1
    assert pages[0].method == "embedded_text"
    assert "Property deed page one" in pages[0].text


def test_rejects_empty_pdf():
    pdf = fitz.open()
    content = pdf.tobytes()
    pdf.close()

    with pytest.raises(ValueError, match="page_limit_exceeded"):
        extract_pages(content, "application/pdf")


def test_rejects_unsupported_mime():
    with pytest.raises(ValueError, match="unsupported_mime_type"):
        extract_pages(b"data", "text/plain")
