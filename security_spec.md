# AutoMind Security Specification

## Phase 0: Data & Access Invariants
1. **Default Deny**: All unspecified Firestore paths deny read and write access.
2. **Strict Owner Isolation (`users_private/{userId}`)**:
   - Only the authenticated owner (`request.auth.uid == userId`) can get, create, update, or delete their document.
   - `list` is denied on `users_private` to prevent PII/birth-data enumeration.
   - `uid` is immutable and must equal `request.auth.uid`.
   - Active interface view is strictly restricted to `['os', 'bodygraph', 'notebook']`.
   - House side mode is strictly restricted to `['12-house', '8-house']` (Base 6 is never stored or accepted).
   - Coordinate bounds enforced: `lat` in `[-90, 90]`, `lon` in `[-180, 180]`, `timezoneOffset` in `[-14, 14]`.
3. **Strict Owner Isolation (`notebook_entries/{entryId}`)**:
   - Read (`get`/`list`), update, and delete require `resource.data.ownerId == request.auth.uid`.
   - Create requires `request.resource.data.ownerId == request.auth.uid`.
   - `ownerId` is immutable on update.
   - `linkedGate` bounded `[0, 64]`; string fields size-capped (`title <= 140`, `body <= 12000`, `linkedGasKey <= 160`).
4. **Strict Field Whitelisting**: Both collections enforce `keys().hasOnly(...)` and `keys().hasAll(...)` so unvalidated extra fields (e.g., `role: 'admin'`) are rejected.

## Red Team ("Dirty Dozen") Verification Matrix
- Unauthenticated read/write on `users_private` or `notebook_entries` → DENIED.
- Cross-user `get`, `update`, `delete` on another user's `users_private/{otherUid}` → DENIED.
- Collection `list` on `users_private` → DENIED.
- Privilege escalation field injection (`role: 'admin'`, `isAdmin: true`) → DENIED via `hasOnly`.
- Ownership spoofing (`ownerId: 'victim-uid'` on create or changing `ownerId` on update) → DENIED.
- Invalid enum injection (`activeInterfaceView: 'debug'`, `baseConvention: '6-base'`) → DENIED.
- Out-of-range coordinates (`lat: 999`, `linkedGate: 99`) or oversized payload (`body.size() > 12000`) → DENIED.
- Client-forged timestamp (`updatedAt != request.time`) → DENIED.
