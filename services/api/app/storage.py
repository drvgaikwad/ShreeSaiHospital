import hashlib
import os
import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile

MAX_DOCUMENT_BYTES = 25 * 1024 * 1024
CHUNK_BYTES = 1024 * 1024

SIGNATURES = (
    (b"%PDF-", "application/pdf"),
    (b"\xff\xd8\xff", "image/jpeg"),
    (b"\x89PNG\r\n\x1a\n", "image/png"),
)


def detect_document_type(header: bytes) -> str:
    for signature, mime_type in SIGNATURES:
        if header.startswith(signature):
            return mime_type
    raise HTTPException(status_code=415, detail="Only PDF, JPEG, and PNG documents are accepted.")


def safe_original_filename(filename: str | None) -> str:
    candidate = (filename or "uploaded-document").replace("\\", "/").split("/")[-1]
    candidate = "".join(char for char in candidate if char.isprintable() and char not in "/\\")
    candidate = candidate.strip(" .")
    return (candidate or "uploaded-document")[:180]


async def store_upload(upload: UploadFile, storage_dir: str) -> dict:
    root = Path(storage_dir).resolve()
    objects = root / "objects"
    objects.mkdir(parents=True, exist_ok=True)
    object_id = uuid.uuid4().hex
    temporary = objects / (object_id + ".part")
    destination = objects / object_id
    digest = hashlib.sha256()
    size = 0
    header = bytearray()

    try:
        with temporary.open("xb") as output:
            while True:
                chunk = await upload.read(CHUNK_BYTES)
                if not chunk:
                    break
                size += len(chunk)
                if size > MAX_DOCUMENT_BYTES:
                    raise HTTPException(status_code=413, detail="Document exceeds the 25 MB upload limit.")
                if len(header) < 16:
                    header.extend(chunk[: 16 - len(header)])
                digest.update(chunk)
                output.write(chunk)

        mime_type = detect_document_type(bytes(header))
        declared_type = upload.content_type
        if declared_type in {"application/pdf", "image/jpeg", "image/png"} and declared_type != mime_type:
            raise HTTPException(status_code=415, detail="The declared file type does not match its content.")
        os.replace(temporary, destination)
        return {
            "object_key": "objects/" + object_id,
            "checksum_sha256": digest.hexdigest(),
            "file_size_bytes": size,
            "mime_type": mime_type,
        }
    except Exception:
        temporary.unlink(missing_ok=True)
        destination.unlink(missing_ok=True)
        raise


def delete_object(storage_dir: str, object_key: str) -> None:
    root = Path(storage_dir).resolve()
    candidate = (root / object_key).resolve()
    if candidate.is_relative_to(root):
        candidate.unlink(missing_ok=True)
