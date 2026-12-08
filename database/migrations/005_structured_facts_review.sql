ALTER TABLE extracted_facts
    ADD COLUMN IF NOT EXISTS extraction_job_id UUID REFERENCES document_extraction_jobs(id),
    ADD COLUMN IF NOT EXISTS fact_type TEXT,
    ADD COLUMN IF NOT EXISTS source_quote TEXT,
    ADD COLUMN IF NOT EXISTS normalized_value JSONB,
    ADD COLUMN IF NOT EXISTS extractor_name TEXT NOT NULL DEFAULT 'deterministic_rules',
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE extracted_facts
    ALTER COLUMN review_state SET DEFAULT 'pending';

ALTER TABLE extracted_facts
    ADD CONSTRAINT extracted_facts_review_state_check
    CHECK (review_state IN ('pending', 'accepted', 'rejected', 'conflict', 'unreviewed'))
    NOT VALID;

ALTER TABLE extracted_facts
    ADD CONSTRAINT extracted_facts_confidence_check
    CHECK (confidence IS NULL OR (confidence >= 0 AND confidence <= 1))
    NOT VALID;

CREATE INDEX IF NOT EXISTS extracted_facts_document_idx
    ON extracted_facts(document_id, page_number);
CREATE INDEX IF NOT EXISTS extracted_facts_review_idx
    ON extracted_facts(review_state, created_at DESC);

CREATE TABLE IF NOT EXISTS fact_review_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    fact_id UUID NOT NULL REFERENCES extracted_facts(id),
    prior_state TEXT NOT NULL,
    new_state TEXT NOT NULL CHECK (new_state IN ('accepted', 'rejected', 'conflict', 'pending')),
    reviewer_label TEXT NOT NULL,
    reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS fact_review_events_fact_idx
    ON fact_review_events(fact_id, created_at DESC);

CREATE OR REPLACE FUNCTION prevent_fact_review_event_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'fact review events are append-only';
END;
$$;

DROP TRIGGER IF EXISTS fact_review_events_immutable ON fact_review_events;
CREATE TRIGGER fact_review_events_immutable
BEFORE UPDATE OR DELETE ON fact_review_events
FOR EACH ROW EXECUTE FUNCTION prevent_fact_review_event_mutation();
