# Customer purchase and parcel entitlement foundation

## Current scope

This change adds the database foundation for customer accounts, revocable sessions, parcel-specific purchase orders, parcel entitlements and idempotent payment webhook event tracking. It does not implement login, OTP delivery, a payment gateway, checkout, webhook verification, refunds or a customer-facing unlock endpoint.

## Security invariants

- Customer sessions store only a token hash. Raw session tokens must be random, high-entropy values and must never be persisted or logged.
- Accounts must be verified through a supported authentication flow before checkout. An account with neither verified email nor verified phone must not be allowed to purchase.
- Purchase orders bind one account to one internal parcel ID. The browser must never choose the final parcel ID from an opaque teaser UUID; the server resolves the candidate through a short-lived, server-side mapping and revalidates it.
- Prices are integer paise, not floating-point rupees. The server calculates the price from a published price table; it must ignore any amount supplied by the browser.
- Idempotency keys prevent duplicate order creation. Provider order and payment IDs are unique to prevent accidental reuse.
- A parcel entitlement is unique per account and parcel and is linked to exactly one purchase order. Grant only after a cryptographically verified payment-provider webhook or a provider-side payment status verification; never trust the browser's success redirect.
- Webhook event IDs are unique per provider. Verify signature, timestamp/replay policy, order identity, amount and currency before marking an order paid. Persist only a payload hash and the minimum audit metadata, not raw webhook payloads containing unnecessary personal data.
- Refunds, chargebacks and administrative revocations must revoke or suspend the associated entitlement through an audited transaction.
- Geometry access still independently requires verified geometry and a currently enabled, terms-reviewed PARCEL_GEOMETRY source. A purchase alone cannot make unverified or unauthorised geometry visible.

## Pricing and consumer disclosure

The current schema supports a per-parcel order but does not fix a price. Before production checkout, display the total payable amount, what the unlock includes, whether government charges are additional, document availability limitations, and the refund policy before payment. Do not describe informational search or retrieved records as proof of ownership or title. Separate government fees, platform retrieval assistance charges and optional consultation fees transparently.

## Not yet connected

No authentication provider, OTP provider, payment gateway or refund integration has been selected or connected. No live payment endpoint or public entitlement lookup is exposed by this change. The existing UI must continue to say checkout is not connected until those components are implemented and tested end-to-end.
