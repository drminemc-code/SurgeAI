# SurgeAI Firestore Security Specification

## 1. Data Invariants
- All user data lives strictly under `/users/{userId}` and subcollections (`memories`, `threads`, `customStyles`).
- No cross-user reads or blanket `allow list` queries are permitted (`allow list` on `/users` is denied).
- Every write requires an authenticated user with `request.auth.token.email_verified == true` and `request.auth.uid == userId`.
- Document IDs must match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars).
- Server timestamps (`request.time`) are mandated for `createdAt` on create and `updatedAt` on create/update; `createdAt` and `ownerId`/`uid` are immutable on update.
- All strings have explicit `.size()` upper/lower bounds and arrays have bounded `.size()` limits (`<= 40` favorites, `<= 20` plugins, `<= 50` messages).

## 2. Adversarial "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. Unauthenticated read on `/users/{uid}/memories/{id}`.
2. Cross-user read/write: signed-in user A accessing `/users/{userB}/memories/{id}`.
3. Unverified email spoof (`email_verified: false`) writing to `/users/{uid}`.
4. Shadow field injection on create: `{ uid, displayName, isAdmin: true, createdAt, updatedAt }`.
5. Identity spoofing: writing `ownerId: "otherUser"` inside `/users/{uid}/memories/{id}`.
6. Client-forged timestamp: `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
7. Modifying immutable `createdAt` or `ownerId` during an update.
8. Oversized document ID (`1500` chars) to `/users/{uid}/threads/{longId}`.
9. Oversized string value (`> 600` chars) in `memories/{id}.content`.
10. Invalid enum value in `memories/{id}.category` (`"hacked"`).
11. Unbounded array (`> 50` messages or `> 40` favoriteModelIds).
12. Listing `/users` collection to enumerate user profiles/PII.
