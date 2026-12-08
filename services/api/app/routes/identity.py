from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import text
from sqlalchemy.engine import Connection

from app.db import get_connection

router = APIRouter(tags=["property-identity"])


@router.get("/properties/{property_id}/identity")
def property_identity(property_id: UUID, connection: Connection = Depends(get_connection)):
    property_row = connection.execute(text("""
        SELECT p.id, p.canonical_address, p.jurisdiction_id,
               j.code AS jurisdiction_code, j.name AS jurisdiction_name
        FROM properties p
        LEFT JOIN jurisdictions j ON j.id = p.jurisdiction_id
        WHERE p.id = :property_id
    """), {"property_id": property_id}).mappings().first()
    if not property_row:
        raise HTTPException(status_code=404, detail="Property record not found.")

    identifiers = connection.execute(text("""
        SELECT pi.id, pi.scheme, pi.identifier_type, pi.value, pi.raw_value,
               pi.normalized_value, pi.issuing_authority, pi.valid_from, pi.valid_to,
               j.code AS jurisdiction_code, j.name AS jurisdiction_name,
               pi.source_document_id, pi.source_page_id, pi.source_quote,
               pi.verification_state
        FROM property_identifiers pi
        LEFT JOIN jurisdictions j ON j.id = pi.jurisdiction_id
        WHERE pi.property_id = :property_id
        ORDER BY pi.scheme, pi.normalized_value, pi.id
    """), {"property_id": property_id}).mappings().all()

    links = connection.execute(text("""
        SELECT l.id, l.related_property_id, l.relationship_type, l.confidence,
               l.review_state, l.source_document_id, l.source_page_id, l.source_quote,
               p.canonical_address AS related_address
        FROM property_identity_links l
        JOIN properties p ON p.id = l.related_property_id
        WHERE l.property_id = :property_id
        ORDER BY l.created_at, l.id
    """), {"property_id": property_id}).mappings().all()
    connection.commit()

    return {
        "property": dict(property_row),
        "identifiers": [dict(row) for row in identifiers],
        "identity_links": [dict(row) for row in links],
        "notice": "Identifiers are jurisdiction-scoped references. Cross-links are evidence-backed suggestions, not automatic parcel merges or proof of title."
    }


@router.get("/properties/{property_id}/timeline")
def property_timeline(property_id: UUID, connection: Connection = Depends(get_connection)):
    exists = connection.execute(text("""
        SELECT 1 FROM properties WHERE id = :property_id
    """), {"property_id": property_id}).first()
    if not exists:
        raise HTTPException(status_code=404, detail="Property record not found.")

    events = connection.execute(text("""
        SELECT id, event_type, event_subtype, event_date, effective_date,
               registration_number, registration_date, party_name,
               source_document_id, source_page_id, source_quote,
               verification_state, review_state, supersedes_event_id, created_at
        FROM ownership_events
        WHERE property_id = :property_id
        ORDER BY COALESCE(effective_date, event_date), created_at, id
    """), {"property_id": property_id}).mappings().all()

    participants = connection.execute(text("""
        SELECT p.event_id, p.party_name, p.party_role, p.party_identifier, p.source_quote
        FROM ownership_event_participants p
        JOIN ownership_events e ON e.id = p.event_id
        WHERE e.property_id = :property_id
        ORDER BY p.created_at, p.id
    """), {"property_id": property_id}).mappings().all()
    connection.commit()

    by_event = {}
    for participant in participants:
        by_event.setdefault(participant["event_id"], []).append({
            "name": participant["party_name"],
            "role": participant["party_role"],
            "identifier": participant["party_identifier"],
            "source_quote": participant["source_quote"],
        })

    timeline = []
    for event in events:
        item = dict(event)
        item["participants"] = by_event.get(event["id"], [])
        timeline.append(item)

    return {
        "property_id": property_id,
        "events": timeline,
        "notice": "This is a historical record of documented events and named participants. A participant is not necessarily a current owner; pending, accepted or conflicting review states are not legal title determinations."
    }


@router.get("/properties/{property_id}/dossier")
def property_dossier(property_id: UUID, connection: Connection = Depends(get_connection)):
    property_row = connection.execute(text("""
        SELECT p.id, p.canonical_address, p.jurisdiction_id,
               j.code AS jurisdiction_code, j.name AS jurisdiction_name,
               p.created_at
        FROM properties p
        LEFT JOIN jurisdictions j ON j.id = p.jurisdiction_id
        WHERE p.id = :property_id
    """), {"property_id": property_id}).mappings().first()
    if not property_row:
        raise HTTPException(status_code=404, detail="Property record not found.")

    identifiers = connection.execute(text("""
        SELECT pi.id, pi.scheme, pi.identifier_type, pi.value, pi.raw_value,
               pi.normalized_value, pi.issuing_authority, pi.valid_from, pi.valid_to,
               j.code AS jurisdiction_code, j.name AS jurisdiction_name,
               pi.source_document_id, pi.source_page_id, pi.source_quote,
               pi.verification_state
        FROM property_identifiers pi
        LEFT JOIN jurisdictions j ON j.id = pi.jurisdiction_id
        WHERE pi.property_id = :property_id
        ORDER BY pi.scheme, pi.normalized_value, pi.id
    """), {"property_id": property_id}).mappings().all()

    links = connection.execute(text("""
        SELECT l.id, l.related_property_id, l.relationship_type, l.confidence,
               l.review_state, l.source_document_id, l.source_page_id, l.source_quote,
               p.canonical_address AS related_address
        FROM property_identity_links l
        JOIN properties p ON p.id = l.related_property_id
        WHERE l.property_id = :property_id
        ORDER BY l.created_at, l.id
    """), {"property_id": property_id}).mappings().all()

    documents = connection.execute(text("""
        SELECT d.id, d.original_filename, d.mime_type, d.file_size_bytes,
               d.checksum_sha256, d.uploaded_at,
               COALESCE(s.source_type, 'unknown') AS source_type,
               'unverified' AS verification_state
        FROM documents d
        LEFT JOIN sources s ON s.id = d.source_id
        WHERE d.property_id = :property_id
        ORDER BY d.uploaded_at DESC, d.id
    """), {"property_id": property_id}).mappings().all()

    facts = connection.execute(text("""
        SELECT f.id, f.document_id, f.fact_key, f.fact_type, f.fact_value,
               f.normalized_value, f.source_quote, f.page_number,
               f.extraction_version, f.confidence, f.review_state, f.created_at
        FROM extracted_facts f
        JOIN documents d ON d.id = f.document_id
        WHERE d.property_id = :property_id
        ORDER BY d.uploaded_at DESC, f.page_number, f.created_at, f.id
    """), {"property_id": property_id}).mappings().all()

    events = connection.execute(text("""
        SELECT id, event_type, event_subtype, event_date, effective_date,
               registration_number, registration_date, party_name,
               source_document_id, source_page_id, source_quote,
               verification_state, review_state, supersedes_event_id, created_at
        FROM ownership_events
        WHERE property_id = :property_id
        ORDER BY COALESCE(effective_date, event_date), created_at, id
    """), {"property_id": property_id}).mappings().all()

    participants = connection.execute(text("""
        SELECT p.event_id, p.party_name, p.party_role, p.party_identifier, p.source_quote
        FROM ownership_event_participants p
        JOIN ownership_events e ON e.id = p.event_id
        WHERE e.property_id = :property_id
        ORDER BY p.created_at, p.id
    """), {"property_id": property_id}).mappings().all()
    connection.commit()

    facts_by_document = {}
    for fact in facts:
        facts_by_document.setdefault(fact["document_id"], []).append({
            **dict(fact),
            "raw_value": (fact["fact_value"] or {}).get("raw") if isinstance(fact["fact_value"], dict) else fact["fact_value"],
        })
    document_items = []
    for document in documents:
        item = dict(document)
        item["facts"] = facts_by_document.get(document["id"], [])
        document_items.append(item)

    participants_by_event = {}
    for participant in participants:
        participants_by_event.setdefault(participant["event_id"], []).append({
            "name": participant["party_name"],
            "role": participant["party_role"],
            "identifier": participant["party_identifier"],
            "source_quote": participant["source_quote"],
        })
    event_items = []
    for event in events:
        item = dict(event)
        item["participants"] = participants_by_event.get(event["id"], [])
        event_items.append(item)

    return {
        "property": dict(property_row),
        "identifiers": [dict(row) for row in identifiers],
        "identity_links": [dict(row) for row in links],
        "documents": document_items,
        "facts": [dict(row) for row in facts],
        "events": event_items,
        "notice": "This dossier combines platform records and source-linked transcriptions. A recorded participant is not necessarily a current owner. Review states and OCR output do not establish legal title; inspect original source documents and obtain authoritative records."
    }
