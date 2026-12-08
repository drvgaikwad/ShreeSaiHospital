# Payment gateway order boundary

The provider-neutral order service converts an authenticated, active parcel quote into one internal purchase order, then asks an injected server-side gateway adapter to create the provider order.

## Invariants
- Requires an authenticated, verified customer session.
- Quote must belong to that customer, be active and unexpired; retries may resume an already-converted quote only when its linked internal order exists.
- The supplied idempotency key must match the one persisted on the quote.
- Internal purchase order amount and currency come only from the stored quote. The browser cannot supply an amount, currency, parcel ID or provider order ID.
- The purchase order is linked one-to-one to the quote. Its provider idempotency key is stable across retries.
- A partial unique database index prevents multiple concurrent CREATED/PENDING orders for the same customer and parcel; quote creation also refuses a new quote while such an order exists.
- The gateway response must echo the exact paise amount and INR currency.
- Any checkout redirect must be HTTPS and use a hostname explicitly allowlisted by the adapter.
- A failed network attempt leaves the internal order in CREATED state so a retry can call the provider with the same idempotency key. No entitlement is granted here.
- A successful response stores the provider order ID and moves the internal order to PENDING.
- Entitlement is still granted only by the separate verified webhook transaction.

## Provider integration status
This is an adapter interface and orchestration service only. There is no live provider adapter, webhook HTTP route, API secret, checkout page, or payment enabled. A provider implementation must verify webhook signatures, timestamps and replay protection independently before calling the verified-payment transaction service. Do not trust browser redirects as evidence of payment.

## Before production
Implement provider-specific request signing and response verification; persist an auditable provider response hash; add rate limits and CSRF/origin protection to the future route; test concurrent retries against the production database; configure a provider-specific webhook secret; and reconcile provider orders against internal orders. Do not enable real checkout until legal terms, refund policy, GST/accounting treatment and itemised fees are finalised.
