ALTER TABLE documents
    ADD COLUMN IF NOT EXISTS original_filename TEXT,
    ADD COLUMN IF NOT EXISTS file_size_bytes BIGINT;

ALTER TABLE documents
    ADD CONSTRAINT documents_file_size_positive
    CHECK (file_size_bytes IS NULL OR file_size_bytes > 0);

CREATE INDEX IF NOT EXISTS documents_property_uploaded_idx
    ON documents(property_id, uploaded_at DESC);
