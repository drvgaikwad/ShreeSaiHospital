# Parcel checkout quote foundation

The checkout service now creates a short-lived, authenticated price quote. It intentionally stops before creating a payment-provider order.

## Configuration
Set both server-side environment variables:
- `PARCEL_UNLOCK_PRICE_PAISE`: positive integer paise amount (for example, `70000` means ₹700.00).
- `PARCEL_UNLOCK_PRICE_VERSION`: version label, such as `2026-12-v1`.

If either value is absent or invalid, quoting is disabled. The browser cannot submit or override the amount. Changing price requires a new version. Do not put these values in a `NEXT_PUBLIC_*` variable.

## Quote rules
- Requires a valid, unexpired customer session and verified account.
- Resolves the opaque teaser token on the server; browser-supplied parcel IDs are not accepted.
- Requires an explicit idempotency key.
- Checks for an existing active entitlement before quoting.
- Refuses prior revoked/expired entitlement cases pending a renewal/history policy.
- Persists the exact amount in paise, INR currency, price version, token hash and 10-minute expiry.
- Repeated request with the same idempotency key and same customer/token returns the same active quote.
- A token cannot create multiple quotes.
- A database partial unique index permits only one ACTIVE quote per customer + parcel, even if the same parcel was discovered through multiple searches.
- An expired active quote is marked EXPIRED before a replacement quote can be created.
- No price is charged and no entitlement is granted by quote creation.

## Not yet connected
No public route calls this service yet. No payment provider has been selected. This does not create a gateway order, payment link, invoice, or receipt. Before production checkout, implement a provider adapter and create its order from the persisted quote amount only; verify the webhook signature and replay window; atomically convert the quote and grant entitlement only after a verified payment event. Add rate limits, CSRF/origin controls, quote expiry cleanup, session-bound teaser tokens and operational refund handling.

The price is a configurable draft, not a final commercial decision. Government charges, third-party charges, retrieval assistance fees and any optional consultation must be itemised separately and disclosed before payment.
