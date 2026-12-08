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

## Maharashtra Common Village Master — geography hierarchy

Official portal: https://mahavillages.mahabhumi.gov.in/

Official technical guide (10 October 2022): https://mahavillages.mahabhumi.gov.in/pdf/LGD%20WebServices.pdf

The portal describes the Common Village Master as the updated Maharashtra directory of LGD districts, talukas, villages and local bodies, mapped to codes used by land-record and registration computerisation projects. Its current public page reports 36 districts, 358 talukas and 44,929 villages. Treat these as portal-reported counts, not a substitute for validating a dated downloaded snapshot.

The technical guide documents POST endpoints for:
- `GetState`
- `GetAllDistricts`
- `GetAllTalukas`
- `GetAllVillages`
- `GetTalukasOfDistrict` with `distcode`
- `GetVillagesOfDistrict` with `distcode`
- `GetVillagesOfDistrictAndTaluka` with `distcode` and `talukacode`
- `epcisService` for the ePCIS-specific taluka/village codes
- `eferfarService` for eFerfar-specific taluka/village codes
- `c2011Service` for Census 2011 cross-reference codes

The guide publishes the API host as a plain-HTTP IP address. This creates an integrity risk: responses can be intercepted or modified in transit. Therefore:
- The fetch script is opt-in and requires `ALLOW_MH_MASTER_HTTP=true`.
- It requires `IMPORT_OPERATOR_ID` and `MH_GEOGRAPHY_SOURCE_REGISTRY_ID`.
- It writes district JSON snapshots only; it does not write to the database.
- Snapshots must be reviewed and their source registry must be approved before using `db:import-geography`.
- Do not send personal data or credentials to these endpoints.
- Reconfirm the current endpoint, terms and permission with the department before production use.

### Snapshot commands

```bash
cd apps/property-intelligence
ALLOW_MH_MASTER_HTTP=true \
IMPORT_OPERATOR_ID="approved-operator-id" \
MH_GEOGRAPHY_SOURCE_REGISTRY_ID="approved-source-registry-id" \
npm run db:fetch-maharashtra-geography -- ./data/maharashtra-geography-snapshots
```

The command creates one JSON snapshot per district. Review the files, then import an approved district snapshot using the existing command:

```bash
IMPORT_OPERATOR_ID="approved-operator-id" npm run db:import-geography -- ./data/maharashtra-geography-snapshots/district-466.json
```

The import command continues to enforce the source registry's enabled/terms-reviewed state and matching access method. Do not enable the registry merely to bypass review.

### Geography lookup API

`GET /api/geography/lookup?q=<name>&level=village` searches the already-imported alias index. Supported levels are `state`, `district`, `taluka`, and `village`. It returns administrative geography and matched language alias only; it does not return person-to-parcel links or claim parcel boundaries.

### Namespaced geography identifier crosswalk

The schema now includes `GeographyExternalCode`. It stores an external code with its namespace, entity level, source registry, import batch and linked geography entity. The current importer writes the Common Village Master / LGD codes using namespace `MH_LGD`.

This avoids treating an ePCIS taluka code, eFerfar taluka code, Census 2011 code, LGD code or a land-record portal code as interchangeable. The next crosswalk import should populate separate namespaces (for example `MH_EPCIS`, `MH_EFERFAR`, and `CENSUS_2011`) using the department's documented service responses. No such crosswalk feed is imported yet.

### Identifier discipline

The common master LGD code, ePCIS code, eFerfar code, Census 2011 code, village name and any land-record portal code are separate identifiers. Preserve the namespace and source for each. Never overwrite one system's code with another system's code just because the names match.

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

## Cadastral map and parcel geometry foundation

The official Mahabhunakasha service is identified as the Maharashtra map-with-land-records source. Government district guidance describes maps linked to village 7/12 sample numbers, City Survey Numbers and Survey Numbers, and the portal exposes district/taluka/village and plot-number selection. This confirms a public map service and parcel-map discovery journey; it does **not** establish a general-purpose bulk GeoJSON API or permission to mirror its map data.

- Official map portal: https://mahabhunakasha.mahabhumi.gov.in/27/index.html
- Government district explanation: https://mumbaisuburban.gov.in/en/land-records/
- Current service directory: https://bhumiabhilekh.maharashtra.gov.in/Services

The `ParcelGeometry` model stores source-provenanced Polygon/MultiPolygon GeoJSON in EPSG:4326, bounding coordinates, positional-accuracy metadata, source capture/retrieval dates, licence note and a verification status. Geometry imported from a source is always `UNREVIEWED`; it must not be rendered as a confirmed parcel boundary until reviewed. The model is deliberately independent of ownership and party-link records.

### Controlled geometry import

A GeoJSON FeatureCollection must identify `sourceRegistryId`, `accessMethod`, `licenseNote`, and a `parcelId` on each feature. The source registry must be enabled, terms-reviewed and classified as `PARCEL_GEOMETRY`. Every parcel ID must already exist. The importer accepts Polygon/MultiPolygon coordinates in EPSG:4326, checks coordinate ranges and closed rings, enforces file/feature/vertex limits, records an import batch and audit event, and leaves each feature unreviewed.

```bash
cd apps/property-intelligence
IMPORT_OPERATOR_ID="approved-operator-id" npm run db:import-parcel-geometry -- /secure/path/approved-parcels.geojson
```

This command is an ingestion capability only. No Mahabhunakasha scraping, bulk export, map-tile extraction or live geometry feed is enabled. Before loading any geometry, obtain the relevant dataset/API specification and written reuse permission, confirm coordinate reference system and positional accuracy, and map the source's plot identifiers to the internal parcel IDs using an auditable crosswalk. A map outline is an informational spatial representation, not a cadastral demarcation, survey or proof of title. The current JSONB model is a safe provenance-first foundation; a PostGIS spatial index can be introduced after the approved data source and production database extension support are confirmed.

## Reviewed legacy geography-code crosswalks

The Common Village Master guide documents separate ePCIS, eFerfar and Census 2011 code services. These codes are not interchangeable with LGD identifiers. The importer therefore stores each source namespace independently (`MH_EPCIS`, `MH_EFERFAR`, `CENSUS_2011`) and never overwrites the canonical LGD code.

Use `db:import-geography-crosswalk` only with a reviewed JSON crosswalk and a separately approved `GEOGRAPHY_CROSSWALK` source-registry entry. Each row must explicitly be either `APPROVED_MATCH` with a verified internal target ID and review method, or `UNRESOLVED` with no target ID. No fuzzy or name-only automatic matching is performed. Unresolved codes remain searchable/auditable as source codes but are not attached to a district, taluka or village.

```bash
cd apps/property-intelligence
IMPORT_OPERATOR_ID="approved-operator-id" npm run db:import-geography-crosswalk -- /secure/path/reviewed-crosswalk.json
```

Required JSON shape:

```json
{
  "sourceSystem": "MH_EPCIS",
  "sourceRegistryId": "approved-source-registry-id",
  "accessMethod": "OFFICIAL_API",
  "retrievedAt": "2026-12-08T00:00:00.000Z",
  "stateCode": "27",
  "districtCode": "466",
  "rows": [
    { "entityType": "TALUKA", "code": "legacy-code", "decision": "APPROVED_MATCH", "targetId": "internal-taluka-id", "matchMethod": "OFFICIAL_CROSSWALK", "reviewedBy": "reviewer-id", "reviewNote": "Verified against department crosswalk" },
    { "entityType": "VILLAGE", "code": "ambiguous-code", "decision": "UNRESOLVED", "reviewedBy": "reviewer-id", "reviewNote": "Multiple candidate villages; manual resolution required" }
  ]
}
```

Supported `matchMethod` values are `EXACT_CODE_AND_PARENT`, `EXACT_NAME_AND_PARENT`, `MANUAL_DOCUMENT_REVIEW`, and `OFFICIAL_CROSSWALK`. The importer validates the target entity type, its state and district ancestry, source registry approval, source namespace, duplicate codes in a file, and records approved/unresolved counts on the geography import batch. The sample IDs and codes above are illustrative only; do not import them.

Do not populate this crosswalk from a guessed endpoint or from name similarity alone. First obtain the current department service response format and written access/reuse terms. Where a legacy code cannot be matched uniquely and evidentially, leave it unresolved.

## Privacy boundary for person-name discovery

Person-name discovery responses are locality-only teasers. The API deduplicates candidate parcels internally and returns an opaque per-response candidate reference plus village/taluka/district/state labels. It does not return the matched person's parcel association, internal parcel ID, survey/Gat number, ULPIN, party role, source-record ID, or source document reference in the unpaid response. The client similarly presents a candidate-area preview and does not display parcel identifiers before unlock.

This is a product access boundary, not a claim that a name match is a verified identity or ownership fact. The current map canvas is still illustrative; actual candidate map markers require an approved geometry source and reviewed parcel geometry before coordinates or boundaries can be shown.


## Map workspace: geography lookup and pre-purchase response boundary

- The map workspace includes a district/taluka/village lookup control backed by `GET /api/geography/lookup`. Selecting a match records the administrative locality in the interface; it does not claim to locate a parcel or move the map to a coordinate.
- The lookup reads the imported, provenance-backed geography alias master. If the master has not been imported, the UI reports that no match is available in the imported index; it does not fabricate a result or silently substitute a web search.
- The map canvas remains explicitly illustrative. No parcel markers or boundaries are drawn from a locality name, a person-name match, or a guessed coordinate.
- Unpaid exact-parcel discovery now returns only locality hierarchy, an opaque response identifier, and the number of indexed records available. It does not return parcel database IDs, survey/Gat number, ULPIN, source registry identity, source-record ID, document reference, or record-party association.
- Person-name discovery remains a separate locality-only teaser path. The two teaser helpers are covered by tests that assert sensitive parcel and source identifiers are absent from serialized responses.
- The paid-unlock and entitlement service is not implemented yet. These responses are privacy-safe previews, not a payment integration; do not expose full source records or geometry through another route until server-side identity, payment, and entitlement checks exist.
- Parcel geometry remains unavailable until an approved geometry source is imported and independently verified. Even then, only verified geometry with an enabled, terms-reviewed source registry may be considered for display; geometry is not a legal demarcation or title proof.


### Administrative hierarchy navigation

- Geography lookup supports a parent-scoped sequence: select a district, request talukas under that district, then request villages under the selected taluka. The API accepts an optional opaque `parentId` filter; it returns only geography aliases and hierarchy labels.
- Selecting a village in the map workspace supplies its village, district and state code as context for a subsequent person, survey/Gat or registration search. An explicit village typed in the query takes precedence over the selected map village.
- A selected district or taluka is not treated as a parcel location. Survey/Gat and person-name searches still require a village-level scope; ULPIN can be searched independently.
- This hierarchy is navigation over imported administrative master data only. It does not geocode a village, draw a village boundary, or imply that parcel geometry exists.


### Operator verification of imported parcel geometry

Imported geometries always begin as `UNREVIEWED`. The schema now records `reviewedBy`, `reviewedAt`, `verificationNote` and a measured `positionalAccuracyM` when an operator explicitly verifies a feature. Verification is a separate action; it is not performed automatically by the importer.

Before reviewing a feature, confirm from the source material and parcel crosswalk that:
- the source registry is enabled, terms-reviewed and classified as `PARCEL_GEOMETRY`;
- the geometry has a source feature key and a recorded licence/reuse note;
- the CRS is EPSG:4326 and the geometry type is Polygon or MultiPolygon;
- the source feature is correctly linked to the intended internal parcel;
- the positional accuracy value is documented/measured, not guessed; and
- the review note records the evidence used to establish the linkage and spatial quality.

Run the review command for one geometry ID at a time:

```bash
cd apps/property-intelligence
IMPORT_OPERATOR_ID="reviewer-id" \
GEOMETRY_REVIEW_NOTE="Checked source feature against approved village survey crosswalk and source metadata" \
GEOMETRY_ACCURACY_M="2.5" \
npm run db:review-parcel-geometry -- "geometry-id"
```

The command only transitions `UNREVIEWED` to `VERIFIED`, uses a conditional update to prevent concurrent double-review, and records an audit event against the import batch. It refuses to verify geometry if the source registry is disabled, terms are not reviewed, source category is wrong, licence note or source feature key is missing, or the CRS/type is unsupported. The accuracy value must be backed by source evidence; entering a value is not itself evidence of accuracy.

The shared visibility policy is fail-closed: a feature is eligible for any future map query only if its status is `VERIFIED` and its source registry remains enabled, terms-reviewed and categorised as `PARCEL_GEOMETRY`. Disabling or withdrawing source approval makes previously verified features ineligible again. This policy is unit-tested.

This review command does not expose a public geometry API, create map markers, or grant paid access. Authentication, payment entitlements and an authorised geometry feed are still prerequisites for a customer-facing parcel map.
