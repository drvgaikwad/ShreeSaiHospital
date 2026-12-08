# Authorised OCR field review

This layer adds server-side review operations for OCR candidates. It does not expose an HTTP endpoint or establish an administrator identity system by itself.

## Implemented

- The review queue is queried only after an injected trusted-server reviewer authorizer returns a reviewer ID.
- Queue results include only jobs in NEEDS_REVIEW and fields still PENDING. Reviewer-authorizer errors fail closed before database reads.
- Candidate values and evidence are decrypted only through an injected server-side decryption adapter. Invalid encrypted payloads fail closed.
- ACCEPT validates the original extracted value; CORRECT validates the proposed value against the same field-specific rules; REJECT records a rejection without promoting the value.
- Corrected values are encrypted before persistence. Reviewer ID and timestamp are recorded on the field.
- The field decision and OCR job completion are transactional. A job moves to COMPLETED only when no PENDING fields remain. Concurrent or stale decisions fail closed.
- The service returns no raw OCR page text and never stores plaintext correction values or arbitrary reviewer notes.

## Required integration before production

1. Implement a separate reviewer identity provider and role/permission check. Do not reuse a customer session as a reviewer credential.
2. Call these service functions only from server-only routes/actions after CSRF/origin protections and reviewer authorisation.
3. Supply authenticated-encryption adapters backed by managed KMS keys, with key rotation and access audit.
4. Add reviewer UI, immutable audit/event retention, operational monitoring and privacy/retention controls.
5. Keep accepted OCR values in a review staging layer. Do not create or modify SourceRecord, ParcelPersonLink, RegistrationDetail, ULPIN links or parcel ownership timelines from OCR alone.

## Data quality boundary

OCR and classification are candidate extraction, not an authoritative source. Human acceptance improves transcription quality but does not independently verify the document's provenance, authenticity, currentness, legal effect or the identity of parties. Downstream indexing must separately validate source permissions, document provenance, customer entitlement and the distinction between an informational record and proof of title.

## Reviewed-document comparison

A separate pure comparison utility can compare only human-reviewed ULPIN, survey/Gat number, registration number, date and document-type facts across two documents. PENDING and REJECTED fields are ignored. It preserves identifiers as strings (including leading zeros), reports matches/changes/one-sided values, and excludes names, party roles and ownership claims. Differences are informational discrepancies for further review, not evidence of ownership, title, fraud or legal validity.
