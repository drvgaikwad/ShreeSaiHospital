# Web application

## Evidence review workspace

Run the API and web app locally. Set NEXT_PUBLIC_API_BASE_URL to the API origin, and set the API's CORS_ORIGINS to the exact web origin (comma-separated; no wildcard).

Open /review, paste a document UUID, and load its extracted pages and fact candidates. The page selector filters candidates to the selected source page. Review decisions and append-only history are read from the API.

This is a development interface only. Authentication, authorisation and reviewer identity are not implemented. Do not expose it or the current API publicly with sensitive customer documents until those controls exist.

The source pane displays extracted text, not a scanned-image viewer. OCR confidence is a transcription signal, not probability that a legal fact is correct.
