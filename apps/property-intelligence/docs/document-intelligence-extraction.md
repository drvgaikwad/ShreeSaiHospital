# Document intelligence extraction foundation

The document-intelligence module is a deterministic post-OCR parser. It accepts page-numbered text from a future OCR adapter and returns candidate ULPIN/Bhu-Aadhaar, survey/Gat/plot identifiers, registration/document numbers and dates with page-level evidence snippets.

## Current scope

- No OCR engine is bundled or invoked.
- No PDF/image bytes are parsed by this module.
- No government portal or external data provider is connected.
- No person identity resolution, title opinion, ownership inference or legal validation is performed.
- Identifiers are preserved as strings; do not coerce numeric-looking parcel identifiers into numbers.
- Devanagari script is not enough to distinguish Marathi from Hindi, so the parser reports a script hint rather than guessing a language.
- Extracted candidates are explicitly marked for human verification and include the page number and text excerpt supporting each candidate.

## Intended processing flow

1. A trusted private-artifact service receives an uploaded/retrieved file into quarantine.
2. File signature, MIME, size, checksum and malware scanning are checked before any document processing.
3. An approved OCR adapter extracts page text and page numbers for supported scripts/languages.
4. This parser proposes candidate fields with source-page evidence.
5. A reviewer verifies/corrects candidates against the source image/PDF.
6. Only verified structured fields may be considered for downstream search/indexing, subject to source permissions and customer entitlement.

The OCR adapter, asynchronous worker, PDF renderer, image preprocessing, model/provider selection, confidence calibration, reviewer UI and persistence of extracted fields remain to be implemented. OCR output is not a government-certified transcript and must never be presented as proof of identity, ownership, title, possession or legal validity.
