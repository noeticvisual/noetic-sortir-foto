# Security Specification — noetic.visual Firestore

## 1. Data Invariants
1. **Default Deny**: Every unmatched path in `/databases/{database}/documents` denies all reads and writes.
2. **Admin Verification**: Only authenticated users with `email_verified == true` who either match the bootstrapped studio owner email (`koncoarek1212@gmail.com`) or have a document in `/admins/{request.auth.uid}` can create/delete/list `/sessions`, read/write `/sessions/{sessionId}/private/config`, or create/delete photos.
3. **PII & Secret Isolation**: `clientEmail`, `clientPhone`, `folderId`, and `gasUrl` live strictly in `/sessions/{sessionId}/private/config` and are never exposed on `/sessions/{sessionId}`.
4. **Session Enumeration Prevention**: Non-admin users cannot `list` `/sessions`; they may only `get` a single session when they know its exact `sessionId`.
5. **No Shadow Fields**: Both `create` (`hasAll` + `hasOnly`) and `update` (`affectedKeys().hasOnly(...)`) reject any undeclared or ghost keys.
6. **Immutable Ownership & Creation Time**: `ownerId` and `createdAt` cannot be modified after creation.
7. **Server Timestamps Only**: `createdAt` (on create) and `updatedAt` (on create/update) must equal `request.time`.
8. **Terminal Lock Enforcement**: Once a session's `status` is `'locked'`, non-admin clients cannot update the session metadata or any photo inside it.
9. **ID Poisoning & Resource Exhaustion Guards**: Every single-doc path parameter (`sessionId`, `photoId`, `uid`) must match `^[a-zA-Z0-9_-]+$` and be `<= 128` chars. Every string field has explicit `.size()` bounds.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Session Enumeration**: Non-admin executes `list` on `/sessions` -> `PERMISSION_DENIED`.
2. **Unauthenticated Session Creation**: Client attempts `create` on `/sessions/fake-123` -> `PERMISSION_DENIED`.
3. **PII/GAS Theft via Private Config**: Client attempts `get` on `/sessions/demo/private/config` -> `PERMISSION_DENIED`.
4. **Unverified Admin Email Spoof**: User signs in with `email: "koncoarek1212@gmail.com"` and `email_verified: false` -> `PERMISSION_DENIED`.
5. **Self-Assigned Admin Role**: Signed-in user attempts `create` on `/admins/{ownUid}` with `{ role: "admin" }` -> `PERMISSION_DENIED`.
6. **Shadow Field Injection on Session**: Client updates `/sessions/demo` with `{ status: "submitted", updatedAt: serverTimestamp(), isVerified: true }` -> `PERMISSION_DENIED`.
7. **Session Metadata Hijack**: Client updates `/sessions/demo` with `{ title: "Hacked", updatedAt: serverTimestamp() }` -> `PERMISSION_DENIED`.
8. **Locked Session Mutation**: Client updates `/sessions/locked-id/photos/p1` with `{ selected: true, updatedAt: serverTimestamp() }` -> `PERMISSION_DENIED`.
9. **Client Photo Creation / Deletion**: Client attempts `create` or `delete` on `/sessions/demo/photos/p999` -> `PERMISSION_DENIED`.
10. **Value Poisoning on Photo Note**: Client updates `/sessions/demo/photos/p1` with `{ clientNote: "<1001+ char string>", updatedAt: serverTimestamp() }` -> `PERMISSION_DENIED`.
11. **Type Poisoning on Selection**: Client updates `/sessions/demo/photos/p1` with `{ selected: "yes", updatedAt: serverTimestamp() }` -> `PERMISSION_DENIED`.
12. **Client-Spoofed Timestamp & ID Poisoning**: Client updates `/sessions/demo/photos/bad$id/path` or sends `updatedAt: new Date("2020-01-01")` instead of `serverTimestamp()` -> `PERMISSION_DENIED`.
