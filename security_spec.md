# KuraStream Firestore Security Spec

## Access Control Summary
1. `test/connection`: Public single-doc `get` allowed for startup server connectivity check; all writes denied.
2. `counters/members`: Authenticated users who do not yet have `/users/{uid}` may atomically create `lastId == 1` or update `lastId == resource.data.lastId + 1` inside the signup transaction. No arbitrary jumps, decrements, or list access.
3. `usernames/{usernameLower}`: Authenticated `get` allowed (no `list`). Authenticated users may `create` once when `uid == request.auth.uid` and username is unused. Immutable (`update`, `delete` denied).
4. `users/{userId}`: Strict owner-only `get`, `create`, `update` (`request.auth.uid == userId`). `list` and `delete` denied. `uid`, `memberNumber`, `memberId`, `provider`, and `createdAt` are immutable once created. `memberId == string(memberNumber)` and `memberNumber >= 1`. No email PII stored here.
5. `users/{userId}/private/account`: Strict owner-only PII document holding `email` so public/profile paths stay free of PII.
6. `users/{userId}/bookmarks/{slug}` & `users/{userId}/history/{episodeSlug}`: Strict owner-only CRUD with field/size validation.
7. `comments/{commentId}`: Public `read` (contains no PII); authenticated `create` where `uid == request.auth.uid` and bounded text length (`1..1000`); owner-only `delete`; `update` denied.
8. `episodes/{episodeSlug}/likes/{userId}`: Public `read` (contains only `likedAt` timestamp, zero PII); owner-only `create` and `delete` (`request.auth.uid == userId`).
9. Default deny on all unmatched paths.
