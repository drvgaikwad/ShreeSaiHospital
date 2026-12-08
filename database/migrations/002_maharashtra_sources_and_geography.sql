-- Maharashtra foundation: controlled source registry and jurisdiction hierarchy.
-- District identifiers below are internal stable keys, not Government LGD codes.
-- Taluka/village rows must be loaded only from a versioned authoritative dataset.

CREATE TABLE IF NOT EXISTS source_registry (
    id BIGSERIAL PRIMARY KEY,
    source_code TEXT NOT NULL UNIQUE,
    authority_name TEXT NOT NULL,
    source_name TEXT NOT NULL,
    base_url TEXT NOT NULL,
    jurisdiction_code TEXT REFERENCES jurisdictions(code),
    subject_domains TEXT[] NOT NULL DEFAULT '{}',
    access_class TEXT NOT NULL CHECK (access_class IN (
        'public_view', 'public_download', 'authenticated_portal',
        'api_or_authorised_integration', 'customer_authorised', 'manual_reference'
    )),
    permission_status TEXT NOT NULL DEFAULT 'not_assessed' CHECK (permission_status IN (
        'not_assessed', 'public_reference_only', 'terms_review_required',
        'written_authorisation_required', 'authorised'
    )),
    automation_allowed BOOLEAN NOT NULL DEFAULT FALSE,
    terms_url TEXT,
    operational_notes TEXT NOT NULL DEFAULT '',
    last_reviewed_on DATE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (NOT automation_allowed OR permission_status = 'authorised')
);

CREATE TABLE IF NOT EXISTS source_service_catalog (
    id BIGSERIAL PRIMARY KEY,
    source_id BIGINT NOT NULL REFERENCES source_registry(id) ON DELETE RESTRICT,
    service_code TEXT NOT NULL UNIQUE,
    service_name TEXT NOT NULL,
    record_types TEXT[] NOT NULL DEFAULT '{}',
    service_url TEXT,
    access_class TEXT NOT NULL CHECK (access_class IN (
        'view_only', 'paid_download', 'authenticated', 'application_workflow',
        'reference_information'
    )),
    requires_user_action BOOLEAN NOT NULL DEFAULT TRUE,
    retrieval_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    notes TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (NOT retrieval_enabled OR requires_user_action = TRUE)
);

CREATE INDEX IF NOT EXISTS source_registry_jurisdiction_idx
    ON source_registry(jurisdiction_code);
CREATE INDEX IF NOT EXISTS source_registry_domains_gin
    ON source_registry USING GIN(subject_domains);
CREATE INDEX IF NOT EXISTS source_service_catalog_source_idx
    ON source_service_catalog(source_id);

-- Maharashtra is an internal hierarchy root. External government codes are
-- deliberately kept in separate reference fields when authoritative datasets arrive.
INSERT INTO jurisdictions (code, name, level, parent_id)
VALUES ('IN-MH', 'Maharashtra', 'state', NULL)
ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name, level = EXCLUDED.level;

WITH state_row AS (
    SELECT id FROM jurisdictions WHERE code = 'IN-MH'
), districts(code, name) AS (
    VALUES
      ('IN-MH-DIST-AHILYANAGAR', 'Ahilyanagar'),
      ('IN-MH-DIST-AKOLA', 'Akola'),
      ('IN-MH-DIST-AMRAVATI', 'Amravati'),
      ('IN-MH-DIST-BEED', 'Beed'),
      ('IN-MH-DIST-BHANDARA', 'Bhandara'),
      ('IN-MH-DIST-BULDHANA', 'Buldhana'),
      ('IN-MH-DIST-CHANDRAPUR', 'Chandrapur'),
      ('IN-MH-DIST-CHHATRAPATI-SAMBHAJINAGAR', 'Chhatrapati Sambhajinagar'),
      ('IN-MH-DIST-DHARASHIV', 'Dharashiv'),
      ('IN-MH-DIST-DHULE', 'Dhule'),
      ('IN-MH-DIST-GADCHIROLI', 'Gadchiroli'),
      ('IN-MH-DIST-GONDIA', 'Gondia'),
      ('IN-MH-DIST-HINGOLI', 'Hingoli'),
      ('IN-MH-DIST-JALGAON', 'Jalgaon'),
      ('IN-MH-DIST-JALNA', 'Jalna'),
      ('IN-MH-DIST-KOLHAPUR', 'Kolhapur'),
      ('IN-MH-DIST-LATUR', 'Latur'),
      ('IN-MH-DIST-MUMBAI-CITY', 'Mumbai City'),
      ('IN-MH-DIST-MUMBAI-SUBURBAN', 'Mumbai Suburban'),
      ('IN-MH-DIST-NAGPUR', 'Nagpur'),
      ('IN-MH-DIST-NANDED', 'Nanded'),
      ('IN-MH-DIST-NANDURBAR', 'Nandurbar'),
      ('IN-MH-DIST-NASHIK', 'Nashik'),
      ('IN-MH-DIST-PALGHAR', 'Palghar'),
      ('IN-MH-DIST-PARBHANI', 'Parbhani'),
      ('IN-MH-DIST-PUNE', 'Pune'),
      ('IN-MH-DIST-RAIGAD', 'Raigad'),
      ('IN-MH-DIST-RATNAGIRI', 'Ratnagiri'),
      ('IN-MH-DIST-SANGLI', 'Sangli'),
      ('IN-MH-DIST-SATARA', 'Satara'),
      ('IN-MH-DIST-SINDHUDURG', 'Sindhudurg'),
      ('IN-MH-DIST-SOLAPUR', 'Solapur'),
      ('IN-MH-DIST-THANE', 'Thane'),
      ('IN-MH-DIST-WARDHA', 'Wardha'),
      ('IN-MH-DIST-WASHIM', 'Washim'),
      ('IN-MH-DIST-YAVATMAL', 'Yavatmal')
)
INSERT INTO jurisdictions (code, name, level, parent_id)
SELECT districts.code, districts.name, 'district', state_row.id
FROM districts CROSS JOIN state_row
ON CONFLICT (code) DO UPDATE
SET name = EXCLUDED.name, level = EXCLUDED.level, parent_id = EXCLUDED.parent_id;

-- These entries catalogue official portals for discovery and human-directed use.
-- They do not grant scraping, API, resale, or automated retrieval rights.
INSERT INTO source_registry
    (source_code, authority_name, source_name, base_url, jurisdiction_code,
     subject_domains, access_class, permission_status, automation_allowed,
     terms_url, operational_notes)
VALUES
    ('MH-MAHABHUMI-GATEWAY', 'Settlement Commissioner and Director of Land Records, Maharashtra',
     'Mahabhumi land-record services gateway', 'https://mahabhumi.gov.in/',
     'IN-MH', ARRAY['7/12','8A','mutation','property_card','e_records','maps'],
     'authenticated_portal', 'terms_review_required', FALSE, 'https://mahabhumi.gov.in/',
     'Official service gateway. Premium services and view-only services are distinct. Do not automate login, CAPTCHA, OTP, payments, or downloads without written permission.'),
    ('MH-BHULEKH-VIEW', 'Revenue and Land Records Department, Maharashtra',
     'Mahabhulekh view-only land records', 'https://bhulekh.mahabhumi.gov.in/',
     'IN-MH', ARRAY['7/12','8A','property_card','survey_number'],
     'public_view', 'public_reference_only', FALSE, 'https://bhulekh.mahabhumi.gov.in/',
     'View-only portal. Treat displayed content as reference information; do not represent it as a digitally signed certified copy.'),
    ('MH-BHUMI-ABHILEKH', 'Directorate of Land Records, Maharashtra',
     'Bhumi Abhilekh services and department information', 'https://bhumiabhilekh.maharashtra.gov.in/Services',
     'IN-MH', ARRAY['7/12','8A','mutation','property_card','e_records','maps','cts_survey'],
     'manual_reference', 'public_reference_only', FALSE, 'https://bhumiabhilekh.maharashtra.gov.in/Services',
     'Official service directory and guidance. Confirm each linked service and its current terms before any integration.'),
    ('MH-IGR', 'Department of Registration and Stamps, Maharashtra',
     'Inspector General of Registration and Stamps', 'https://igrmaharashtra.gov.in/',
     'IN-MH', ARRAY['registration','document_index','stamp_duty'],
     'authenticated_portal', 'terms_review_required', FALSE, 'https://igrmaharashtra.gov.in/',
     'Portal listed by Maharashtra district administration for registration services. No document-index scraping or automated retrieval is enabled.')
ON CONFLICT (source_code) DO UPDATE SET
    authority_name = EXCLUDED.authority_name,
    source_name = EXCLUDED.source_name,
    base_url = EXCLUDED.base_url,
    jurisdiction_code = EXCLUDED.jurisdiction_code,
    subject_domains = EXCLUDED.subject_domains,
    access_class = EXCLUDED.access_class,
    permission_status = EXCLUDED.permission_status,
    automation_allowed = EXCLUDED.automation_allowed,
    terms_url = EXCLUDED.terms_url,
    operational_notes = EXCLUDED.operational_notes,
    updated_at = now();

INSERT INTO source_service_catalog
    (source_id, service_code, service_name, record_types, service_url,
     access_class, requires_user_action, retrieval_enabled, notes)
SELECT s.id, v.service_code, v.service_name, v.record_types, v.service_url,
       v.access_class, TRUE, FALSE, v.notes
FROM source_registry s
JOIN (VALUES
    ('MH-BHULEKH-712', 'View 7/12 extract', ARRAY['7/12']::TEXT[], 'https://bhulekh.mahabhumi.gov.in/', 'view_only', 'Reference display only; not a digitally signed copy.'),
    ('MH-BHULEKH-8A', 'View 8A extract', ARRAY['8A']::TEXT[], 'https://bhulekh.mahabhumi.gov.in/', 'view_only', 'Reference display only; not a digitally signed copy.'),
    ('MH-BHULEKH-PC', 'View property card', ARRAY['property_card']::TEXT[], 'https://bhulekh.mahabhumi.gov.in/', 'view_only', 'Reference display only; verify jurisdiction and record type.'),
    ('MH-MAHABHUMI-DIGITAL', 'Digitally signed records and premium services', ARRAY['7/12','8A','mutation','property_card','e_records']::TEXT[], 'https://mahabhumi.gov.in/Mahabhumilink/', 'paid_download', 'User must complete official portal workflow and payment where applicable.'),
    ('MH-BHUMI-CTS', 'CTS and survey number search information', ARRAY['cts_survey']::TEXT[], 'https://bhumiabhilekh.maharashtra.gov.in/Services', 'reference_information', 'Service directory only; verify the current official destination.'),
    ('MH-IGR-REG', 'Registration department public services', ARRAY['registration','document_index']::TEXT[], 'https://igrmaharashtra.gov.in/', 'authenticated', 'No automated retrieval is enabled; access and reuse terms require review.')
) AS v(service_code, service_name, record_types, service_url, access_class, notes)
  ON TRUE
WHERE s.source_code = CASE
    WHEN v.service_code LIKE 'MH-BHULEKH-%' THEN 'MH-BHULEKH-VIEW'
    WHEN v.service_code = 'MH-MAHABHUMI-DIGITAL' THEN 'MH-MAHABHUMI-GATEWAY'
    WHEN v.service_code = 'MH-BHUMI-CTS' THEN 'MH-BHUMI-ABHILEKH'
    ELSE 'MH-IGR'
END
ON CONFLICT (service_code) DO UPDATE SET
    source_id = EXCLUDED.source_id,
    service_name = EXCLUDED.service_name,
    record_types = EXCLUDED.record_types,
    service_url = EXCLUDED.service_url,
    access_class = EXCLUDED.access_class,
    requires_user_action = EXCLUDED.requires_user_action,
    retrieval_enabled = EXCLUDED.retrieval_enabled,
    notes = EXCLUDED.notes;
