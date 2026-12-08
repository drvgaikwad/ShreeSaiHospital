# Backend API

## Local run with Docker

From the repository root:

\`\`\`bash
docker compose -f infra/docker-compose.yml up --build
\`\`\`

The API is available at \`http://localhost:8000\`; interactive API documentation is at \`http://localhost:8000/docs\`. PostgreSQL/PostGIS is exposed on port 5432 for local development.

The database container runs SQL files in \`database/migrations\` in filename order when its data volume is first created. To intentionally recreate a disposable local database from scratch, run:

\`\`\`bash
docker compose -f infra/docker-compose.yml down -v
docker compose -f infra/docker-compose.yml up --build
\`\`\`

**Warning:** \`down -v\` permanently deletes the local database volume. Never use it against a database containing data you need.

## Property search

Exact identifier search:

\`\`\`http
GET /v1/properties?identifier_scheme=CTS&identifier_value=1234
\`\`\`

Address-text search:

\`\`\`http
GET /v1/properties?q=Manpada%20Thane
\`\`\`

Search currently queries records already stored in the platform database. It does not connect to government portals and a search result is not proof of ownership.

## Customer document vault

Local Docker Compose enables uploads for development. The API accepts PDF, JPEG, and PNG files up to 25 MB, validates file signatures, calculates SHA-256 while streaming, and records source provenance. Metadata listing does not expose file contents.

## Page-level text and OCR extraction

The local Docker image installs Tesseract OCR with English, Hindi, and Marathi language data. PyMuPDF extracts embedded PDF text directly; pages without embedded text are rendered and passed to OCR. JPEG and PNG uploads are OCR processed as a single page.

Run extraction:

\`\`\`http
POST /v1/documents/{document_id}/extract
\`\`\`

Read page transcriptions:

\`\`\`http
GET /v1/documents/{document_id}/pages
\`\`\`

The extractor refuses encrypted PDFs and documents over 100 pages. Each page transcription records its page number, method (embedded text or OCR), extractor version, OCR engine/language, character count, and OCR confidence when available. Extraction is synchronous in this development version; large-scale processing requires a background queue and worker.

OCR confidence is an engine estimate, not a probability that the words or legal facts are correct. OCR output can contain errors, especially in old scans, handwriting, seals, tables, and mixed-language deeds. It is stored as unverified transcription. It does not identify owners, establish title, or create ownership events.

Uploads and extraction are disabled by default in the API. Local Docker Compose enables them for development only. Do not expose these routes publicly until authentication, property-level authorization, rate limits and quotas, malware scanning, encryption/key management, audit logging, and backup/retention controls are implemented. The local filesystem storage adapter is not a production object-storage service.

## Configuration

Set \`DATABASE_URL\` to a SQLAlchemy-compatible PostgreSQL URL using psycopg. Set \`DOCUMENT_STORAGE_DIR\` to the document object directory. OCR language packs must be installed in the runtime image; configure \`OCR_LANGUAGES\` using installed Tesseract language codes.
