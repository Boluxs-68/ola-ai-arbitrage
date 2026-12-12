/**
 * Security Rules Invariant Verification Spec (Phase 0 Dirty Dozen)
 * Documents static assertions verifying DRAFT_firestore.rules / firestore.rules
 * enforces identity, integrity, PII isolation, and privilege escalation guards.
 */
import fs from 'fs';
import path from 'path';
import assert from 'node:assert/strict';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const rulesContent = fs.readFileSync(rulesPath, 'utf8');

// 1. Default deny catch-all at root
assert.match(rulesContent, /match \/\{document=\*\*\}[\s\S]*allow read, write: if false;/);

// 2. Verified email mandatory for admin checks & no wildcard "*admin*" substring match
assert.match(rulesContent, /request\.auth\.token\.email_verified == true/);
assert.equal(rulesContent.includes('.*admin.*'), false, 'Wildcard *admin* email backdoor must not exist');

// 3. No self-grant admin write inside /admins/{adminId}
assert.match(rulesContent, /match \/admins\/\{adminId\}[\s\S]*allow create, update: if isAdmin\(\)/);

// 4. No blanket list reads on /users or /executions
assert.equal(/allow list:\s*if isSignedIn\(\);/.test(rulesContent), false, 'Blanket signed-in list queries forbidden');

// 5. No world-readable or world-writable /cloud_trading
assert.equal(/match \/cloud_trading\/\{docId\}[\s\S]*if true;/.test(rulesContent), false, 'World access on cloud_trading forbidden');

// 6. Strict self-registration constraints (role in non-admin, status PENDING)
assert.match(rulesContent, /data\.role in \['Trader', 'Pro', 'Quant'\]/);
assert.match(rulesContent, /data\.status == 'PENDING'/);

// 7. No incoming().id == userId ownership bypass on /users update
assert.equal(rulesContent.includes('|| incoming().id == userId'), false, 'Payload ID spoof bypass must not exist');

console.log('All Dirty Dozen static Firestore security invariants verified.');
