# Property Intelligence MVP

Independent India-wide property-record discovery platform. Maharashtra is the first operational state; the schema is state-neutral.

## Current implementation
- Responsive Next.js application with person, parcel, and document-reference search entry points.
- Search API validates inputs and encrypts submitted payloads with AES-256-GCM before persistence.
- PostgreSQL/Prisma schema for geography, parcels, person entities, source records, source provenance, party relationships, and discovery runs.
- Person and parcel discovery searches only enabled, terms-reviewed indexed sources and are scoped to the entered village.
- A bounded import-batch contract validates already-normalised JSON batches; it is not yet a public upload endpoint or a database importer.
- Search intake is not yet connected to government portals, document retrieval, payments, or an AI provider.

## Data integrity rules
1. A person-name match is a possible record match, not proof of identity, ownership, title, possession, or legal rights.
2. Preserve the party role as recorded; map it to a controlled role only with documented evidence.
3. Every indexed record must carry its source registry, retrieval timestamp, record type, and source reference/hash where available.
4. Ingest only through official APIs, authorised integrations, permitted portal workflows, customer-authorised retrieval, or customer uploads.
5. Never seed production with fabricated property or ownership records. Synthetic fixtures must be marked and excluded from production.
6. Keep person names and identifying evidence encrypted. Search tokens must be keyed HMAC values, never plain names.
7. Never fetch arbitrary URLs supplied inside an import file. Source adapters must use fixed, reviewed endpoints and explicit allowlists.

## Geography
State → District → Taluka → Village → PropertyParcel. Names and local codes are data, not hard-coded assumptions. Add transliterations and aliases later in a dedicated table with language and provenance.

## Import batch contract
See `docs/import-batch.example.json` for the template. The validator in `lib/ingestion/contract.ts` enforces a 500-record limit, field bounds, supported party roles, duplicate-key rejection, ISO dates, and an authorisation reference for customer-upload/customer-authorised batches.

**The example is a schema template, not real Maharashtra data.** Before persistence, an importer must independently load the source registry and verify `enabled=true`, `termsReviewed=true`, and that the declared access method matches the registered method. It must encrypt party names and source references, derive keyed HMAC name tokens, retain content hashes and retrieval timestamps, and preserve superseded versions. Do not log raw payloads or names.

No public ingestion route is exposed yet: authentication, operator authorisation, upload malware scanning, retention controls, and audit trails must be in place first.

## Source onboarding
Before enabling a source, document its operator, official URL, record categories, access method, terms/authorisation review, rate limits, permitted retention, attribution, update frequency, and escalation contact. SourceRegistry.enabled remains false until review is complete.

## Environment and production readiness
Configure DATABASE_URL and a randomly generated 32-byte hex DATA_ENCRYPTION_KEY. Keep secrets out of Git. Production requires managed secret storage, key rotation, access controls, authentication, abuse protection, retention/deletion procedures, and security review.

## Next milestones
1. Complete a controlled, audited import worker and source approval process.
2. Import geography master data from approved official datasets.
3. Add Marathi/English normalisation and transliteration aliases with provenance.
4. Add evidence-based discovery and duplicate resolution.
5. Add authentication, consent, payment ledger, AI usage metering, and document delivery.


## Runtime smoke test
GitHub Actions builds the production bundle, starts `next start` on the loopback interface, and requests the home page over HTTP. This checks the production server process and page response only; database-backed searches still require PostgreSQL and secrets.
