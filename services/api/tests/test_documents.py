import pytest
from fastapi.testclient import TestClient
from fastapi import HTTPException

from app.main import app
from app.storage import detect_document_type, safe_original_filename

client = TestClient(app)


def test_detects_pdf_from_signature():
    assert detect_document_type(b"%PDF-1.7") == "application/pdf"


def test_detects_jpeg_from_signature():
    assert detect_document_type(b"\xff\xd8\xff\xe0") == "image/jpeg"


def test_detects_png_from_signature():
    assert detect_document_type(b"\x89PNG\r\n\x1a\nrest") == "image/png"


def test_rejects_unknown_signature():
    with pytest.raises(HTTPException) as error:
        detect_document_type(b"not a document")
    assert error.value.status_code == 415


def test_filename_is_reduced_to_safe_basename():
    assert safe_original_filename("../../private/title.pdf") == "title.pdf"
    assert safe_original_filename(r"C:\\temp\\title.pdf") == "title.pdf"


def test_document_upload_is_disabled_by_default(monkeypatch):
    monkeypatch.delenv("ENABLE_DOCUMENT_UPLOADS", raising=False)
    response = client.post(
        "/v1/properties/00000000-0000-0000-0000-000000000001/documents",
        files={"file": ("title.pdf", b"%PDF-1.7", "application/pdf")},
    )
    assert response.status_code == 503
    assert "disabled" in response.json()["detail"]
