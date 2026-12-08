# Document retrieval job and artifact foundation

## Customer-facing request boundary
A retrieval job can be created only when:
- The customer has a verified, active session.
- The customer has an active, unexpired entitlement for the parcel, linked to a PAID and unrefunded purchase order.
- The requested source registry exists, is enabled, and has reviewed terms.
- The source is approved for the parcel's state (when the registry is state-scoped).
- The registry's declared access method is one of the supported retrieval workflows.

The request is idempotent per customer. Repeating the same key and same request returns the existing job; reusing it for different request details is rejected.

## Access methods
- `OFFICIAL_API` and `AUTHORISED_INTEGRATION`: create a queued job, but only when the source registry is enabled and its terms have been reviewed. This does not mean a connector implementation exists.
- `CUSTOMER_AUTHORISATION`: requires an explicit customer confirmation and an authorisation reference. Never request or store the customer's portal password, OTP, PIN or session cookie.
- `PERMITTED_PORTAL`: creates a manual-review job for an authorised operator. No portal automation, CAPTCHA handling, credential replay or bulk copying is attempted.
- `CUSTOMER_UPLOAD` and `MANUAL_IMPORT` are not retrieval connectors; they have separate ingestion workflows.

## Artifact security model
The schema stores private object-storage keys, not public URLs. Artifacts begin in QUARANTINED state and carry MIME type, byte size, SHA-256, encryption-key version, malware scan status, source registry, retrieval job and retention metadata. A future storage adapter must:
1. Upload to a private, non-public bucket using server-side encryption and tenant-scoped object keys.
2. Enforce file-size and MIME allowlists; inspect file signatures rather than trusting extensions or browser headers.
3. Malware-scan and, where appropriate, sanitise PDFs/images before making an artifact AVAILABLE.
4. Keep object keys and signed download URLs server-side; issue short-lived, customer-bound downloads only after entitlement checks.
5. Record checksum, source, timestamps and every state transition in an append-only audit trail.
6. Apply retention/deletion rules and handle legal holds.

No artifact is downloadable while QUARANTINED, SCANNED, REJECTED or DELETED. A clean scan moves it only to SCANNED; an infected file moves to REJECTED; a scan error leaves it quarantined. The AVAILABLE transition requires both a clean scan and an explicit reviewed-and-approved decision. The current code implements the metadata guard and pure state policy, but does not yet connect a scanner or an approval workflow.

## Current implementation boundary
This milestone adds the relational job, artifact and event models, plus the source-policy evaluator and job-creation service. It does not connect a government portal, create a storage bucket, receive file bytes, run OCR, or expose a download endpoint. All Maharashtra government sources remain marked as not connected until their permissions and technical access are confirmed.


Idempotent job requests return the job's actual persisted state (queued, manual review, in progress, retrieved, empty, failed or cancelled), rather than implying that a previously processed job is newly queued.
