# Security Specification: Blubeck Neural AI

## 1. Data Invariants
1. Every document in `/users/{userId}` must belong to `request.auth.uid == userId` on create, with `role == 'user'`, `captchaVerified == true`, and `termsAccepted == true`. Self-promotion to `admin` is strictly blocked.
2. PII in `/users/{userId}` (`email`, `lastIp`, `deviceSummary`) is readable only by the document owner or a verified admin (`isAdmin()`). Blanket `isSignedIn()` reads and unscoped `list` queries are forbidden.
3. Every `/conversations/{conversationId}` document must have `ownerId == request.auth.uid` and server-verified timestamps (`createdAt == request.time`, `updatedAt == request.time`).
4. Every message under `/conversations/{conversationId}/messages/{messageId}` must verify via `get()` that the parent conversation exists and belongs to `request.auth.uid`.
5. Every `/diagnosticLogs/{logId}` entry must belong to `request.auth.uid` on create and read; `ownerId` and `createdAt` are immutable.
6. Only verified admins (`exists(/databases/$(database)/documents/admins/$(request.auth.uid))` or verified bootstrap email `princesabloxy123@gmail.com` with `email_verified == true`) can list all `/users` or manage `/admins`.

## 2. Adversarial Test Matrix ("Dirty Dozen" Payloads)
1. **Self-Assigned Admin Role**: `POST /users/{uid}` with `{ role: "admin" }` -> `PERMISSION_DENIED`.
2. **Shadow Field Injection**: `POST /users/{uid}` with extra field `{ isVIP: true }` -> `PERMISSION_DENIED`.
3. **Unverified Email Spoofing**: Request with `token.email == "princesabloxy123@gmail.com"` and `email_verified == false` -> `PERMISSION_DENIED`.
4. **Cross-User PII Read**: Authenticated User A attempts `get(/users/userB)` -> `PERMISSION_DENIED`.
5. **Unscoped User List**: Non-admin User A attempts `list(/users)` -> `PERMISSION_DENIED`.
6. **Client Timestamp Forgery**: `POST /conversations/{id}` with `createdAt` in the past instead of `request.time` -> `PERMISSION_DENIED`.
7. **Orphan Message Write**: User A creates message under User B's `/conversations/{convB}/messages/{msg1}` -> `PERMISSION_DENIED`.
8. **Immutable Owner Mutation**: User A updates `/conversations/{convA}` attempting to change `ownerId` to User B -> `PERMISSION_DENIED`.
9. **Path ID Poisoning**: Document ID > 128 chars or containing invalid characters (`$`, `/`, `.`) -> `PERMISSION_DENIED`.
10. **Oversized String Exhaustion**: Message `content` > 16000 chars -> `PERMISSION_DENIED`.
11. **Missing Consent Flag**: User registration with `termsAccepted: false` or `captchaVerified: false` -> `PERMISSION_DENIED`.
12. **Admin Escalation by Regular User**: Regular user attempts `create(/admins/{uid})` -> `PERMISSION_DENIED`.
