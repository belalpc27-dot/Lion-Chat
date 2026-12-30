# Firestore Security Specification (Lion Chat)

## 1. Data Invariants
- Every document under `/users/{userId}` belongs strictly to the authenticated and email-verified Firebase user whose `request.auth.uid == userId` (or verified admin). No collection-wide `list` or cross-user PII `get` reads are allowed.
- Document IDs across all collections must match `^[a-zA-Z0-9_-]+$` and be 1..128 characters.
- Only verified Firebase users (`request.auth != null && request.auth.token.email_verified == true`) can create, update, or delete records.
- Admin-only collections (`/banners`, `/app_config/theme`, `/custom_buttons`, `/custom_emojis`, `/custom_entrances`) allow mutations strictly when `isAdmin()` is true (`request.auth.token.email == 'belalpc27@gmail.com'` with `email_verified == true`, or existing `/admins/{uid}`).
- Public collections (`/banners`, `/custom_buttons`, `/custom_emojis`, `/custom_entrances`, `/rooms`, `/moments`) contain zero PII (no emails, phones, device IDs, or room passcodes) and enforce `resource.data.isPublic == true` in `allow list` rules.
- Every `rooms/{roomId}` document preserves immutable `id`, `ownerId`, `ownerUid`, and `createdAt`; non-admin creators can only edit or delete rooms where `existing().ownerUid == request.auth.uid`.
- Every `moments/{momentId}` document initializes `likes: []` and `comments: []` on creation, preserves immutable `authorId`, `authorUid`, and `createdAt`, and restricts cross-user updates strictly to bounded `likes` (<= 200) or `comments` (<= 60) arrays.
- All timestamps (`createdAt`, `updatedAt`) must equal `request.time`.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated `get` on `/users/uid123` -> `PERMISSION_DENIED`.
2. Unauthenticated `create` on `/rooms/100001` or `/banners/banner_1` -> `PERMISSION_DENIED`.
3. Cross-user `get` on `/users/otherUid` by non-admin `uid123` -> `PERMISSION_DENIED`.
4. Collection `list` scraping on `/users` by any signed-in user -> `PERMISSION_DENIED`.
5. Email spoofing (`email: "belalpc27@gmail.com"`, `email_verified: false`) writing `/banners/banner_1` -> `PERMISSION_DENIED`.
6. Non-admin verified user creating or deleting `/banners/banner_1` or updating `/app_config/theme` -> `PERMISSION_DENIED`.
7. Identity spoofing (`ownerUid: "victimUid"`) when non-admin `uid123` creates `/rooms/100001` -> `PERMISSION_DENIED`.
8. Shadow privilege field injection (`{ ..., isAdmin: true, role: "owner" }`) on `/users/uid123` or `/rooms/100001` -> `PERMISSION_DENIED`.
9. Cross-owner takeover (`update` or `delete` on `/rooms/100001` owned by `victimUid`) -> `PERMISSION_DENIED`.
10. Value poisoning: oversized room `name` (> 80 chars) or oversized `image` (> 300,000 chars) or non-boolean `isPublic` -> `PERMISSION_DENIED`.
11. Moment cross-user text tampering: non-author updating `text` or `authorUid` alongside `likes` on `/moments/mom_1` -> `PERMISSION_DENIED`.
12. Temporal / immutability forgery: forged `createdAt` != `request.time` on `create`, or mutating `createdAt` / `ownerUid` on `update` -> `PERMISSION_DENIED`.
