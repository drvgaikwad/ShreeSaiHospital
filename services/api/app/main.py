from fastapi import FastAPI
from app.routes.properties import router as properties_router

app = FastAPI(
    title="India Property Intelligence API",
    version="0.2.0",
    description=(
        "Evidence-led property research API. Search results identify records; "
        "they do not by themselves establish legal ownership."
    ),
)

@app.get("/health", tags=["system"])
def health():
    return {"status": "ok", "service": "property-intelligence-api"}

@app.get("/v1/capabilities", tags=["system"])
def capabilities():
    return [
        {"name": "property_search", "status": "available_when_database_configured",
         "note": "Exact identifier and address-text search; no live land-record connector is configured."},
        {"name": "document_extraction", "status": "planned",
         "note": "Extracted facts will retain source document and page provenance."},
        {"name": "ownership_timeline", "status": "planned",
         "note": "Historical ownership events are append-only and require evidence review."},
    ]

app.include_router(properties_router, prefix="/v1")
