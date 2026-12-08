-- Property identity, provenance and historical event model.
-- Apply after 005_structured_facts_review.sql. Existing event rows remain unverified
-- unless an authorised evidence review changes their assessment through a future workflow.

ALTER TABLE property_identifiers
  ADD COLUMN IF NOT EXISTS identifier_type TEXT NOT NULL DEFAULT 'local_reference',
  ADD COLUMN IF NOT EXISTS raw_value TEXT,
  ADD COLUMN IF NOT EXISTS normalized_value TEXT,
  ADD COLUMN IF NOT EXISTS issuing_authority TEXT,
  ADD COLUMN IF NOT EXISTS valid_from DATE,
  ADD COLUMN IF NOT EXISTS valid_to DATE,
  ADD COLUMN IF NOT EXISTS source_document_id UUID REFERENCES documents(id),
  ADD COLUMN IF NOT EXISTS source_page_id UUID REFERENCES document_pages(id),
  ADD COLUMN IF NOT EXISTS source_quote TEXT,
  ADD COLUMN IF NOT EXISTS verification_state TEXT NOT NULL DEFAULT 'unverified';

UPDATE property_identifiers
SET raw_value = COALESCE(raw_value, value),
    normalized_value = COALESCE(normalized_value, upper(regexp_replace(value, '[[:space:]]+', '', 'g')))
WHERE raw_value IS NULL OR normalized_value IS NULL;

ALTER TABLE property_identifiers
  ALTER COLUMN raw_value SET NOT NULL,
  ALTER COLUMN normalized_value SET NOT NULL;

ALTER TABLE property_identifiers
  ADD CONSTRAINT property_identifiers_validity_check
    CHECK (valid_to IS NULL OR valid_from IS NULL OR valid_to >= valid_from),
  ADD CONSTRAINT property_identifiers_verification_check
    CHECK (verification_state IN ('verified', 'unverified', 'conflicting', 'unavailable'));

CREATE INDEX IF NOT EXISTS property_identifiers_normalized_scope_idx
  ON property_identifiers (scheme, normalized_value, jurisdiction_id);
CREATE INDEX IF NOT EXISTS property_identifiers_source_document_idx
  ON property_identifiers (source_document_id) WHERE source_document_id IS NOT NULL;

ALTER TABLE ownership_events
  ADD COLUMN IF NOT EXISTS event_subtype TEXT,
  ADD COLUMN IF NOT EXISTS effective_date DATE,
  ADD COLUMN IF NOT EXISTS registration_number TEXT,
  ADD COLUMN IF NOT EXISTS registration_date DATE,
  ADD COLUMN IF NOT EXISTS source_page_id UUID REFERENCES document_pages(id),
  ADD COLUMN IF NOT EXISTS source_quote TEXT,
  ADD COLUMN IF NOT EXISTS review_state TEXT NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS supersedes_event_id UUID REFERENCES ownership_events(id);

UPDATE ownership_events SET effective_date = event_date
WHERE effective_date IS NULL AND event_date IS NOT NULL;

ALTER TABLE ownership_events
  ADD CONSTRAINT ownership_events_review_state_check
    CHECK (review_state IN ('pending', 'accepted', 'rejected', 'conflict')),
  ADD CONSTRAINT ownership_events_not_self_superseding
    CHECK (supersedes_event_id IS NULL OR supersedes_event_id <> id);

CREATE INDEX IF NOT EXISTS ownership_events_effective_date_idx
  ON ownership_events (property_id, effective_date, created_at);
CREATE INDEX IF NOT EXISTS ownership_events_registration_idx
  ON ownership_events (registration_number) WHERE registration_number IS NOT NULL;

-- Parties named in a record are participants to that recorded event, not automatically
-- current owners. Roles are explicit and the source event remains the primary evidence.
CREATE TABLE IF NOT EXISTS ownership_event_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES ownership_events(id),
  party_name TEXT NOT NULL CHECK (length(trim(party_name)) > 0),
  party_role TEXT NOT NULL CHECK (party_role IN (
    'buyer', 'seller', 'transferor', 'transferee', 'claimant', 'recorded_owner',
    'lessor', 'lessee', 'mortgagor', 'mortgagee', 'donor', 'donee',
    'legal_heir', 'witness', 'other'
  )),
  party_identifier TEXT,
  source_quote TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ownership_event_participants_event_idx
  ON ownership_event_participants(event_id, party_role);

-- Cross-references between property records are evidence-backed suggestions.
-- They never merge property rows or establish that two records are the same parcel.
CREATE TABLE IF NOT EXISTS property_identity_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id UUID NOT NULL REFERENCES properties(id),
  related_property_id UUID NOT NULL REFERENCES properties(id),
  relationship_type TEXT NOT NULL CHECK (relationship_type IN (
    'possible_same_parcel', 'subdivision_of', 'amalgamation_of',
    'renumbered_as', 'adjacent_to', 'other'
  )),
  source_document_id UUID REFERENCES documents(id),
  source_page_id UUID REFERENCES document_pages(id),
  source_quote TEXT,
  confidence NUMERIC(5,4) CHECK (confidence IS NULL OR confidence BETWEEN 0 AND 1),
  review_state TEXT NOT NULL DEFAULT 'pending'
    CHECK (review_state IN ('pending', 'accepted', 'rejected', 'conflict')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (property_id <> related_property_id)
);
CREATE INDEX IF NOT EXISTS property_identity_links_property_idx
  ON property_identity_links(property_id, review_state);

CREATE OR REPLACE FUNCTION prevent_property_evidence_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Property evidence history is append-only; add a superseding record';
END;
$$;

DROP TRIGGER IF EXISTS ownership_event_participants_immutable ON ownership_event_participants;
CREATE TRIGGER ownership_event_participants_immutable
BEFORE UPDATE OR DELETE ON ownership_event_participants
FOR EACH ROW EXECUTE FUNCTION prevent_property_evidence_mutation();

DROP TRIGGER IF EXISTS property_identity_links_immutable ON property_identity_links;
CREATE TRIGGER property_identity_links_immutable
BEFORE UPDATE OR DELETE ON property_identity_links
FOR EACH ROW EXECUTE FUNCTION prevent_property_evidence_mutation();
