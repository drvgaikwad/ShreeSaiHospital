CREATE TABLE IF NOT EXISTS document_extraction_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_id UUID NOT NULL REFERENCES documents(id),
    input_checksum_sha256 TEXT NOT NULL,
    extractor_version TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('completed', 'failed')),
    page_count INTEGER NOT NULL DEFAULT 0 CHECK (page_count >= 0),
    error_code TEXT,
    started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS document_extraction_jobs_document_idx
    ON document_extraction_jobs(document_id, completed_at DESC);

CREATE TABLE IF NOT EXISTS document_pages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    extraction_job_id UUID NOT NULL REFERENCES document_extraction_jobs(id),
    document_id UUID NOT NULL REFERENCES documents(id),
    page_number INTEGER NOT NULL CHECK (page_number > 0),
    extracted_text TEXT NOT NULL,
    extraction_method TEXT NOT NULL CHECK (extraction_method IN ('embedded_text', 'ocr')),
    ocr_engine TEXT,
    ocr_language TEXT,
    mean_ocr_confidence NUMERIC(5,4) CHECK (
        mean_ocr_confidence IS NULL OR
        (mean_ocr_confidence >= 0 AND mean_ocr_confidence <= 1)
    ),
    character_count INTEGER NOT NULL CHECK (character_count >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(extraction_job_id, page_number)
);

CREATE INDEX IF NOT EXISTS document_pages_document_page_idx
    ON document_pages(document_id, page_number);
