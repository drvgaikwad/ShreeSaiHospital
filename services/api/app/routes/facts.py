import os
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import text
from sqlalchemy.engine import Connection

from app.db import get_connection
from app.fact_extractor import FACT_EXTRACTOR_VERSION, extract_candidate_facts

router = APIRouter(tags=["structured-facts"])


def _enabled():
    return os.getenv("ENABLE_DOCUMENT_EXTRACTION", "false").lower() == "true"


class FactReviewRequest(BaseModel):
    state: str
    reason: str | None = Field(default=None, max_length=2000)


@router.post("/documents/{document_id}/facts/extract")
def extract_facts(document_id: UUID, connection: Connection = Depends(get_connection)):
    if not _enabled():
        raise HTTPException(status_code=503, detail="Structured extraction is disabled.")
    job = connection.execute(text("""
        SELECT id FROM document_extraction_jobs
        WHERE document_id=:document_id AND status='completed'
        ORDER BY completed_at DESC, id DESC LIMIT 1
    """), {"document_id": document_id}).mappings().first()
    connection.commit()
    if not job:
        raise HTTPException(status_code=409, detail="Run page text/OCR extraction before structured extraction.")

    pages = connection.execute(text("""
        SELECT page_number, extracted_text FROM document_pages
        WHERE extraction_job_id=:job_id ORDER BY page_number
    """), {"job_id": job["id"]}).mappings().all()
    connection.commit()
    candidates = extract_candidate_facts(pages)
    inserted = 0
    with connection.begin():
        for page_number, fact in candidates:
            result = connection.execute(text("""
                INSERT INTO extracted_facts
                    (document_id, extraction_job_id, page_number, fact_key, fact_type,
                     fact_value, normalized_value, source_quote, extraction_version,
                     extractor_name, confidence, review_state)
                VALUES
                    (:document_id, :job_id, :page_number, :fact_key, :fact_type,
                     CAST(:fact_value AS jsonb), CAST(:normalized_value AS jsonb),
                     :source_quote, :version, 'deterministic_rules', :confidence, 'pending')
                ON CONFLICT DO NOTHING
                RETURNING id
            """), {
                "document_id": document_id, "job_id": job["id"],
                "page_number": page_number, "fact_key": fact.fact_key,
                "fact_type": fact.fact_type,
                "fact_value": __import__("json").dumps({"raw": fact.raw_value}),
                "normalized_value": __import__("json").dumps(fact.normalized_value),
                "source_quote": fact.source_quote, "version": FACT_EXTRACTOR_VERSION,
                "confidence": fact.confidence,
            })
            inserted += 1 if result.first() else 0
    return {
        "document_id": document_id, "extraction_job_id": job["id"],
        "extractor_version": FACT_EXTRACTOR_VERSION,
        "candidate_count": len(candidates), "inserted_count": inserted,
        "notice": "Candidates are unverified transcriptions. They do not establish ownership, title, boundaries or legal status."
    }


@router.get("/documents/{document_id}/facts")
def list_facts(document_id: UUID, state: str | None = None,
               connection: Connection = Depends(get_connection)):
    if not _enabled():
        raise HTTPException(status_code=503, detail="Structured extraction is disabled.")
    if state and state not in {"pending", "accepted", "rejected", "conflict", "unreviewed"}:
        raise HTTPException(status_code=422, detail="Unsupported review state.")
    rows = connection.execute(text("""
        SELECT id, fact_key, fact_type, fact_value, normalized_value, source_quote,
               page_number, extraction_version, confidence, review_state, created_at
        FROM extracted_facts
        WHERE document_id=:document_id
          AND (:state IS NULL OR review_state=:state)
        ORDER BY page_number, created_at, id
    """), {"document_id": document_id, "state": state}).mappings().all()
    connection.commit()
    return [dict(row) for row in rows]


@router.post("/facts/{fact_id}/review")
def review_fact(fact_id: UUID, request: FactReviewRequest,
                connection: Connection = Depends(get_connection)):
    if not _enabled():
        raise HTTPException(status_code=503, detail="Structured extraction is disabled.")
    if request.state not in {"accepted", "rejected", "conflict", "pending"}:
        raise HTTPException(status_code=422, detail="State must be accepted, rejected, conflict or pending.")
    row = connection.execute(text("""
        SELECT id, review_state FROM extracted_facts WHERE id=:fact_id
    """), {"fact_id": fact_id}).mappings().first()
    connection.commit()
    if not row:
        raise HTTPException(status_code=404, detail="Fact not found.")
    with connection.begin():
        connection.execute(text("""
            INSERT INTO fact_review_events
                (id, fact_id, prior_state, new_state, reviewer_label, reason)
            VALUES (:id, :fact_id, :prior, :new, 'local_development', :reason)
        """), {"id": uuid4(), "fact_id": fact_id, "prior": row["review_state"],
               "new": request.state, "reason": request.reason})
        connection.execute(text("""
            UPDATE extracted_facts SET review_state=:state, updated_at=now()
            WHERE id=:fact_id
        """), {"state": request.state, "fact_id": fact_id})
    return {"fact_id": fact_id, "prior_state": row["review_state"],
            "review_state": request.state,
            "notice": "Review records a human assessment; it is not a legal verification or title determination."}


@router.get("/facts/{fact_id}/reviews")
def list_fact_reviews(fact_id: UUID, connection: Connection = Depends(get_connection)):
    if not _enabled():
        raise HTTPException(status_code=503, detail="Structured extraction is disabled.")
    rows = connection.execute(text("""
        SELECT prior_state, new_state, reviewer_label, reason, created_at
        FROM fact_review_events WHERE fact_id=:fact_id ORDER BY created_at, id
    """), {"fact_id": fact_id}).mappings().all()
    connection.commit()
    return [dict(row) for row in rows]
