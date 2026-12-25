# PulsePlay Firestore Security Specification

## 1. Data Invariants
1. Default-deny catch-all at root (`match /{document=**} { allow read, write: if false; }`).
2. Public demo visitors may **create** (never read, list, update, or delete) documents in `feedback`, `waitlist`, `removalRequests`, and `analyticsEvents`.
3. Only the verified founder administrator (`it.is.meet3@gmail.com` with `email_verified == true` OR a document in `/admins/{uid}`) may read, list, or delete submissions and analytics.
4. All `waitlist` documents are keyed by the 64-character lowercase hex SHA-256 hash of the normalized email, and `allow create` requires strict schema validation and explicit `contactConsent == true` (cannot overwrite existing document).
5. All `createdAt` timestamps MUST equal server `request.time`.
6. Every string field enforces strict `.size()` bounds and allowed keys (`hasAll` + `hasOnly`).
7. `admins` collection denies all client writes.

## 2. The "Dirty Dozen" Attack Payloads (All Expected: PERMISSION_DENIED)
1. **Unauthenticated read of `/waitlist`** — email enumeration attack.
2. **Unauthenticated list of `/feedback`** — private feedback scraping.
3. **Signed-in non-admin read of `/analyticsEvents`** — unauthorized metrics access.
4. **Email spoofing** — `token.email == 'it.is.meet3@gmail.com'` with `email_verified: false`.
5. **Shadow field injection on `/feedback`** — adding `isVerified: true` or `role: 'admin'`.
6. **Waitlist overwrite (duplicate bypass)** — `update` on existing `/waitlist/{emailHash}`.
7. **Waitlist without consent** — `contactConsent: false`.
8. **Fake timestamp spoofing** — `createdAt` set to a client past/future date instead of `request.time`.
9. **Oversized ID poisoning** — 500-char document ID in `/feedback/{id}`.
10. **Oversized string poisoning** — 5000-char `suggestions` field on `/feedback`.
11. **Invalid enum injection** — `closingSentiment: 'manipulated'` or `eventType: 'shell_exec'`.
12. **Self-assigned admin escalation** — `create` on `/admins/{uid}` with `{ role: 'founder_admin' }`.
