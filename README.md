# India Property Intelligence

An independent India-wide property-intelligence platform for consumers and enterprise teams.

**Status:** initial scaffold. The repository contains an API foundation, build pipeline, PostGIS development database and product evidence rules. Live government integrations, production authentication, document storage/OCR, entity resolution and ownership analysis are not yet implemented.

## Data policy
Use official government APIs and authorised integrations, government-operated public portals through permitted workflows, customer-authorised retrieval, and customer-uploaded documents. Do not use commercial property-data aggregators or bypass CAPTCHA, OTP, access controls or portal terms.

## Evidence integrity
Preserve source documents and checksums. Every extracted fact must carry provenance, page/section, extraction version, confidence and verification state. AI/OCR is not authoritative. Keep ownership events historically; do not overwrite them. A missing record is not proof of absence.

## Components
- `apps/web`: Next.js web client
- `apps/android`: Kotlin/Jetpack Compose Android app
- `services/api`: FastAPI backend
- `database/migrations`: PostgreSQL/PostGIS schema
- `infra`: local PostGIS service
- `docs`: product and build notes

## Build
See [docs/BUILD.md](docs/BUILD.md). Run `./build.sh` to build all configured components.
