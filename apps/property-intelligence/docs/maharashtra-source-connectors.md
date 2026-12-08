# Maharashtra government-source connector plan

## Operating rule

This project does not assume that a public website is an API. No production connector may log in, solve CAPTCHA, reuse a citizen's credentials, scrape around controls, or download records unless the department's current terms and an authorised workflow permit it. A source remains disabled until its access method, fees, retention, attribution, rate limits and authorisation have been reviewed.

## Live application source catalogue

The application exposes a read-only source coverage catalogue at `/api/sources/coverage`. Its implementation is in `lib/sources/maharashtra-catalog.ts`.

The catalogue distinguishes official services, documented manual workflows, access/permission review, and connected live adapters. All Maharashtra sources currently have `liveConnector: false`. This catalogue is descriptive metadata only: it does not query government systems and does not assert that a particular parcel or document is available.

## Revenue and registration sources

### 1. IGR Maharashtra — e-Search / Index II

Official department: https://igrmaharashtra.gov.in/

Official citizen guidance: https://grievanceigr.maharashtra.gov.in/pdf/SARATHI_Eng.pdf

The department's citizen guidance documents two e-Search paths:

- Property search: district, village and property number (Gat, Survey, Plot or property number); results can include transaction rows, Index II and a document ID used in the document-download workflow.
- Document-number search: Sub-Registrar district/office, registration year and document number.
- The same guidance says the e-Search facility does not search by a person's name.
- The guidance says Index II for most records registered under the computerised system from 2002 onward is available; this is not a guarantee that every office or document is covered.

A separate Sub-Registrar Office search route is documented in the department's Citizen Charter for:
- a specific registered document / Index II;
- all registered documents for a property / Index II; and
- all documents of a person or party / Index I.

The Citizen Charter describes a written application with the relevant information and period. This is a different workflow from the online e-Search omnibox and must not be represented as a live online name search.

### 2. Revenue records — Mahabhumi / Bhulekh

Official gateway: https://mahabhumi.gov.in/Mahabhumilink/

Official department FAQ: https://bhumiabhilekh.maharashtra.gov.in/HelpAndFAQs/HelpAndFAQs

The department identifies these distinct services:
- Bhulekh: view-only 7/12.
- Digitally signed 7/12, 8A, mutation extracts and property cards through the premium services / digital-satbara route.
- e-Records: historical scanned records; the FAQ says older mutation records before the digital workflow may be available there, while digitised mutation availability is described from 2016 onward.
- Digital 7/12, 8A and mutation documents have a government fee; the department FAQ currently describes ₹15 per copy for the specified digital extracts. Fees must be rechecked at transaction time.

The view-only portal and digitally signed copies are different products. Never label a view-only screen or internally indexed transcription as a certified government extract.

### 3. ULPIN / Bhu-Aadhaar and cadastral geography

Maharashtra Government Resolution dated 28 July 2022 approves assignment of a unique parcel identifier and describes an 11-digit random identifier in its state procedure. National ULPIN material describes a 14-character alphanumeric identifier. Therefore, store the exact official identifier as a string and do not hard-code one universal length or derive it from a survey number.

Official Maharashtra GR: https://gr.maharashtra.gov.in/Site/Upload/Government%20Resolutions/Marathi/202207281526097319.pdf

The identifier is useful for linking parcel records across systems, but it is not a replacement for village, survey/Gat number, subdivision, cadastral geometry, or the source record. A parcel should be assigned an identifier only when the issuing government source confirms the association.

## Connector architecture and implementation status

| Connector | Intended capability | Current status |
|---|---|---|
| IGR property-number search | Discover registered transactions by village + survey/Gat/CTS/plot number | Not connected |
| IGR document-number search | Resolve document number + year + SRO | Not connected |
| IGR Index II retrieval | Retrieve the specific index/document ID after authorised access | Not connected |
| IGR Index I party search | Operator-assisted SRO request workflow, with period and application evidence | Not connected |
| Mahabhumi view-only | Identify the matching revenue record and source reference | Not connected |
| Digitally signed 7/12 / 8A / Ferfar | Customer-authorised paid retrieval or approved integration | Not connected |
| e-Records | Historical scan discovery/retrieval where available | Not connected |
| ULPIN | Search and link exact official parcel identifier | Data model and omnibox search implemented; no official ULPIN feed connected |

The ULPIN field is optional and unique when populated. The importer accepts a source-verified value; it must never manufacture one. The search endpoint can find a parcel by exact ULPIN without asking for a village, or by survey/Gat number with village context.

## Normalised record requirements

Every imported result must retain:
- source registry ID, official source URL, approved access method and terms-review state;
- source external record key, retrieval timestamp, source publication date if present and content hash;
- state, district, taluka, village and source-provided village code;
- parcel survey/Gat/CTS/plot number, subdivision, exact ULPIN when supplied and source provenance;
- registration document number, registration year, Sub-Registrar office, Index II/document ID, instrument type and relevant dates;
- separate document availability and retrieval reference; a listing is not proof that a full deed is downloadable;
- customer authorisation or official payment receipt / GRN where the workflow requires it.

## Search and paid-access policy

- Search by a person's name + village is our own cross-source discovery workflow. Do not imply that the IGR e-Search website itself supports person-name searching.
- Pre-purchase output may indicate that candidate records exist, but must not expose party-to-parcel relationships or full paid document contents.
- Index II is a registration index/summary. The complete registered instrument is a separate document.
- A 7/12 extract, Index II, mutation entry and registered deed are different records. None should be silently substituted for another.
- A search result is informational. It is not a title opinion, identity match, encumbrance certificate, or proof of ownership.
- A paid search should charge only according to the user's disclosed product terms and actual successful service state. Government fees and our service fee must be itemised separately.

## Next engineering work

1. Complete ULPIN migration, importer and search tests.
2. Add a source-registry onboarding console with disabled-by-default connector records.
3. Implement an operator-assisted retrieval case workflow: consent, source request, government fee/GRN, returned document ID, secure file intake, malware scan, hash, audit and delivery.
4. Only after written access approval or an official integration specification is obtained, implement a live IGR or Mahabhumi adapter against that exact interface.
5. Add source coverage dates and explicit "not indexed / unavailable / access pending" states so absence from our index is never mistaken for absence of a government record.
