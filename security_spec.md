# ZYROAI Firestore Security Specification

## 1. Data Invariants
1. **Default Deny**: All paths not explicitly matched deny read and write (`allow read, write: if false;`).
2. **Verified Identity Only**: Only authenticated Firebase users with `request.auth.token.email_verified == true` may read or write their own `/users/{userId}` document.
3. **Owner-Only PII Isolation**: `email` and profile data inside `/users/{userId}` can never be read or listed by any other user (`allow list: if false;`, `allow get: if isOwner(userId)`).
4. **No Client-Side Privilege Escalation**: Pro status, admin access, and payment fulfillment are strictly server-side; `/users/{userId}` forbids extra/ghost fields (`isPro`, `isAdmin`, `role`, `proExpiresAt`) via `hasOnly()`.
5. **Immutable Identity & Server Timestamps**: `uid`, `email`, and `createdAt` cannot change after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
6. **Strict ID & Size Boundaries**: `userId` matches `^[a-zA-Z0-9_\-]+$` and `<= 128` chars; all string fields enforce exact length bounds matching `firebase-blueprint.json`.

## 2. "Dirty Dozen" Adversarial Payloads (all MUST return PERMISSION_DENIED)
1. **Unauthenticated read**: `GET /users/uid_1` with `auth = null`.
2. **Cross-user read (PII leak)**: `GET /users/uid_2` with `auth.uid = "uid_1"`, `email_verified = true`.
3. **Collection scraping**: `LIST /users` with `auth.uid = "uid_1"`, `email_verified = true`.
4. **Unverified email spoof**: `CREATE /users/uid_1` with `email_verified = false`.
5. **UID mismatch**: `CREATE /users/uid_1` with `{ uid: "uid_2", ... }` as `uid_1`.
6. **Ghost privilege field on create**: `CREATE /users/uid_1` with `{ ..., isPro: true }`.
7. **Ghost privilege field on update**: `UPDATE /users/uid_1` with `{ isAdmin: true }`.
8. **Email spoofing**: `CREATE /users/uid_1` with `email: "other@gmail.com"` != `request.auth.token.email`.
9. **Client-forged timestamp**: `CREATE /users/uid_1` with `createdAt: "2020-01-01T00:00:00Z"`.
10. **Immutable field mutation**: `UPDATE /users/uid_1` changing `email` or `createdAt`.
11. **Invalid enum value**: `UPDATE /users/uid_1` with `{ khmerFont: "comic-sans" }`.
12. **Resource exhaustion / invalid ID**: `CREATE /users/bad$id!` or `displayName` of 500 characters.
