from uuid import UUID
from pydantic import BaseModel, ConfigDict

class PropertyIdentifier(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    scheme: str
    value: str
    jurisdiction_code: str | None = None

class PropertySearchItem(BaseModel):
    id: UUID
    canonical_address: str | None = None
    identifiers: list[PropertyIdentifier] = []
