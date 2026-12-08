from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import text
from sqlalchemy.engine import Connection

from app.db import get_connection
from app.schemas import PropertySearchItem

router = APIRouter(tags=["properties"])

@router.get("/properties", response_model=list[PropertySearchItem])
def search_properties(
    identifier_scheme: Annotated[str | None, Query(min_length=1, max_length=80)] = None,
    identifier_value: Annotated[str | None, Query(min_length=1, max_length=160)] = None,
    q: Annotated[str | None, Query(min_length=3, max_length=240)] = None,
    jurisdiction_code: Annotated[str | None, Query(min_length=1, max_length=80)] = None,
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
    connection: Connection = Depends(get_connection),
):
    has_identifier = identifier_scheme is not None or identifier_value is not None
    if has_identifier and not (identifier_scheme and identifier_value):
        raise HTTPException(status_code=422, detail="Provide both identifier_scheme and identifier_value.")
    if not has_identifier and q is None:
        raise HTTPException(status_code=422, detail="Search by an identifier or address text (q).")

    if has_identifier:
        statement = text("""
            SELECT p.id, p.canonical_address
            FROM properties p
            JOIN property_identifiers pi ON pi.property_id = p.id
            LEFT JOIN jurisdictions j ON j.id = pi.jurisdiction_id
            WHERE lower(pi.scheme) = lower(:scheme)
              AND lower(pi.value) = lower(:value)
              AND (:jurisdiction IS NULL OR j.code = :jurisdiction)
            ORDER BY p.created_at DESC
            LIMIT :limit
        """)
        rows = connection.execute(statement, {
            "scheme": identifier_scheme, "value": identifier_value,
            "jurisdiction": jurisdiction_code, "limit": limit,
        }).mappings().all()
    else:
        statement = text("""
            SELECT p.id, p.canonical_address
            FROM properties p
            WHERE p.canonical_address ILIKE :pattern
            ORDER BY p.created_at DESC
            LIMIT :limit
        """)
        rows = connection.execute(statement, {
            "pattern": f"%{q}%", "limit": limit,
        }).mappings().all()

    if not rows:
        return []

    property_ids = [row["id"] for row in rows]
    identifiers = connection.execute(text("""
        SELECT pi.property_id, pi.scheme, pi.value, j.code AS jurisdiction_code
        FROM property_identifiers pi
        LEFT JOIN jurisdictions j ON j.id = pi.jurisdiction_id
        WHERE pi.property_id = ANY(:property_ids)
        ORDER BY pi.scheme, pi.value
    """), {"property_ids": property_ids}).mappings().all()

    by_property: dict[UUID, list[dict]] = {pid: [] for pid in property_ids}
    for item in identifiers:
        by_property[item["property_id"]].append({
            "scheme": item["scheme"], "value": item["value"],
            "jurisdiction_code": item["jurisdiction_code"],
        })

    return [
        {"id": row["id"], "canonical_address": row["canonical_address"],
         "identifiers": by_property[row["id"]]}
        for row in rows
    ]
