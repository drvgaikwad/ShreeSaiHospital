# Verified customer session guard

`authenticateCustomerSession` is the server-side guard intended for future checkout and document endpoints.

- Accepts a raw high-entropy session token only from a server-read HttpOnly cookie.
- Hashes the token with SHA-256 and looks up the stored hash.
- Rejects missing, revoked, expired sessions and disabled accounts.
- Requires a verified email or verified E.164 phone on the account.
- Updates session last-seen time and returns only account/session IDs.
- Does not accept an account ID from browser JSON and does not itself create sessions, issue OTPs, set cookies, or implement CSRF protection.

Production login still needs a secure session-creation flow, OTP/email verification provider, cookie settings (HttpOnly, Secure, SameSite), CSRF/origin controls, rate limiting, and abuse monitoring. No customer login or OTP provider is currently connected.
