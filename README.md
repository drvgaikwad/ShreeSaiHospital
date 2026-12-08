# Property Intelligence Platform

Independent India-wide property-information platform. This repository currently hosts the first web MVP under `apps/property-intelligence`.

## Product principles
- Search by person, parcel, or document identifier.
- Separate preliminary discovery from paid record retrieval.
- Present government-record information with source, retrieval date, and limitations.
- Never describe a search result, 7/12 extract, or Index II entry as conclusive proof of ownership or title.
- Use official government APIs/authorised integrations, permitted public-portal workflows, customer-authorised retrieval, and customer-uploaded documents. No commercial property-data provider dependency.

## Current status
The first UI is a frontend prototype. Search submission is local demonstration behaviour only; no government data source, AI provider, payment gateway, identity verification, or production backend is connected.

## Run locally
```bash
cd apps/property-intelligence
npm install
npm run dev
```

Open http://localhost:3000.

## Planned architecture
- Web/PWA: Next.js + TypeScript
- API: separately deployable service with strict provider adapters
- Database: PostgreSQL
- Background jobs: document retrieval/OCR/extraction
- AI: tool-based investigation with source citations and cost limits
- Payments: configurable prepaid credits and document-order checkout
- Mobile: Android client consuming the same API after web workflows stabilise

## Important legal/product language
All search results are informational. They may reflect entries in particular government records at a particular time. They are not a legal opinion, title certificate, or proof of ownership. Conflicts and name matches must be clearly labelled as unverified.
