# Compass AI Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **User Isolation**: Every top-level user resource (`chats`, `codeSnippets`, `generatedImages`, `projects`, `downloads`) is strictly scoped by `ownerId == request.auth.uid`.
2. **PII Isolation**: User profile documents in `/users/{userId}` contain `email` and `displayName` and are readable/writable strictly by `request.auth.uid == userId` with zero collection-wide listing.
3. **Subcollection Master Gate**: Messages under `/chats/{chatId}/messages/{messageId}` and files/history under `/projects/{projectId}/files/{fileId}` or `/projects/{projectId}/history/{historyId}` verify both `ownerId == request.auth.uid` and parent document ownership via `get(...)`.
4. **Immutable Ownership & Timestamps**: `ownerId`, `createdAt`, `chatId`, and `projectId` are immutable after creation. All `createdAt` / `updatedAt` timestamps must match `request.time`.
5. **Verified Identity**: All read and write operations require `request.auth != null && request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read**: `get /projects/proj_1` with `auth == null`.
2. **Cross-user read**: `get /projects/proj_1` where `ownerId == 'userA'` as `userB`.
3. **Spoofed ownerId on create**: `create /chats/chat_1` with `ownerId: 'victim_uid'` as `attacker_uid`.
4. **Ghost field / Shadow write**: `create /projects/proj_1` with extra `isAdmin: true` field.
5. **Unverified email bypass**: `create /users/user_1` where `request.auth.token.email_verified == false`.
6. **Blanket list scraping**: `list /projects` without `where('ownerId', '==', uid)`.
7. **ID poisoning**: `create /projects/invalid..id/..` with non-alphanumeric ID > 128 chars.
8. **Type poisoning on update**: `update /projects/proj_1` setting `fileCount: "not_an_int"`.
9. **Immutable ownerId mutation**: `update /projects/proj_1` changing `ownerId`.
10. **Client-forged timestamp**: `create /codeSnippets/snip_1` with backdated `createdAt` != `request.time`.
11. **Orphaned subcollection write**: `create /projects/nonexistent/files/file_1`.
12. **Cross-user subcollection write**: `create /chats/userA_chat/messages/msg_1` as `userB`.
