# Property Intelligence MVP

Independent India-wide property-record discovery platform. Maharashtra is the first operational state; the schema is state-neutral.

## Current implementation
- Responsive Next.js application with person, parcel, and document-reference search entry points.
- Search API validates inputs and encrypts submitted payloads with AES-256-GCM before persistence.
- PostgreSQL/Prisma schema for geography, parcels (including optional official ULPIN), person entities, source records, source provenance, party relationships, import batches, audit events, and discovery runs.
- Person and parcel discovery searches only enabled, terms-reviewed indexed sources. Parcel discovery supports village + survey/Gat or exact source-verified ULPIN.
- A bounded import-batch contract and private operator CLI importer are available; there is no public ingestion endpoint.
- Importer checks source approval and access-method agreement, requires an existing official geography hierarchy, encrypts names and document references, uses keyed name tokens, skips exact duplicate versions, and retains changed source versions as superseded records.
- Search intake is not yet connected to government portals, document retrieval, payments, or an AI provider.

## Data integrity rules
1. A person-name match is a possible record match, not proof of identity, ownership, title, possession, or legal rights.
2. Preserve the party role as recorded; map it to a controlled role only with documented evidence.
3. Every indexed record must carry its source registry, retrieval timestamp, record type, and source reference/hash where available.
4. Ingest only through official APIs, authorised integrations, permitted portal workflows, customer-authorised retrieval, or customer uploads.
5. Never seed production with fabricated property or ownership records. Synthetic fixtures must be marked and excluded from production.
6. Keep person names and identifying evidence encrypted. Search tokens must be keyed HMAC values, never plain names.
7. Never fetch arbitrary URLs supplied inside an import file. Source adapters must use fixed, reviewed endpoints and explicit allowlists.
8. Do not merge person entities solely because their names match. Entity resolution must be a separate evidence-based operation.

## Geography
State → District → Taluka → Village → PropertyParcel. Names and local codes are data, not hard-coded assumptions. The importer requires the official geography hierarchy to exist already; it never invents or silently creates geography. Add transliterations and aliases later in a dedicated table with language and provenance.

## Controlled import worker

The importer is a private operator CLI, not an unauthenticated web route. Run it only in a trusted environment after database migrations, source approval, and geography master-data loading:

```bash
npm run db:migrate
IMPORT_OPERATOR_ID="operator-id" npm run db:import -- /secure/path/approved-batch.json
```

Required environment:
- `DATABASE_URL`: PostgreSQL connection.
- `DATA_ENCRYPTION_KEY`: 32-byte hexadecimal AES-256 key.
- `SEARCH_TOKEN_KEY`: at least 32 random bytes used for HMAC name tokens.
- `IMPORT_OPERATOR_ID`: accountable operator identifier for the audit record.

The importer accepts only a local JSON file (maximum 5 MiB, 500 records), validates required geography and party fields, refuses the example template, verifies `SourceRegistry.enabled=true`, `termsReviewed=true`, and exact access-method agreement. Customer-upload and customer-authorised batches require an authorisation reference. It never fetches a URL from an import file.

Each batch is atomic. Exact source-record versions are skipped on re-import; changed content creates a new version and marks the previous active version superseded. Names, role evidence, and source document references are encrypted before persistence. A keyed HMAC token supports candidate lookup, but same-name people are deliberately not merged. Audit records contain counts and identifiers only, not names or raw payloads.

This CLI is an operator-controlled ingestion primitive, not a complete production admin console. Before production use, add operator authentication/authorisation, managed secrets and key rotation, upload malware scanning, retention/deletion controls, and security review. Never commit source documents, batch files, or secrets to Git.

## Source onboarding
Before enabling a source, document its operator, official URL, record categories, access method, terms/authorisation review, rate limits, permitted retention, attribution, update frequency, and escalation contact. SourceRegistry.enabled remains false until review is complete.

## Environment and production readiness
Configure DATABASE_URL and a randomly generated 32-byte hex DATA_ENCRYPTION_KEY. Configure SEARCH_TOKEN_KEY with at least 32 random bytes. Keep secrets out of Git. Production requires managed secret storage, key rotation, access controls, authentication, abuse protection, retention/deletion procedures, and security review.

## Maharashtra government source plan

See [Maharashtra IGR, Mahabhumi and ULPIN connector plan](docs/maharashtra-source-connectors.md). No live government portal adapter is connected or enabled yet. Public portals are not assumed to expose APIs; connectors require reviewed access terms and an authorised workflow.

ULPIN is stored as an exact string, not a number. Maharashtra's 2022 GR describes an 11-digit state procedure, while national ULPIN material describes a 14-character alphanumeric identifier. Do not hard-code a universal length or generate an identifier locally. Only import an identifier supplied by an authoritative source and link it to a parcel record.

## Next milestones
1. Complete ULPIN import/search validation and load approved Maharashtra state/district/taluka/village master data with provenance.
2. Build source-specific adapters only after terms and access permissions are reviewed.
3. Add Marathi/English normalisation and transliteration aliases with provenance.
4. Add evidence-based discovery and duplicate resolution.
5. Add authentication, consent, payment ledger, AI usage metering, and document delivery.

## Runtime smoke test
GitHub Actions builds the production bundle, starts `next start`, and requests the home page over HTTP. This checks the production server process and page response only; database-backed searches still require PostgreSQL and secrets.


## Maharashtra geography master and bilingual aliases
The geography loader accepts one district per file, with its talukas and revenue villages. Every node must carry an official source code and English name. Marathi/local names and other aliases are stored separately with language, script, and source-batch provenance. No Marathi spellings are generated by transliteration.

Register the source as `recordCategory=GEOGRAPHY_MASTER`, review its official URL and access terms, set its state code and access method, and enable it only after approval. The importer checks source approval and method agreement, records the operator, payload hash and retrieval/publication dates, and refuses the example template.

```bash
npm run db:migrate
IMPORT_OPERATOR_ID="operator-id" npm run db:import-geography -- /secure/path/district.json
```

The loader does not fetch URLs or bypass CAPTCHA. Obtain current data through approved official access. Duplicate place names are distinguished by official parent hierarchy and codes, not names alone.

### Matching rules
- English and Devanagari remain separate script-preserving aliases tied to one official geography code.
- Normalisation handles Unicode compatibility, case, spacing and Devanagari digits.
- It does not transliterate, use phonetic approximation, or merge person identities.


## Source-backed person name variants
If an approved source explicitly prints the same party name in multiple scripts or languages, include those exact spellings in `parties[].nameVariants` with a language code. Each variant is encrypted, indexed with a keyed HMAC token, and tied to the source record. Discovery checks the primary spelling and recorded variants. It never guesses transliterations or merges two person entities because their names resemble one another.

## Maharashtra registration records: Index II and registered documents

The data model now supports structured registration metadata linked to an official village and source record. It can retain Index II type, registration/document number, registration year, Sub-Registrar office, instrument type, execution and registration dates, recorded consideration/market value, document availability, and an encrypted document-access reference. Registration records may also link to a survey/Gat parcel and separately indexed party roles.

The omnibox accepts these search forms:

- `Index II: survey 694 | Ghatnandra` — property-number search within a village.
- `Index II: 123/2020 | Ghatnandra` — an indexed registration reference within a village.
- `Index II: document 123 | 2020 | SRO name | Ghatnandra` — document-number lookup using the registration year and Sub-Registrar office.
- `registration: 123/2020 | Ghatnandra` — same registration-reference lookup.
- `document: reference` — secure intake only; direct document retrieval is not yet connected.

For Maharashtra IGR e-Search, the department guidance describes property-number searches using village and property number, and document-number searches using document number, registration year and Sub-Registrar office. Its citizen helpline guide says the e-Search facility does not search by a person name. Our independent name-and-village discovery is a separate search over approved indexed sources; it must not be represented as a native IGR person-name search.

Index II is a registration index/summary, not the complete registered deed and not a conclusive title certificate. A full document is available only when the source explicitly provides it or it is retrieved through an authorised customer/government process. Preserve the government document ID, payment receipt/GRN, source and retrieval audit separately; do not automate CAPTCHA or bypass portal controls.

Before payment, registration search returns only a record teaser; party-to-property links and detailed registration contents are not exposed. Full details belong behind the planned paid unlock and an authorised document-delivery workflow. The current registration schema, importer and discovery endpoint are data-model/search foundations only. No IGR portal is queried by the app yet. Do not enable a source registry until its current access terms, permitted workflow, fees, retention, rate limits and authorisation are reviewed.
