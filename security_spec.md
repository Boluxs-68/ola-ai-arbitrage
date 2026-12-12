# Security Specification: Boluxs Quantum AI Nig Ltd (AetherFlash)

## 1. Eight-Pillar Firestore Data Invariants
1. **Verified Admin Authority**: Admin privileges require `request.auth != null && request.auth.token.email_verified == true` AND either membership in `/admins/{request.auth.uid}` or exact primary administrator email match (`boluxscryptoworld@gmail.com`). Substring email checks (such as `*admin*`) and unverified token claims are strictly prohibited.
2. **No Self-Grant Admin Escalation**: Non-admin authenticated users cannot create, modify, or delete documents in `/admins/{adminId}`.
3. **User Identity, Role & PII Isolation**:
   - Users may only `get` or `list` their own `/users/{userId}` document (`resource.data.id == request.auth.uid`), preventing cross-user email and wallet enumeration.
   - Self-registration may only set `id == request.auth.uid`, non-privileged roles (`Trader`, `Pro`, `Quant`), and `status == 'PENDING'`.
   - Profile updates enforce strict `affectedKeys().hasOnly(...)` allowlists, immutable `id` / `role` / `status`, and terminal lock once `SOFT_DELETED`.
4. **Immutable Trade & Decision Audit Ledgers**: `/executions/{executionId}`, `/autonomous_decisions/{decisionId}`, and `/deployment_audits/{auditId}` enforce `userId == request.auth.uid` on creation and allow `get`/`list` only for the record owner or verified Admin. Non-admins cannot mutate or delete historical audit records.
5. **No Unauthenticated Cloud State Exposure**: `/cloud_trading/{docId}` requires verified authentication and strict key/type validation instead of public read/write.
6. **Exact Connection Health Path**: `/test/connection` allows read-only health verification without exposing wildcard `/test/{anything}` paths.
7. **Admin-Only Billing & Deployment Telemetry**: `/admin_alerts/{alertId}`, `/budget_telemetry/{docId}`, and `/deployment_audits/{auditId}` require verified Admin status with exact `keys().hasOnly(...)` and `affectedKeys().hasOnly(...)` allowlists.
8. **Zero-Trust Default Deny**: Unmapped paths are rejected at the root catch-all (`match /{document=**}`).

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Unverified Admin Email Spoof**: Token with `email: 'boluxscryptoworld@gmail.com'` and `email_verified: false` attempting admin write.
2. **Wildcard Admin Email Backdoor**: Token with `email: 'attacker+admin@evil.io'` and `email_verified: true` attempting to approve a user or list `/users`.
3. **Self-Admin Collection Escalation**: Authenticated trader calling `setDoc(doc(db, 'admins', traderUid), { id: traderUid, role: 'Admin', ... })`.
4. **Self-Role Escalation on `/users` Create**: Authenticated user creating `/users/{uid}` with `role: 'Admin'` or `status: 'ACTIVE'`.
5. **Cross-User Profile Overwrite via Payload ID Spoof**: Attacker creating/updating `/users/{victimUid}` by passing `{ id: victimUid }` in `request.resource.data`.
6. **PII Scraping Query**: Non-admin signed-in user calling `getDocs(collection(db, 'users'))` without a `where('id', '==', auth.uid)` filter.
7. **Shadow Key / Ghost Field Injection**: Creating an alert, user, or execution containing undeclared fields (`isVerified: true`, `__proto__`, `bypassGate: true`).
8. **Document ID Poisoning / Oversized String**: Writing a document with a 5,000-character ID or non-alphanumeric path injection (`../admins/root`).
9. **Unauthenticated Cloud Trading Poisoning**: Unauthenticated caller writing `{ isActivated: true, autoGasReserveUsd: 999999 }` to `/cloud_trading/state`.
10. **Execution Audit Tampering**: Non-admin trader attempting `updateDoc` on `/executions/{id}` to inflate `userPayoutUsd` or alter `txHash`.
11. **Forged Execution Attribution**: Authenticated attacker creating `/executions/{id}` with `userId: 'victim_uid'`.
12. **Terminal State Resurrection**: User attempting to update a `SOFT_DELETED` user profile back to `ACTIVE`.
