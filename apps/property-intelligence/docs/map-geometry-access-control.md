# Parcel geometry customer-access contract

## Purpose

This contract defines the conditions for displaying imported cadastral geometry in a customer-facing map. It is stricter than the ability to store or internally review a GeoJSON feature.

## Required gates

A parcel geometry feature is eligible for customer display only when all of the following are true at request time:

1. verificationStatus is exactly VERIFIED.
2. The linked source registry is still enabled.
3. The source registry has termsReviewed = true.
4. The source registry category is exactly PARCEL_GEOMETRY.
5. The authenticated customer has a server-verified, active entitlement for the exact internal parcel ID.

Every condition is conjunctive. Missing, stale, malformed or unavailable data must deny geometry access. Re-check source approval at every request so a disabled or withdrawn source immediately stops being eligible.

## Entitlement boundary

The entitlement must be resolved on the server from an authenticated account and a successful payment/unlock record. The browser must never be allowed to assert entitlement by sending a boolean, parcel ID, candidate teaser UUID, or query parameter. An opaque pre-purchase candidate reference is not a credential and must not be accepted as an entitlement.

The current application does not yet implement authentication, checkout, payment reconciliation, or parcel entitlements. Therefore, this policy is a tested access-control foundation only. No public geometry endpoint should be enabled until those systems exist and the entitlement lookup is wired to their server-side records.

## Review and provenance

Geometry ingestion creates UNREVIEWED features. Operator review is a separate audited action and records reviewer, timestamp, evidence note and measured positional accuracy. Review does not create customer entitlement. Source approval and customer entitlement remain independent checks.

The importer and reviewer do not connect to Mahabhunakasha or another government portal. A source dataset, API specification and applicable reuse permission must be secured before production geometry ingestion.

## Tests and implementation

lib/discovery/parcel-geometry-policy.ts implements the pure fail-closed predicate. tests/parcel-geometry-policy.test.ts covers the positive case and denies unreviewed geometry, disabled or unreviewed sources, wrong source categories, and missing/false entitlements.

This policy does not establish cadastral demarcation, identity, current ownership or title. A displayed geometry is an informational spatial representation and must retain its source, capture date and positional-accuracy context.
