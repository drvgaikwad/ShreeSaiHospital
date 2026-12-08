# Payment event validation policy

This module is a provider-neutral second validation gate. A future provider adapter must first verify the provider's cryptographic signature, timestamp/replay window, and event authenticity. It then passes only the minimum normalized fields to this policy.

## Payment acceptance

A payment event matches only when:
- the provider signature was verified by the adapter;
- provider and provider order ID exactly match the stored order;
- the provider payment ID is present;
- the order is still CREATED or PENDING and is not refunded;
- the amount is a positive safe integer in paise and exactly matches the server-stored amount; and
- currency matches (case-insensitive).

This policy does not authenticate a webhook, write to the database, mark an order paid, or grant access. Do not expose it as a client-callable endpoint. The caller must be a server-side provider adapter.

## Refund acceptance

The current rule accepts only a verified full refund matching the exact provider payment ID, full stored order amount and currency for an order already marked PAID. Partial refunds are deliberately rejected because the product has no partial-refund ledger or entitlement-proration model yet. A future partial-refund feature must explicitly define the customer entitlement outcome and accounting treatment.

## Still required before live checkout

- Select a payment provider and implement its signature verification, timestamp/replay policy and provider-side reconciliation.
- Persist provider event IDs idempotently and process state changes in a database transaction.
- Grant/revoke parcel entitlements in the same transaction as the corresponding order transition.
- Audit administrative overrides and refund/chargeback actions.
- Add authenticated customer sessions, verified contact method, server-side teaser-to-parcel resolution, server-calculated prices, and end-to-end provider sandbox tests.

No payment endpoint or gateway is enabled by this change.
