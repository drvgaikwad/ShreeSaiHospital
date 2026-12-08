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
