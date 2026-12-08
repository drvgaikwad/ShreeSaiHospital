# Product scope

Build an independent, India-wide property-intelligence platform for consumers and enterprise users.

## Permitted data sources
- Official government APIs and authorised integrations.
- Government-operated public portals, accessed only through permitted workflows.
- Customer-authorised retrieval.
- Documents uploaded by customers.

Do not use commercial property-data aggregators. Do not bypass CAPTCHA, OTP, access controls, rate limits or portal terms.

## Evidence rules
- Preserve original uploaded/source documents immutably and record cryptographic checksums.
- Every extracted fact must retain source, page/section, extraction version, confidence and review state.
- OCR and AI output are leads, not authoritative records.
- Never infer that a person owns a property merely from a name match.
- Keep ownership events as dated historical events; never overwrite history.
- A missing record is not proof that an event did not occur.
- Distinguish verified, unverified, conflicting and unavailable evidence.

## Initial product areas
Property search, jurisdiction and identifier resolution, document vault, ownership-event timeline, map, discrepancy analysis and source-backed reports.
