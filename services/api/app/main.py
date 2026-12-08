import os

from fastapi import FastAPI
from app.routes.documents import router as documents_router
from app.routes.extraction import router as extraction_router
from app.routes.facts import router as facts_router
from app.routes.properties import router as properties_router

app = FastAPI(
    title="India Property Intelligence API",
    version="0.4.0",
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
    uploads_enabled = os.getenv("ENABLE_DOCUMENT_UPLOADS", "false").lower() == "true"
    extraction_enabled = os.getenv("ENABLE_DOCUMENT_EXTRACTION", "false").lower() == "true"
    return [
        {"name": "property_search", "status": "available_when_database_configured",
         "note": "Exact identifier and address-text search; no live land-record connector is configured."},
        {"name": "document_upload", "status": "enabled_for_local_development" if uploads_enabled else "disabled",
         "note": "Customer uploads are hash-verified and stored as unverified source evidence."},
        {"name": "document_page_extraction", "status": "enabled_for_local_development" if extraction_enabled else "disabled",
         "note": "Embedded PDF text or OCR transcription is stored page-by-page with engine and version provenance; output is not legally verified."},
        {"name": "structured_fact_extraction", "status": "enabled_for_local_development" if extraction_enabled else "disabled",
         "note": "Facts will be separately reviewed and linked to exact document pages."},
        {"name": "ownership_timeline", "status": "planned",
         "note": "Historical ownership events are append-only and require evidence review."},
    ]


app.include_router(properties_router, prefix="/v1")
app.include_router(documents_router, prefix="/v1")
app.include_router(extraction_router, prefix="/v1")
app.include_router(facts_router, prefix="/v1")
