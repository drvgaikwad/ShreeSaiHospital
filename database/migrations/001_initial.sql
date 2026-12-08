CREATE EXTENSION IF NOT EXISTS postgis;
CREATE TABLE IF NOT EXISTS jurisdictions (
 id BIGSERIAL PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
 level TEXT NOT NULL, parent_id BIGINT REFERENCES jurisdictions(id)
);
CREATE TABLE IF NOT EXISTS properties (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), jurisdiction_id BIGINT REFERENCES jurisdictions(id),
 canonical_address TEXT, geom geometry(Geometry,4326), created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS property_identifiers (
 id BIGSERIAL PRIMARY KEY, property_id UUID NOT NULL REFERENCES properties(id),
 scheme TEXT NOT NULL, value TEXT NOT NULL, jurisdiction_id BIGINT REFERENCES jurisdictions(id),
 UNIQUE(scheme,value,jurisdiction_id)
);
CREATE TABLE IF NOT EXISTS sources (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), source_type TEXT NOT NULL,
 source_name TEXT NOT NULL, source_uri TEXT, retrieved_at TIMESTAMPTZ,
 permission_basis TEXT NOT NULL, checksum_sha256 TEXT
);
CREATE TABLE IF NOT EXISTS documents (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), property_id UUID REFERENCES properties(id),
 source_id UUID REFERENCES sources(id), object_key TEXT NOT NULL,
 checksum_sha256 TEXT NOT NULL, mime_type TEXT, uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS ownership_events (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), property_id UUID NOT NULL REFERENCES properties(id),
 event_type TEXT NOT NULL, event_date DATE, party_name TEXT,
 source_document_id UUID REFERENCES documents(id), verification_state TEXT NOT NULL DEFAULT 'unverified',
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS extracted_facts (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), document_id UUID NOT NULL REFERENCES documents(id),
 fact_key TEXT NOT NULL, fact_value JSONB NOT NULL, page_number INTEGER,
 extraction_version TEXT NOT NULL, confidence NUMERIC(5,4), review_state TEXT NOT NULL DEFAULT 'unreviewed'
);
CREATE INDEX IF NOT EXISTS properties_geom_gix ON properties USING GIST(geom);
CREATE INDEX IF NOT EXISTS ownership_events_property_date_idx ON ownership_events(property_id,event_date);
