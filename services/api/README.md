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

Optional filters include \`jurisdiction_code\`; result count is limited to 1–50. Search currently queries records already stored in the platform database. It does not connect to government portals and a search result is not proof of ownership.

## Customer document vault

Local Docker Compose enables uploads for development. The API accepts PDF, JPEG, and PNG files up to 25 MB. It checks the file signature rather than trusting the extension or browser MIME header, calculates SHA-256 while streaming the upload, stores the bytes under a generated opaque object key, and records the customer-upload source and checksum in PostgreSQL.

Upload:

\`\`\`bash
curl -X POST \\
  -F "file=@property-document.pdf;type=application/pdf" \\
  http://localhost:8000/v1/properties/PROPERTY_UUID/documents
\`\`\`

List metadata:

\`\`\`http
GET /v1/properties/{property_id}/documents
\`\`\`

The list endpoint returns metadata only. There is deliberately no unauthenticated document-download endpoint. Uploaded documents are source evidence, not proof of title; every new upload is marked \`unverified\`. OCR, page extraction, and legal review are not yet implemented.

Uploads are **disabled by default**. Set \`ENABLE_DOCUMENT_UPLOADS=true\` and \`DOCUMENT_STORAGE_DIR\` only for a controlled development environment. Do not expose this endpoint publicly until authentication, property-level authorization, rate limits and quotas, malware scanning, encryption/key management, audit logging, and backup/retention controls are implemented. Local filesystem storage is a development adapter, not a production object-storage service.

## Configuration

Set \`DATABASE_URL\` to a SQLAlchemy-compatible PostgreSQL URL using the psycopg driver, for example \`postgresql+psycopg://user:password@host:5432/database\`. The API returns HTTP 503 if no database is configured or the database is unavailable.
