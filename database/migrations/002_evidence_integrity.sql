-- Evidence integrity hardening for the initial property-intelligence schema.
-- Apply after 001_initial.sql. Ownership corrections are appended as new events;
-- original evidence files are never silently replaced.

ALTER TABLE sources
  ADD CONSTRAINT sources_permission_basis_nonempty
  CHECK (length(trim(permission_basis)) > 0);

ALTER TABLE sources
  ADD CONSTRAINT sources_checksum_sha256_format
  CHECK (checksum_sha256 IS NULL OR checksum_sha256 ~ '^[0-9a-fA-F]{64}$');

ALTER TABLE documents
  ADD CONSTRAINT documents_checksum_sha256_format
  CHECK (checksum_sha256 ~ '^[0-9a-fA-F]{64}$');

ALTER TABLE ownership_events
  ADD CONSTRAINT ownership_events_verification_state_valid
  CHECK (verification_state IN ('verified', 'unverified', 'conflicting', 'unavailable'));

ALTER TABLE extracted_facts
  ADD CONSTRAINT extracted_facts_confidence_range
  CHECK (confidence IS NULL OR (confidence >= 0 AND confidence <= 1));

ALTER TABLE extracted_facts
  ADD CONSTRAINT extracted_facts_page_number_positive
  CHECK (page_number IS NULL OR page_number > 0);

ALTER TABLE extracted_facts
  ADD CONSTRAINT extracted_facts_review_state_valid
  CHECK (review_state IN ('unreviewed', 'reviewed', 'accepted', 'rejected', 'conflicting'));

-- NULL jurisdiction IDs must not permit duplicate global identifiers.
CREATE UNIQUE INDEX property_identifiers_scope_uidx
  ON property_identifiers (scheme, value, COALESCE(jurisdiction_id, 0));

-- Ownership history is append-only. A correction is represented by a new,
-- dated event with its own source, not by rewriting a previously recorded event.
CREATE OR REPLACE FUNCTION reject_ownership_event_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Ownership events are append-only; add a superseding event instead';
END;
$$;

CREATE TRIGGER ownership_events_append_only
  BEFORE UPDATE OR DELETE ON ownership_events
  FOR EACH ROW EXECUTE FUNCTION reject_ownership_event_mutation();

-- Prevent replacing the original stored document or its integrity checksum.
-- Metadata can be amended separately without changing the underlying evidence.
CREATE OR REPLACE FUNCTION protect_document_evidence()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.object_key IS DISTINCT FROM OLD.object_key
     OR NEW.checksum_sha256 IS DISTINCT FROM OLD.checksum_sha256 THEN
    RAISE EXCEPTION 'Original document object and checksum are immutable';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER documents_evidence_immutable
  BEFORE UPDATE ON documents
  FOR EACH ROW EXECUTE FUNCTION protect_document_evidence();

CREATE INDEX extracted_facts_document_page_idx
  ON extracted_facts (document_id, page_number);
CREATE INDEX documents_property_uploaded_idx
  ON documents (property_id, uploaded_at DESC);
CREATE INDEX sources_retrieved_at_idx
  ON sources (retrieved_at DESC);
