import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged,
  User as FirebaseUser,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  setLogLevel,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
  query,
  orderBy,
  limit,
  where,
  onSnapshot,
  Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  AdminBudgetAlert,
  DeployedContractRecord,
  GcpBudgetStatus,
  NetworkId,
  PlatformUser,
  TradeExecutionRecord,
  UserSettingsState,
} from '../types';

// Silence internal Firestore WebChannel 10s fallback errors in iframe/proxy environments
try {
  setLogLevel('silent');
} catch {
  // Ignore if setLogLevel is unavailable
}

// Initialize Firebase App singleton
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// Initialize Firebase Auth
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

// Initialize Firestore with specific database ID and automatic long-polling detection for iframe compatibility
function initFirestoreInstance() {
  try {
    return initializeFirestore(
      app,
      {
        experimentalAutoDetectLongPolling: true,
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = initFirestoreInstance();

// Error Handling Requirements from Firebase Skill
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map((provider) => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || [],
    },
    operationType,
    path,
  };
  console.warn('Firestore Operation Notice:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Validate Connection to Firestore on Boot without emitting false-positive console.error in offline/iframe modes
export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch {
    // Client will seamlessly operate with local cache & reconnect automatically via long-polling
    return false;
  }
}
testConnection();

export async function signOutUser(): Promise<void> {
  try {
    await signOut(auth);
  } catch (err) {
    console.warn('Sign out notice:', err);
  }
}

// Google Sign-In via Popup
export async function signInWithGoogle() {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (err) {
    console.warn('Google Sign-In notice:', err);
    throw err;
  }
}

// ==========================================
// FIRESTORE USER MANAGEMENT (WITH ADMIN RBAC)
// ==========================================

const PRIMARY_ADMIN_EMAIL = 'boluxscryptoworld@gmail.com';

function isClientAdminSession(): boolean {
  return Boolean(
    auth.currentUser?.emailVerified &&
      auth.currentUser.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL
  );
}

export async function fetchUsersFromFirestore(): Promise<PlatformUser[]> {
  const path = 'users';
  if (!auth.currentUser) {
    return [];
  }
  try {
    const colRef = collection(db, path);
    const q = isClientAdminSession()
      ? query(colRef, limit(100))
      : query(colRef, where('id', '==', auth.currentUser.uid), limit(1));
    const snapshot = await getDocs(q);
    if (snapshot.empty) return [];
    return snapshot.docs.map((d) => d.data() as PlatformUser);
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.LIST, path);
    }
    console.warn('Failed to fetch users from Firestore:', err);
    return [];
  }
}

export async function fetchUserFromFirestore(userId: string): Promise<PlatformUser | null> {
  const path = `users/${userId}`;
  try {
    const docRef = doc(db, 'users', userId);
    const snap = await getDoc(docRef);
    if (!snap.exists()) return null;
    return snap.data() as PlatformUser;
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      console.warn(`Permission denied reading user ${userId} from Firestore`);
      return null;
    }
    console.warn(`Failed to fetch user ${userId} from Firestore:`, err);
    return null;
  }
}

export async function saveUserToFirestore(user: PlatformUser): Promise<void> {
  const path = `users/${user.id}`;
  if (!auth.currentUser) {
    return;
  }
  try {
    const docRef = doc(db, 'users', user.id);
    await setDoc(docRef, {
      id: user.id.slice(0, 128),
      username: (user.username || 'Trader').slice(0, 64),
      email: (user.email || '').slice(0, 128),
      walletAddress: (user.walletAddress || '').slice(0, 64),
      role: user.role,
      status: user.status,
      kycStatus: user.kycStatus || 'NOT_REQUIRED',
      registeredAt: user.registeredAt || Date.now(),
      lastActiveAt: user.lastActiveAt || Date.now(),
      totalVolumeUsd: Math.max(0, Number(user.totalVolumeUsd || 0)),
      totalNetProfitUsd: Number(user.totalNetProfitUsd || 0),
      totalProfitUsd: Number(user.totalProfitUsd || 0),
      totalAdminFeesGeneratedUsd: Math.max(0, Number(user.totalAdminFeesGeneratedUsd || 0)),
      executionCount: Math.max(0, Number(user.executionCount || 0)),
      successfulTrades: Math.max(0, Number(user.successfulTrades || 0)),
      revertedTrades: Math.max(0, Number(user.revertedTrades || 0)),
      updatedAt: Date.now(),
    }, { merge: true });
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    console.warn('Failed to save user to Firestore:', err);
  }
}

// Admin Power: Approve or Suspend any user
export async function updateUserStatusInFirestore(
  userId: string,
  status: PlatformUser['status'],
  role?: PlatformUser['role'],
  fullUser?: PlatformUser
): Promise<void> {
  const path = `users/${userId}`;
  if (!auth.currentUser) {
    return;
  }
  try {
    const docRef = doc(db, 'users', userId);
    if (fullUser) {
      await setDoc(
        docRef,
        {
          id: fullUser.id.slice(0, 128),
          username: (fullUser.username || 'Trader').slice(0, 64),
          email: (fullUser.email || '').slice(0, 128),
          walletAddress: (fullUser.walletAddress || '').slice(0, 64),
          role: role || fullUser.role,
          status,
          kycStatus: fullUser.kycStatus || 'NOT_REQUIRED',
          registeredAt: fullUser.registeredAt || Date.now(),
          lastActiveAt: fullUser.lastActiveAt || Date.now(),
          totalVolumeUsd: Math.max(0, Number(fullUser.totalVolumeUsd || 0)),
          totalNetProfitUsd: Number(fullUser.totalNetProfitUsd || 0),
          totalProfitUsd: Number(fullUser.totalProfitUsd || 0),
          totalAdminFeesGeneratedUsd: Math.max(0, Number(fullUser.totalAdminFeesGeneratedUsd || 0)),
          executionCount: Math.max(0, Number(fullUser.executionCount || 0)),
          successfulTrades: Math.max(0, Number(fullUser.successfulTrades || 0)),
          revertedTrades: Math.max(0, Number(fullUser.revertedTrades || 0)),
          updatedAt: Date.now(),
        },
        { merge: true }
      );
      return;
    }
    const existingSnap = await getDoc(docRef);
    if (!existingSnap.exists()) {
      return;
    }
    const updatePayload: Record<string, any> = {
      status,
      updatedAt: Date.now(),
    };
    if (role) {
      updatePayload.role = role;
    }
    await updateDoc(docRef, updatePayload);
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
    console.warn(`Failed to update user ${userId} status:`, err);
    throw err;
  }
}

// Admin Power: Delete any user
export async function deleteUserFromFirestore(userId: string): Promise<void> {
  const path = `users/${userId}`;
  if (!auth.currentUser) {
    return;
  }
  try {
    const docRef = doc(db, 'users', userId);
    await deleteDoc(docRef);
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
    console.warn(`Failed to delete user ${userId} from Firestore:`, err);
    throw err;
  }
}

// Seed Admin Document in /admins/{uid} for verification
export async function registerAdminIdentity(adminUid: string, email: string): Promise<void> {
  if (!auth.currentUser) {
    return;
  }
  const effectiveUid = auth.currentUser.uid || adminUid;
  const effectiveEmail = auth.currentUser.email || email || 'boluxscryptoworld@gmail.com';
  const path = `admins/${effectiveUid}`;
  try {
    const adminRef = doc(db, 'admins', effectiveUid);
    await setDoc(
      adminRef,
      {
        id: effectiveUid,
        email: effectiveEmail,
        role: 'Admin',
        grantedAt: Date.now(),
      },
      { merge: true }
    );
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    console.warn('Failed to register admin identity:', err);
  }
}

// ==========================================
// FIRESTORE TRADE EXECUTIONS
// ==========================================

export async function saveExecutionToFirestore(record: TradeExecutionRecord, userId: string = 'usr-current'): Promise<void> {
  const path = `executions/${record.id}`;
  if (!auth.currentUser) {
    return;
  }
  const effectiveUserId = (auth.currentUser.uid || userId).slice(0, 128);
  try {
    const docRef = doc(db, 'executions', record.id);
    const payload: Record<string, any> = {
      id: record.id.slice(0, 128),
      userId: effectiveUserId,
      txHash: (record.txHash || '').slice(0, 128),
      networkId: String(record.networkId).slice(0, 32),
      loanToken: (record.loanToken || 'USDC').slice(0, 32),
      loanAmountUsd: Math.max(0, Number(record.loanAmountUsd || 0)),
      provider: String(record.provider || 'aave_v3').slice(0, 64),
      routeSummary: (record.routeSummary || '').slice(0, 256),
      grossProfitUsd: Number(record.grossProfitUsd || 0),
      loanFeeUsd: Math.max(0, Number(record.loanFeeUsd || 0)),
      dexFeesUsd: Math.max(0, Number(record.dexFeesUsd || 0)),
      gasCostUsd: Math.max(0, Number(record.gasCostUsd || 0)),
      netProfitUsd: Number(record.netProfitUsd || 0),
      userPayoutUsd: Number(record.userPayoutUsd || 0),
      adminFeeUsd: Math.max(0, Number(record.adminFeeUsd || 0)),
      status: record.status,
      blockNumber: Math.max(0, Number(record.blockNumber || 0)),
      executionLatencyMs: Math.max(0, Number(record.executionLatencyMs || 0)),
      relayUsed: (record.relayUsed || 'Flashbots Protect').slice(0, 256),
      gasUsed: Math.max(0, Number(record.gasUsed || 0)),
      effectiveGasPriceGwei: Math.max(0, Number(record.effectiveGasPriceGwei || 0)),
      timestamp: record.timestamp || Date.now(),
    };
    if (record.strategyType) payload.strategyType = String(record.strategyType).slice(0, 64);
    if (record.complexityTier) payload.complexityTier = record.complexityTier;
    if (record.gasSavedUsd !== undefined) payload.gasSavedUsd = Math.max(0, Number(record.gasSavedUsd || 0));
    if (record.profitPercent !== undefined) payload.profitPercent = Number(record.profitPercent || 0);
    if (record.isSimultaneousBatch !== undefined) payload.isSimultaneousBatch = Boolean(record.isSimultaneousBatch);
    if (record.batchGroupId) payload.batchGroupId = String(record.batchGroupId).slice(0, 64);
    if (Array.isArray(record.chainsInBatch)) payload.chainsInBatch = record.chainsInBatch.slice(0, 16);
    if (Array.isArray(record.syndicatedProviders)) payload.syndicatedProviders = record.syndicatedProviders.slice(0, 8);
    if (record.stealthShield) payload.stealthShield = record.stealthShield;
    if (record.executionMode) payload.executionMode = record.executionMode;
    if (record.isSimulated !== undefined) payload.isSimulated = Boolean(record.isSimulated);
    if (record.verifiedOnChain !== undefined) payload.verifiedOnChain = Boolean(record.verifiedOnChain);

    await setDoc(docRef, payload);
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    console.warn('Failed to save execution record to Firestore:', err);
  }
}

export async function fetchExecutionsFromFirestore(maxResults: number = 50): Promise<TradeExecutionRecord[]> {
  const path = 'executions';
  if (!auth.currentUser) {
    return [];
  }
  const safeLimit = Math.max(1, Math.min(100, Math.floor(maxResults || 50)));
  try {
    const colRef = collection(db, path);
    const q = isClientAdminSession()
      ? query(colRef, orderBy('timestamp', 'desc'), limit(safeLimit))
      : query(colRef, where('userId', '==', auth.currentUser.uid), orderBy('timestamp', 'desc'), limit(safeLimit));
    const snapshot = await getDocs(q);
    if (snapshot.empty) return [];
    return snapshot.docs.map((d) => d.data() as TradeExecutionRecord);
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.LIST, path);
    }
    console.warn('Failed to fetch executions from Firestore:', err);
    return [];
  }
}

// ==========================================
// AUTONOMOUS DECISIONS LOGGING
// ==========================================

export interface AutonomousDecisionRecord {
  id: string;
  userId?: string;
  timestamp: number;
  opportunityId: string;
  tokenPair: string;
  action: 'EXECUTE' | 'SKIP_SLIPPAGE' | 'SKIP_GAS_SPIKE' | 'SKIP_MEV_RISK' | 'OPTIMIZE_ROUTE';
  confidenceScore: number;
  projectedProfitUsd: number;
  gasSavingsUsd: number;
  rationale: string;
  executed: boolean;
  txHash?: string;
}

export async function saveAutonomousDecisionToFirestore(decision: AutonomousDecisionRecord): Promise<void> {
  const path = `autonomous_decisions/${decision.id}`;
  if (!auth.currentUser) {
    return;
  }
  try {
    const docRef = doc(db, 'autonomous_decisions', decision.id);
    const payload: Record<string, any> = {
      id: decision.id.slice(0, 128),
      userId: auth.currentUser.uid,
      timestamp: decision.timestamp,
      opportunityId: (decision.opportunityId || '').slice(0, 128),
      tokenPair: (decision.tokenPair || '').slice(0, 128),
      action: decision.action,
      confidenceScore: Math.max(0, Math.min(100, Number(decision.confidenceScore || 0))),
      projectedProfitUsd: Number(decision.projectedProfitUsd || 0),
      gasSavingsUsd: Math.max(0, Number(decision.gasSavingsUsd || 0)),
      rationale: (decision.rationale || 'Autonomous evaluation').slice(0, 512),
      executed: Boolean(decision.executed),
    };
    if (decision.txHash) {
      payload.txHash = decision.txHash.slice(0, 128);
    }
    await setDoc(docRef, payload);
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    console.warn('Failed to save autonomous decision:', err);
  }
}

export async function fetchAutonomousDecisionsFromFirestore(): Promise<AutonomousDecisionRecord[]> {
  const path = 'autonomous_decisions';
  if (!auth.currentUser) {
    return [];
  }
  try {
    const colRef = collection(db, path);
    const q = isClientAdminSession()
      ? query(colRef, orderBy('timestamp', 'desc'), limit(30))
      : query(colRef, where('userId', '==', auth.currentUser.uid), orderBy('timestamp', 'desc'), limit(30));
    const snapshot = await getDocs(q);
    if (snapshot.empty) return [];
    return snapshot.docs.map((d) => d.data() as AutonomousDecisionRecord);
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.LIST, path);
    }
    console.warn('Failed to fetch autonomous decisions from Firestore:', err);
    return [];
  }
}

// ==========================================
// GCP DAILY BUDGET MONITORING & ADMIN ALERTS
// ==========================================

export function subscribeToAdminBudgetAlerts(
  onAlerts: (alerts: AdminBudgetAlert[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'admin_alerts';
  if (!auth.currentUser) {
    return () => {};
  }
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(20));
  return onSnapshot(
    q,
    (snapshot) => {
      const alerts = snapshot.docs.map((d) => d.data() as AdminBudgetAlert);
      onAlerts(alerts);
    },
    (error) => {
      if (onError) onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // Error info already logged for diagnostics
      }
    }
  );
}

export async function saveAdminBudgetAlertToFirestore(alert: AdminBudgetAlert): Promise<void> {
  const path = `admin_alerts/${alert.id}`;
  if (!auth.currentUser) {
    return;
  }
  try {
    await setDoc(doc(db, 'admin_alerts', alert.id), {
      id: alert.id,
      type: alert.type,
      severity: alert.severity,
      title: alert.title.slice(0, 128),
      message: alert.message.slice(0, 512),
      spendUsd: alert.spendUsd,
      dailyLimitUsd: alert.dailyLimitUsd,
      utilizationPct: alert.utilizationPct,
      thresholdPct: alert.thresholdPct,
      acknowledged: alert.acknowledged,
      projectId: alert.projectId,
      sourceFunction: alert.sourceFunction,
      dateKey: alert.dateKey,
      createdAt: alert.createdAt,
    });
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    console.warn('Failed to save admin budget alert to Firestore:', err);
  }
}

export async function acknowledgeBudgetAlertInFirestore(alertId: string, acknowledgedBy: string): Promise<void> {
  const path = `admin_alerts/${alertId}`;
  if (!auth.currentUser) {
    return;
  }
  try {
    await updateDoc(doc(db, 'admin_alerts', alertId), {
      acknowledged: true,
      acknowledgedAt: Date.now(),
      acknowledgedBy: acknowledgedBy.slice(0, 128),
    });
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
    console.warn('Failed to acknowledge budget alert in Firestore:', err);
  }
}

export async function saveBudgetTelemetryToFirestore(status: GcpBudgetStatus, updatedBy: string): Promise<void> {
  const path = 'budget_telemetry/daily';
  if (!auth.currentUser) {
    return;
  }
  try {
    await setDoc(doc(db, 'budget_telemetry', 'daily'), {
      id: 'daily',
      projectId: status.projectId,
      dateKey: status.dateKey,
      dailyLimitUsd: status.dailyLimitUsd,
      dailySpendUsd: status.dailySpendUsd,
      utilizationPct: status.utilizationPct,
      thresholdPct: status.thresholdPct,
      exceeded80Pct: status.exceeded80Pct,
      cloudFunctionName: status.cloudFunctionName,
      scheduleExpression: status.scheduleExpression,
      pubsubTopic: status.pubsubTopic,
      breakdown: status.breakdown,
      updatedBy: updatedBy.slice(0, 128),
      updatedAt: Date.now(),
    });
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    console.warn('Failed to save budget telemetry to Firestore:', err);
  }
}

export async function fetchUnacknowledgedBudgetAlerts(): Promise<AdminBudgetAlert[]> {
  const path = 'admin_alerts';
  if (!auth.currentUser) {
    return [];
  }
  try {
    const q = query(collection(db, path), where('acknowledged', '==', false), limit(20));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => d.data() as AdminBudgetAlert);
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.LIST, path);
    }
    return [];
  }
}

// ==========================================
// DEPLOYMENT AUDITS IMMUTABLE LEDGER
// ==========================================

export interface DeploymentAuditRecord {
  id: string;
  contractVersion: string;
  networkId: string;
  auditorUid: string;
  auditorEmail?: string;
  rulesVerified: boolean;
  passedChecks: number;
  totalChecks: number;
  proofHash: string;
  createdAt: number;
}

export async function saveDeploymentAuditToFirestore(
  audit: Omit<DeploymentAuditRecord, 'auditorUid' | 'auditorEmail'>
): Promise<boolean> {
  const path = `deployment_audits/${audit.id}`;
  if (!auth.currentUser || !isClientAdminSession()) {
    return false;
  }
  try {
    const docRef = doc(db, 'deployment_audits', audit.id.slice(0, 128));
    await setDoc(docRef, {
      id: audit.id.slice(0, 128),
      contractVersion: audit.contractVersion.slice(0, 64),
      networkId: audit.networkId.slice(0, 32),
      auditorUid: auth.currentUser.uid,
      auditorEmail: (auth.currentUser.email || '').slice(0, 128),
      rulesVerified: Boolean(audit.rulesVerified),
      passedChecks: Math.max(0, Math.floor(Number(audit.passedChecks || 0))),
      totalChecks: Math.max(1, Math.floor(Number(audit.totalChecks || 1))),
      proofHash: audit.proofHash.slice(0, 128),
      createdAt: audit.createdAt || Date.now(),
    });
    return true;
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
    console.warn('Failed to save deployment audit:', err);
    return false;
  }
}

export async function fetchDeploymentAuditsFromFirestore(): Promise<DeploymentAuditRecord[]> {
  const path = 'deployment_audits';
  if (!auth.currentUser || !isClientAdminSession()) {
    return [];
  }
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(20));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => d.data() as DeploymentAuditRecord);
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.LIST, path);
    }
    return [];
  }
}

// ==========================================
// USER SETTINGS & DEPLOYED CONTRACT BINDINGS
// ==========================================

export async function saveUserSettingsToFirestore(settings: UserSettingsState): Promise<void> {
  if (!auth.currentUser) {
    return;
  }
  const uid = auth.currentUser.uid.slice(0, 128);
  const path = `user_settings/${uid}`;
  try {
    const docRef = doc(db, 'user_settings', uid);
    const payload: Record<string, any> = {
      id: uid,
      userId: uid,
      theme: settings.theme || 'dark',
      minTradeSizeUsd: Math.max(25000, Number(settings.minTradeSizeUsd || 25000)),
      maxLoanSizeUsd: Math.max(25000, Number(settings.maxLoanSizeUsd || 5000000)),
      maxSlippagePercent: Math.max(0, Math.min(10, Number(settings.maxSlippagePercent ?? 0.2))),
      minNetProfitUsd: Math.max(0, Number(settings.minNetProfitUsd ?? 20)),
      maxGasPriceGwei: Math.max(0, Number(settings.maxGasPriceGwei ?? 60)),
      autoExecute: Boolean(settings.autoExecute),
      enabledNetworks: settings.enabledNetworks || {},
      preferredProviders: settings.preferredProviders || {},
      privateRelayOnly: true,
      soundAlerts: Boolean(settings.soundAlerts),
      telegramAlerts: Boolean(settings.telegramAlerts),
      emergencyStop: Boolean(settings.emergencyStop),
      gasOptimization: settings.gasOptimization || {},
      stealthProtection: settings.stealthProtection || {},
      updatedAt: Date.now(),
    };
    if (typeof settings.telegramChatId === 'string') {
      payload.telegramChatId = settings.telegramChatId.trim().slice(0, 64);
    }
    await setDoc(docRef, payload, { merge: true });
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    console.warn('Failed to save user settings to Firestore:', err);
  }
}

export async function fetchUserSettingsFromFirestore(): Promise<Partial<UserSettingsState> | null> {
  if (!auth.currentUser) {
    return null;
  }
  const uid = auth.currentUser.uid.slice(0, 128);
  const path = `user_settings/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'user_settings', uid));
    if (!snap.exists()) return null;
    return snap.data() as Partial<UserSettingsState>;
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      console.warn('Permission denied reading user_settings from Firestore');
      return null;
    }
    console.warn(`Failed to fetch ${path}:`, err);
    return null;
  }
}

export async function saveDeployedContractToFirestore(record: DeployedContractRecord): Promise<void> {
  if (!auth.currentUser) {
    return;
  }
  const uid = auth.currentUser.uid.slice(0, 128);
  const safeNet = String(record.networkId).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
  const bindingId = `${uid}_${safeNet}`.slice(0, 128);
  const path = `deployed_contracts/${bindingId}`;
  try {
    const payload: Record<string, any> = {
      id: bindingId,
      userId: uid,
      networkId: safeNet,
      address: String(record.address).slice(0, 128),
      verifiedOnChain: Boolean(record.verifiedOnChain),
      bytecodeBytes: Math.max(0, Number(record.bytecodeBytes || 0)),
      blockNumber: Math.max(0, Number(record.blockNumber || 0)),
      verifiedAt: record.verifiedAt || Date.now(),
    };
    if (record.codeHash) payload.codeHash = String(record.codeHash).slice(0, 128);
    if (record.explorerUrl) payload.explorerUrl = String(record.explorerUrl).slice(0, 256);
    await setDoc(doc(db, 'deployed_contracts', bindingId), payload, { merge: true });
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
    console.warn('Failed to save deployed contract binding to Firestore:', err);
  }
}

export async function fetchDeployedContractsFromFirestore(): Promise<Partial<Record<NetworkId, DeployedContractRecord>>> {
  if (!auth.currentUser) {
    return {};
  }
  const path = 'deployed_contracts';
  try {
    const q = query(collection(db, path), where('userId', '==', auth.currentUser.uid), limit(16));
    const snapshot = await getDocs(q);
    const out: Partial<Record<NetworkId, DeployedContractRecord>> = {};
    snapshot.docs.forEach((d) => {
      const data = d.data() as any;
      if (data?.networkId && data?.address) {
        out[data.networkId as NetworkId] = {
          networkId: data.networkId as NetworkId,
          address: data.address,
          verifiedOnChain: Boolean(data.verifiedOnChain),
          bytecodeBytes: Number(data.bytecodeBytes || 0),
          blockNumber: Number(data.blockNumber || 0),
          codeHash: data.codeHash || null,
          verifiedAt: Number(data.verifiedAt || Date.now()),
          explorerUrl: data.explorerUrl,
        };
      }
    });
    return out;
  } catch (err: any) {
    if (err?.code === 'permission-denied') {
      handleFirestoreError(err, OperationType.LIST, path);
    }
    console.warn('Failed to fetch deployed contracts from Firestore:', err);
    return {};
  }
}

