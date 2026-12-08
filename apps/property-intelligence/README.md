# Property Intelligence MVP

Independent India-wide property-record discovery platform. Maharashtra is the first operational state; the schema is state-neutral.

## Current implementation
- Responsive Next.js application with person, parcel, and document-reference search entry points.
- Search API validates inputs and encrypts submitted payloads with AES-256-GCM before persistence.
- PostgreSQL/Prisma schema for geography, parcels, person entities, source records, source provenance, party relationships, and discovery runs.
- Search intake is not yet connected to government portals, document retrieval, payments, or an AI provider.

## Data integrity rules
1. A person-name match is a possible record match, not proof of identity, ownership, title, possession, or legal rights.
2. Preserve the party role as recorded; map it to a controlled role only with documented evidence.
3. Every indexed record must carry its source registry, retrieval timestamp, record type, and source reference/hash where available.
4. Ingest only through official APIs, authorised integrations, permitted portal workflows, customer-authorised retrieval, or customer uploads.
5. Never seed production with fabricated property or ownership records. Synthetic fixtures must be marked and excluded from production.
6. Keep person names and identifying evidence encrypted. Search tokens must be keyed HMAC values, never plain names.

## Geography
State → District → Taluka → Village → PropertyParcel. Names and local codes are data, not hard-coded assumptions. Add transliterations and aliases later in a dedicated table with language and provenance.

## Source onboarding
Before enabling a source, document its operator, official URL, record categories, access method, terms/authorisation review, rate limits, permitted retention, attribution, update frequency, and escalation contact. SourceRegistry.enabled remains false until review is complete.

## Environment and production readiness
Configure DATABASE_URL and a randomly generated 32-byte hex DATA_ENCRYPTION_KEY. Keep secrets out of Git. Production requires managed secret storage, key rotation, access controls, authentication, abuse protection, retention/deletion procedures, and security review.

## Next milestones
1. Audited source onboarding and ingestion jobs.
2. Geography master-data import from approved official datasets.
3. Marathi/English normalisation and transliteration aliases with provenance.
4. Evidence-based discovery and duplicate resolution.
5. Authentication, consent, payment ledger, AI usage metering, and document delivery.
