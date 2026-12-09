# Project checkpoint — 9 December 2026

## Project
**BhoomiTrace — Independent India-wide Property Intelligence and Document Discovery Platform**

Repository: https://github.com/drvgaikwad/ShreeSaiHospital  
Default branch observed: `main`

This checkpoint preserves the previous project while a separate new project is started. Do not replace, rename, or repurpose this repository for the new project.

## Product scope and decisions
- India-wide architecture from the beginning; Maharashtra is the first implementation region.
- Independent product and brand, inspired by useful property-research workflows but not a copy of another service.
- Property/map discovery and parcel intelligence are central.
- Preserve original identifiers (including ULPIN/Bhu-Aadhaar strings), survey/gat numbers, village references and cross-references; do not normalise away leading zeros or meaningful formatting.
- Distinguish informational research from legally conclusive title verification. Search results are not proof of ownership.
- Preserve source documents, provenance, checksums, page/section references, extraction version, confidence and human review state. Maintain historical events rather than overwriting them. A missing record is not proof of absence.
- Permitted data acquisition: official APIs and authorised integrations, government-operated public portals through permitted workflows, customer-authorised retrieval and customer-uploaded documents. No commercial property-data aggregators; do not bypass CAPTCHA, OTP, access controls or portal terms.
- Obtain required permissions/clarifications before commercial bulk-data integrations. Customer-authorised document assistance must clearly disclose government fees separately from service/consultation fees.
- Proposed pricing direction: free discovery; proposed ₹700 per-property research pass; advanced/legal/procurement/enterprise work separately scoped. Payment collection is not enabled.

## Latest known implementation
The latest work reported in the 8–9 December 2026 project sessions includes:
- ULPIN/Bhu-Aadhaar identifier support and exact-string handling.
- ULPIN search/linking/import support.
- Parcel, village and survey-number linking foundations.
- Approved-source import foundations and government-integration documentation.
- Property dossier, evidence-review workspace and backend document-processing foundations.
- TypeScript validation and automated tests were reported passing in the latest development update.

The repository README also describes:
- `apps/web`: Next.js web client.
- `apps/android`: Kotlin/Jetpack Compose Android app.
- `services/api`: FastAPI backend.
- `database/migrations`: PostgreSQL/PostGIS schema.
- `infra`: local PostGIS service.
- `docs`: product and build notes.

## Verification caveat
At checkpoint time, the latest production compilation and end-to-end smoke-test result had not been confirmed in the conversation. Do not represent production readiness, live government retrieval, production authentication, payment processing or a live AI research agent as complete without checking the repository and CI.

The README currently states that live government retrieval integrations, production authentication, payment processing and an AI research agent are not enabled. Reconcile this statement against the latest branch before making public readiness claims.

## Resume point
1. Inspect the latest GitHub branch, commits and CI; run production build and smoke tests and record actual results.
2. Continue the parcel identity/cross-reference engine: ULPIN, survey/gat number, village and jurisdiction relationships while preserving original values and ambiguity.
3. Build map-based property discovery and survey overlays.
4. Add person + village search and AI-assisted research planning with source availability clearly labelled.
5. Continue document extraction, evidence chronology and regulatory layers.
6. Implement customer-authorised document retrieval/fulfilment only after permitted workflows and fee disclosures are confirmed: authorisation, government fee/GRN, Index II/document identifiers, secure storage, OCR, delivery, payment verification and audit trail.

## Project separation
This repository belongs to BhoomiTrace. The new project must have its own project identity and repository or a clearly separate repository path. Keep this project intact for later continuation.
