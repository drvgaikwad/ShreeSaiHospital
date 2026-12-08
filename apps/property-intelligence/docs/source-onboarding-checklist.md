# Source onboarding checklist

Complete this review for each source before creating or enabling its SourceRegistry entry.

## Identity and legal access
- [ ] Record the government department or authorised record custodian.
- [ ] Record the official portal/API URL and the exact record categories offered.
- [ ] Identify the permitted access route: official API, authorised integration, permitted portal workflow, customer-authorised retrieval, or customer upload.
- [ ] Retain the terms, licence, written permission, or customer consent evidence applicable to this source.
- [ ] Record any geographic, purpose, user, or onward-disclosure restrictions.
- [ ] Confirm whether automated access is permitted; do not assume a public page permits scraping.

## Operational controls
- [ ] Record authentication requirements, rate limits, pagination, and outage behaviour.
- [ ] Record retrieval timestamps, source publication dates, and update frequency.
- [ ] Define permitted retention and deletion rules for source documents and extracted fields.
- [ ] Define attribution, correction, and takedown procedures.
- [ ] Assign a reviewer and review date.

## Data quality and provenance
- [ ] Preserve source identifiers and original wording for party roles.
- [ ] Keep the original source spelling encrypted; create separate normalised matching tokens.
- [ ] Store a cryptographic content hash and retrieval timestamp for each source version.
- [ ] Preserve superseded and withdrawn versions rather than silently overwriting history.
- [ ] Never infer identity, ownership, title, possession, or legal rights from a name match alone.

## Approval gate
A source remains disabled until a responsible operator confirms that the access method and terms have been reviewed. The ingestion worker must independently verify the source registry's enabled and reviewed flags; client-supplied metadata is not approval. Do not build a public source-registration or import endpoint before authentication, operator authorisation, audit logging, and privacy controls exist.


## Maharashtra geography source notes
- **MAH LGD / Common Village Master**: https://mahavillages.mahabhumi.gov.in/ . The portal identifies the Office of Settlement Commissioner and Director of Land Records, Pune as the maintainer of district, taluka and village data. Confirm the current download/service route and its permitted use with the department before automating access.
- **Central LGD**: https://lgdirectory.gov.in/ and Ministry of Panchayati Raj overview: https://panchayat.gov.in/en/lgd/ . LGD assigns unique location codes and includes state, district, sub-district and village entities. Use it as a cross-reference where applicable; do not assume its administrative categories are identical to every revenue-record jurisdiction.
- **Open Government Data catalog**: https://data.gov.in/catalog/local-government-directory-lgd . Check each resource's current terms, update date, schema and download conditions individually.
- Keep the source's own codes and parent links. Do not combine two directories solely by similar names; record crosswalks only where codes or official evidence establish the relationship.
