# Maharashtra source and geography foundation

This module seeds the Maharashtra state and its 36 district-level jurisdictions and records official source portals for controlled, human-directed research.

## Important boundaries

- Jurisdiction codes beginning `IN-MH-DIST-` are **internal BhoomiTrace keys**, not Government of India LGD codes.
- Taluka and village records are intentionally not invented or seeded here. Import them only from a dated, authoritative government dataset and retain the source URL, retrieval date, source file checksum, original code, language and version.
- A source appearing in the registry is not evidence that BhoomiTrace has permission to automate access, store, index, redistribute or sell its contents.
- Automated retrieval is disabled for every seeded source. Do not bypass CAPTCHA, OTP, authentication, payment, rate limits or other access controls.
- Mahabhulekh is catalogued as a view-only reference. The official Mahabhumi gateway distinguishes view-only services from premium digitally signed records. A view-only display must not be described as a certified copy or proof of title.

## Initial official source register

| Source | Purpose | Current integration posture |
|---|---|---|
| [Mahabhumi](https://mahabhumi.gov.in/) | State land-record service gateway; digitally signed 7/12, 8A, mutation, property-card and e-record services | Human-directed; terms and permission review required |
| [Mahabhulekh](https://bhulekh.mahabhumi.gov.in/) | View-only 7/12, 8A and property-card search | Reference only; no automated retrieval |
| [Directorate of Land Records services](https://bhumiabhilekh.maharashtra.gov.in/Services) | Official service directory, CTS/survey search and land-record service information | Reference only; verify each linked service |
| [IGR Maharashtra](https://igrmaharashtra.gov.in/) | Registration and stamps department | Human-directed; terms and permission review required |\n| [Maharashtra State Data Bank](https://mahasdb.maharashtra.gov.in/rawDataByCatalog.do) | Catalogue lists a District, Taluka, Village Master dataset | Candidate geography source; confirm actual file, date, completeness and reuse terms before import |\n| [Local Government Directory](https://lgdirectory.gov.in/) | Government directory linked from the Maharashtra State Data Bank | Candidate source for administrative codes and hierarchy; retain its version and source metadata |

The Maharashtra district administration also lists IGR Maharashtra, Digital Satbara, Mahabhulekh, Aapli Chawadi and e-Mojni among its land-record resources. See the [Pune district administration's computerisation listing](https://pune.gov.in/en/tenancy-branch/) and [Thane district's land-record service pages](https://thane.nic.in/en/service/computerised-7-12/).

## Next data import

1. Inspect the Maharashtra State Data Bank's District, Taluka, Village Master catalogue entry and the linked Local Government Directory (LGD); confirm the actual downloadable artefact, publication date, completeness and reuse terms. The catalogue listing alone does not prove that a current downloadable file is available.
2. Store the original source file unchanged with SHA-256, source URL, retrieval timestamp and licence/permission record.
3. Map external codes to internal jurisdiction IDs; never use a name-only join.
4. Retain historic names and codes as aliases with effective dates. District renames and boundary changes must not rewrite old document provenance.
5. Load talukas and villages only after source version and completeness checks; record unresolved or duplicate mappings for review.

## Evidence semantics

A property search result is a discovery lead, not proof of ownership. An online view, digitally signed extract, registered instrument, mutation entry and court order are distinct evidence types and must retain their own issuing authority, date, source document and verification state.
