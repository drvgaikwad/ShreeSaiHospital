# Parcel discovery token lifecycle

The discovery API now gives each PERSON or PARCEL teaser a random UUID reference backed by a short-lived database mapping.

## Storage and lifetime
- The raw UUID is returned only in the teaser response.
- The database stores only its SHA-256 hash, internal parcel ID, discovery type, and expiry.
- Tokens expire after 30 minutes.
- PERSON tokens preserve the same privacy boundary as the teaser: no person ID, party role, survey/Gat number, ULPIN, or source-record reference is returned.
- The resolver rejects malformed, unknown, expired, and redeemed tokens.

## Security boundary
A token is only an opaque pointer for a future checkout flow. It is not authentication, a purchase, proof of identity, or entitlement. Any future order endpoint must independently authenticate a verified customer session, resolve the token on the server, enforce server-controlled pricing and idempotency, and check existing entitlement. Any document/parcel detail endpoint must check a paid, active server-side entitlement before returning restricted information. Never accept a parcel ID or a browser-supplied entitlement flag as authority.

Tokens currently have no user/session binding because customer authentication and checkout are not yet connected. They are short-lived and should not be treated as secret authorisation. Add rate limiting, session binding, expiry cleanup, and one-time redemption in the checkout transaction before production use.

No payment provider is selected and no live checkout, payment, or document retrieval is enabled.
