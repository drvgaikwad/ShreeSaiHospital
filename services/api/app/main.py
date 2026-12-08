import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routes.documents import router as documents_router
from app.routes.extraction import router as extraction_router
from app.routes.facts import router as facts_router
from app.routes.properties import router as properties_router
from app.routes.identity import router as identity_router

app = FastAPI(title="India Property Intelligence API", version="0.7.0", description="Evidence-led property research API. Search results identify records; they do not by themselves establish legal ownership.")
cors_origins = [origin.strip() for origin in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",") if origin.strip()]
app.add_middleware(CORSMiddleware, allow_origins=cors_origins, allow_credentials=False, allow_methods=["GET", "POST", "OPTIONS"], allow_headers=["Content-Type"])

@app.get("/health", tags=["system"])
def health():
    return {"status": "ok", "service": "property-intelligence-api"}

@app.get("/v1/capabilities", tags=["system"])
def capabilities():
    uploads = os.getenv("ENABLE_DOCUMENT_UPLOADS", "false").lower() == "true"
    extraction = os.getenv("ENABLE_DOCUMENT_EXTRACTION", "false").lower() == "true"
    return [
        {"name":"property_search","status":"available_when_database_configured","note":"Exact identifier and address-text search; no live land-record connector is configured."},
        {"name":"document_upload","status":"enabled_for_local_development" if uploads else "disabled","note":"Customer uploads are hash-verified and stored as unverified source evidence."},
        {"name":"document_page_extraction","status":"enabled_for_local_development" if extraction else "disabled","note":"Embedded PDF text or OCR transcription is stored page-by-page; output is not legally verified."},
        {"name":"structured_fact_extraction","status":"enabled_for_local_development" if extraction else "disabled","note":"Labelled-field candidates are page-linked and require human review; they are not title determinations."},
        {"name":"fact_review_workspace","status":"development_ui","note":"Web review interface; reviewer authentication is not yet implemented."},
        {"name":"property_identity","status":"available_when_database_migrations_applied","note":"Jurisdiction-scoped identifiers, source-linked identity references and read-only identity endpoint."},
        {"name":"property_dossier","status":"available_when_database_migrations_applied","note":"Combined identity, source documents, extracted candidates and historical event workspace."},
        {"name":"ownership_timeline","status":"available_when_database_migrations_applied","note":"Append-only historical event timeline with source-page references and named participant roles; not a title determination."}
    ]

app.include_router(properties_router, prefix="/v1")
app.include_router(identity_router, prefix="/v1")
app.include_router(documents_router, prefix="/v1")
app.include_router(extraction_router, prefix="/v1")
app.include_router(facts_router, prefix="/v1")
