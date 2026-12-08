import os
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy import text
from sqlalchemy.engine import Connection

from app.db import get_connection
from app.schemas import DocumentMetadata
from app.storage import delete_object, safe_original_filename, store_upload

router = APIRouter(tags=["documents"])


def _uploads_enabled() -> bool:
    return os.getenv("ENABLE_DOCUMENT_UPLOADS", "false").lower() == "true"


def _storage_dir() -> str:
    return os.getenv("DOCUMENT_STORAGE_DIR", "/data/documents")


@router.post("/properties/{property_id}/documents", response_model=DocumentMetadata, status_code=201)
async def upload_property_document(
    property_id: UUID,
    file: UploadFile = File(...),
    connection: Connection = Depends(get_connection),
):
    if not _uploads_enabled():
        await file.close()
        raise HTTPException(status_code=503, detail="Document uploads are disabled on this deployment.")

    filename = safe_original_filename(file.filename)
    try:
        stored = await store_upload(file, _storage_dir())
    finally:
        await file.close()

    source_id = uuid4()
    document_id = uuid4()
    uploaded_at = None

    try:
        with connection.begin():
            exists = connection.execute(
                text("SELECT 1 FROM properties WHERE id = :property_id"),
                {"property_id": property_id},
            ).first()
            if exists is None:
                raise HTTPException(status_code=404, detail="Property record not found.")
            connection.execute(text("""
                INSERT INTO sources
                    (id, source_type, source_name, retrieved_at, permission_basis, checksum_sha256)
                VALUES
                    (:id, 'customer_upload', :name, now(), 'customer_upload', :checksum)
            """), {
                "id": source_id, "name": filename,
                "checksum": stored["checksum_sha256"],
            })
            inserted = connection.execute(text("""
                INSERT INTO documents
                    (id, property_id, source_id, object_key, checksum_sha256,
                     mime_type, original_filename, file_size_bytes)
                VALUES
                    (:id, :property_id, :source_id, :object_key, :checksum,
                     :mime_type, :filename, :file_size)
                RETURNING uploaded_at
            """), {
                "id": document_id, "property_id": property_id, "source_id": source_id,
                "object_key": stored["object_key"], "checksum": stored["checksum_sha256"],
                "mime_type": stored["mime_type"], "filename": filename,
                "file_size": stored["file_size_bytes"],
            })
            uploaded_at = inserted.scalar_one()
    except HTTPException:
        delete_object(_storage_dir(), stored["object_key"])
        raise
    except Exception as exc:
        delete_object(_storage_dir(), stored["object_key"])
        raise HTTPException(status_code=503, detail="Document metadata could not be saved.") from exc

    return {
        "id": document_id,
        "property_id": property_id,
        "original_filename": filename,
        "mime_type": stored["mime_type"],
        "file_size_bytes": stored["file_size_bytes"],
        "checksum_sha256": stored["checksum_sha256"],
        "uploaded_at": uploaded_at,
        "source_type": "customer_upload",
        "verification_state": "unverified",
    }


@router.get("/properties/{property_id}/documents", response_model=list[DocumentMetadata])
def list_property_documents(
    property_id: UUID,
    connection: Connection = Depends(get_connection),
):
    rows = connection.execute(text("""
        SELECT d.id, d.property_id,
               COALESCE(d.original_filename, 'legacy-document') AS original_filename,
               d.mime_type, d.file_size_bytes, d.checksum_sha256, d.uploaded_at,
               s.source_type, 'unverified' AS verification_state
        FROM documents d
        LEFT JOIN sources s ON s.id = d.source_id
        WHERE d.property_id = :property_id
        ORDER BY d.uploaded_at DESC
    """), {"property_id": property_id}).mappings().all()
    return [dict(row) for row in rows]
