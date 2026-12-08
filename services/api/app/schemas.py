from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class PropertyIdentifier(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    scheme: str
    value: str
    jurisdiction_code: str | None = None


class PropertySearchItem(BaseModel):
    id: UUID
    canonical_address: str | None = None
    identifiers: list[PropertyIdentifier] = Field(default_factory=list)


class DocumentMetadata(BaseModel):
    id: UUID
    property_id: UUID
    original_filename: str
    mime_type: str
    file_size_bytes: int
    checksum_sha256: str
    uploaded_at: datetime | None = None
    source_type: str
    verification_state: str
