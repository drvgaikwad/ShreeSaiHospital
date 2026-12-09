# OCR processing and human-review pipeline

This increment adds a database-backed OCR job queue and a safe post-OCR processing path. It is deliberately provider-neutral: the platform can later connect a permitted OCR engine without tying the data model to a commercial property-data provider.

## What is implemented

- OCR jobs are created only for the signed-in customer's own artifact.
- The artifact must already be malware-clean and in SCANNED or AVAILABLE state. Quarantined, rejected and unscanned files cannot enter OCR.
- A customer-scoped idempotency key prevents duplicate requests on retries.
- Worker claiming uses a compare-and-set update from QUEUED to PROCESSING; failures store only a bounded machine error code.
- The worker completion service classifies common Maharashtra record types (7/12, 8A, property card, Index II, sale deed, mutation and encumbrance/search report).
- It extracts candidate ULPIN, survey/Gat/plot number, registration/document number and dates from page-numbered OCR text.
- OCR input is bounded to 500 pages, 200,000 characters per page and 5 million characters total; duplicate/invalid page numbers are rejected.\n- Candidate values and their evidence excerpts are encrypted before persistence; the encryption adapter output is checked against database field limits. The OCR service accepts an encryption adapter; it does not store raw OCR page text.
- The job ends in NEEDS_REVIEW, not COMPLETED. Candidates remain PENDING until a future authorised reviewer workflow accepts, corrects or rejects them.
- Field validation checks bounded lengths, page numbers, confidence ranges, identifier shape and calendar-valid dates.

## Worker integration boundary

A future worker must:
1. Claim a queued job using `claimNextOcrJob`.
2. Resolve the artifact's private storage object through a trusted server-side storage adapter.
3. Run file decoding and OCR in a sandbox with resource/time/page limits.
4. Supply page-numbered text, engine name/version and a KMS-backed encryption callback to `completeOcrProcessingJob`.
5. Retain no unnecessary temporary files and never log document text, extracted values, tokens or storage keys.

No OCR vendor is configured and no OCR engine is invoked by this commit. No API route exposes raw OCR text or decrypted field values. The encryption callback must use managed key material and authenticated encryption; a caller must not pass identity/plaintext encryption.

## Review and downstream use

The schema records field-level review status, reviewer, time and optional encrypted correction. The policy exposes explicit ACCEPT/CORRECT/REJECT states. An authenticated administrative reviewer UI and service endpoint still need to be implemented before fields can be approved. Only ACCEPTED/CORRECTED fields should become eligible for verified search indexing, and only after source permissions and customer entitlements are independently checked.

Document classification and OCR are assistive extraction. They do not prove identity, ownership, title, possession, encumbrances or legal validity. A low-confidence or conflicting classification must be reviewed, not silently resolved.


## Authorised field-review service

The next increment adds a transactional review service and append-only review events:

- Every review call requires a server-side `authorizeReviewer` dependency. The reviewer identity is derived by that trusted adapter; the service does not accept a reviewer ID or role from browser input.
- ACCEPT, CORRECT and REJECT apply only to a field still in PENDING state while its OCR job is NEEDS_REVIEW. A compare-and-set update prevents two reviewers from silently overwriting each other.
- Corrections are validated using the same field-specific rules as OCR candidates and encrypted before storage. The original OCR ciphertext is preserved unchanged.
- Review events record reviewer, action, previous/next status and optional bounded note; they never contain plaintext extracted values or evidence.
- The OCR job moves to COMPLETED only when no PENDING fields remain. A job with zero extracted fields still requires a separate operational decision; this review service does not automatically mark it complete.
- Review field update, audit event and job completion check run in one serializable transaction.

This is a service boundary, not a complete reviewer product. No administrative login/role provider, reviewer UI, route, key-management adapter or deployment configuration is connected yet. Production must supply a strong staff identity provider, role/tenant checks, CSRF protection for cookie sessions, rate limiting, and managed authenticated encryption. A caller must never expose the service directly to an untrusted browser.

COMPLETED means the extracted fields have received a human decision; it does not mean that a field is independently verified against an official source. Accepted/corrected fields are not yet published to discovery indexes. Source permission, provenance, entitlement and any official-record reconciliation remain separate gates.
