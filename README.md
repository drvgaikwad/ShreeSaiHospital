# BhoomiTrace — Independent Property Intelligence

An independent India-wide property-intelligence platform for consumers and enterprise teams.

**Current status:** Development foundation. The web workspace includes property search against platform records, an evidence-review workspace and a property dossier. Document upload, page extraction, OCR, structured candidate extraction and historical event foundations are implemented in the backend. Live government retrieval integrations, production authentication, payment processing and an AI research agent are not yet enabled.

## Product direction

The user experience is inspired by modern property research assistants: discover a property, define a research plan, collect permitted records, analyse source-linked evidence and produce a report that distinguishes known, unclear and unavailable information. The implementation, brand and content are independently developed.

## Pricing direction

- Free property discovery.
- Proposed ₹700 per-property research pass, with clearly disclosed retrieval scope and refund conditions.
- Advanced due diligence, certified copies and qualified legal services scoped and priced separately.
- Enterprise and API access by negotiated agreement.

The pricing page is a proposal only. No checkout or payment collection is active.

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
