from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI(title="India Property Intelligence API", version="0.1.0")

class Capability(BaseModel):
    name: str
    status: str
    note: str

@app.get("/health")
def health():
    return {"status": "ok", "service": "property-intelligence-api"}

@app.get("/v1/capabilities", response_model=list[Capability])
def capabilities():
    return [
        Capability(name="property_search", status="scaffold", note="No live land-record connector is configured."),
        Capability(name="document_extraction", status="planned", note="Uploaded source documents must remain traceable."),
        Capability(name="ownership_timeline", status="planned", note="Historical events will be retained, not overwritten."),
    ]
