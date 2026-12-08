# Transactional payment and parcel-entitlement processing

## What this module does

The provider-neutral service receives normalized notifications from a future server-side payment adapter. It does not implement gateway signature verification, does not expose an HTTP route, and must never receive browser-submitted payment claims.

The adapter must verify the provider's cryptographic signature, timestamp/replay policy, event identity and authenticity before calling this service. The service then checks the event against the stored order and performs order, entitlement and webhook-event changes in a serializable database transaction.

## Successful payment

A payment can grant access only when:
- the notification is authenticated by the adapter;
- provider and provider order ID match the stored order;
- provider payment ID is present;
- the stored order is CREATED or PENDING;
- amount in integer paise and currency match the server-created order; and
- no prior entitlement row exists for the same account and parcel.

The order is marked PAID, an ACTIVE parcel entitlement is created, and the webhook event is marked PROCESSED in the same transaction. A duplicate provider event ID is treated idempotently. Serialization conflicts are returned for retry.

## Repeat purchases / already-entitled customers

The current database schema has a unique constraint on accountId + parcelId. This service will not overwrite an old entitlement or discard its purchase history. If a valid payment arrives for an account that already has an entitlement row for the parcel (including expired or revoked rows), the event is flagged for manual review. Do not enable repeat purchase or entitlement renewal until the schema is extended to a many-orders-to-entitlement history model and the commercial rules are defined.

A payment captured despite this condition requires operator reconciliation/refund; do not silently discard it.

## Full refunds

Only a verified full refund for the exact provider payment ID, full stored amount and currency can be processed. The purchase order becomes REFUNDED and its ACTIVE entitlement becomes REVOKED in one transaction. Partial refunds are not supported; a provider partial-refund notification is rejected by the existing full-refund match policy.

## Operational safeguards still required

- Implement and independently test a gateway-specific signature verifier and replay window.
- Add a provider adapter with strict event-type allowlisting and provider-side status reconciliation.
- Add a durable retry/dead-letter worker for RETRY and MANUAL_REVIEW outcomes.
- Add operator-authenticated review, refund, chargeback and manual-revocation workflows with audit trail.
- Add verified customer login, session validation and server-side teaser UUID to parcel resolution.
- Add a production database and test transaction rollback, concurrent duplicate webhooks, captured-payment/manual-review and refund scenarios.
- Do not expose a public entitlement lookup until it derives account identity from a verified server-side session.
- Keep parcel geometry's separate source permission and geometry verification checks in force.

No payment provider, checkout, OTP flow or public unlock endpoint is connected by this work.


Webhook replay hardening: if a provider reuses the same event ID with the same stored payload hash, it is treated as a duplicate. Reuse of that event ID with a different payload hash is rejected for manual review as an event-identity conflict. Payment events must also carry a valid provider order ID. This is separate from cryptographic signature verification, which remains the adapter's responsibility.
