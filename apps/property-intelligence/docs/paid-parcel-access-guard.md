# Paid parcel access guard

`authorizeParcelAccessByPurchase` is the server-side access check for future parcel and document endpoints.

It requires:
- A valid, unexpired, non-revoked session belonging to an active account with verified email or phone.
- A purchase order ID that belongs to that same account.
- An ACTIVE entitlement that has not expired.
- The linked purchase order to be PAID and not refunded.

The helper returns the internal parcel ID only to server code. A route must not serialize that ID, source-record identifiers, party links, or document references merely because the guard succeeded. It must return only the fields the user is entitled to view and continue to apply source permissions, document-specific restrictions and privacy controls.

A browser redirect, quote, gateway order, payment screenshot, teaser token or client-supplied entitlement flag is not access authority. A verified payment webhook must first create the entitlement through the transactional payment service.

No public parcel/document access route is connected yet. The guard is a reusable foundation and has a focused test for authentication and entitlement denial.
