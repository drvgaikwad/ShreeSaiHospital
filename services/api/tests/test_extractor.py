import fitz
import pytest

from app.extractor import extract_pages, validate_page_count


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


@pytest.mark.parametrize("page_count", [0, 101])
def test_rejects_page_counts_outside_supported_range(page_count):
    with pytest.raises(ValueError, match="page_limit_exceeded"):
        validate_page_count(page_count)


def test_accepts_supported_page_count():
    validate_page_count(1)
    validate_page_count(100)


def test_rejects_unsupported_mime():
    with pytest.raises(ValueError, match="unsupported_mime_type"):
        extract_pages(b"data", "text/plain")
