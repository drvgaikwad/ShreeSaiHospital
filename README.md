# India Property Intelligence

Independent India-wide property-intelligence platform for consumers and enterprise teams.

**Status:** initial scaffold. This repository contains a web client, native Android starter, FastAPI foundation, PostGIS schema and CI workflow. Live government integrations, production authentication, secure document storage, OCR, entity resolution and ownership analysis are not yet implemented.

## Permitted data sources
Official government APIs and authorised integrations; government-operated public portals through permitted workflows; customer-authorised retrieval; and customer-uploaded documents. No commercial property-data aggregators and no bypassing CAPTCHA, OTP, access controls or portal terms.

## Evidence integrity
Preserve original source documents and checksums. Every extracted fact must retain provenance, page/section, extraction version, confidence and review state. AI/OCR is not authoritative. Keep ownership events historically; do not overwrite them. A missing record is not proof of absence.

## Components
- `apps/web`: Next.js web client
- `apps/android`: Kotlin/Jetpack Compose Android app
- `services/api`: FastAPI backend
- `database/migrations`: PostgreSQL/PostGIS schema
- `infra`: local PostGIS service
- `docs`: product and build notes

See [docs/BUILD.md](docs/BUILD.md). Run `./build.sh` to build all configured components.
