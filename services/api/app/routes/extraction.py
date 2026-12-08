import hashlib
import os
from pathlib import Path
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.engine import Connection

from app.db import get_connection
from app.extractor import EXTRACTOR_VERSION, extract_pages

router = APIRouter(tags=["document-extraction"])


def _enabled() -> bool:
    return os.getenv("ENABLE_DOCUMENT_EXTRACTION", "false").lower() == "true"


def _load_document(storage_dir: str, object_key: str) -> bytes:
    root = Path(storage_dir).resolve()
    path = (root / object_key).resolve()
    if not path.is_relative_to(root) or not path.is_file():
        raise HTTPException(status_code=404, detail="Stored document object not found.")
    return path.read_bytes()


@router.post("/documents/{document_id}/extract")
def extract_document(
    document_id: UUID,
    connection: Connection = Depends(get_connection),
):
    if not _enabled():
        raise HTTPException(status_code=503, detail="Document extraction is disabled on this deployment.")

    row = connection.execute(text("""
        SELECT id, object_key, checksum_sha256, mime_type
        FROM documents WHERE id = :document_id
    """), {"document_id": document_id}).mappings().first()
    connection.commit()
    if row is None:
        raise HTTPException(status_code=404, detail="Document not found.")

    storage_dir = os.getenv("DOCUMENT_STORAGE_DIR", "/data/documents")
    content = _load_document(storage_dir, row["object_key"])
    actual_checksum = hashlib.sha256(content).hexdigest()
    if actual_checksum != row["checksum_sha256"]:
        raise HTTPException(status_code=409, detail="Stored document checksum mismatch; extraction refused.")

    try:
        pages = extract_pages(content, row["mime_type"])
    except ValueError as exc:
        code = str(exc)
        raise HTTPException(status_code=422, detail=f"Document cannot be extracted: {code}.") from exc
    except Exception as exc:
        raise HTTPException(status_code=422, detail="Document extraction failed; verify file integrity and OCR language installation.") from exc

    job_id = uuid4()
    with connection.begin():
        connection.execute(text("""
            INSERT INTO document_extraction_jobs
                (id, document_id, input_checksum_sha256, extractor_version, status, page_count)
            VALUES (:id, :document_id, :checksum, :version, 'completed', :page_count)
        """), {
            "id": job_id, "document_id": document_id, "checksum": actual_checksum,
            "version": EXTRACTOR_VERSION, "page_count": len(pages),
        })
        for page in pages:
            connection.execute(text("""
                INSERT INTO document_pages
                    (extraction_job_id, document_id, page_number, extracted_text,
                     extraction_method, ocr_engine, ocr_language,
                     mean_ocr_confidence, character_count)
                VALUES
                    (:job_id, :document_id, :page_number, :text, :method,
                     :ocr_engine, :ocr_language, :confidence, :character_count)
            """), {
                "job_id": job_id, "document_id": document_id,
                "page_number": page.page_number, "text": page.text,
                "method": page.method, "ocr_engine": page.ocr_engine,
                "ocr_language": page.ocr_language,
                "confidence": page.mean_ocr_confidence,
                "character_count": len(page.text),
            })

    return {
        "job_id": job_id,
        "document_id": document_id,
        "status": "completed",
        "extractor_version": EXTRACTOR_VERSION,
        "page_count": len(pages),
        "pages": [{
            "page_number": page.page_number,
            "character_count": len(page.text),
            "method": page.method,
            "mean_ocr_confidence": page.mean_ocr_confidence,
        } for page in pages],
        "notice": "OCR/text extraction is unverified source transcription, not a legal finding.",
    }


@router.get("/documents/{document_id}/pages")
def list_extracted_pages(
    document_id: UUID,
    connection: Connection = Depends(get_connection),
):
    if not _enabled():
        raise HTTPException(status_code=503, detail="Document extraction is disabled on this deployment.")
    rows = connection.execute(text("""
        SELECT p.page_number, p.extracted_text, p.extraction_method,
               p.ocr_engine, p.ocr_language, p.mean_ocr_confidence,
               p.character_count, j.extractor_version, j.completed_at
        FROM document_pages p
        JOIN document_extraction_jobs j ON j.id = p.extraction_job_id
        WHERE p.document_id = :document_id
          AND j.status = 'completed'
          AND j.id = (
              SELECT latest.id
              FROM document_extraction_jobs latest
              WHERE latest.document_id = p.document_id
                AND latest.status = 'completed'
              ORDER BY latest.completed_at DESC, latest.id DESC
              LIMIT 1
          )
        ORDER BY p.page_number
    """), {"document_id": document_id}).mappings().all()
    return [dict(row) for row in rows]
