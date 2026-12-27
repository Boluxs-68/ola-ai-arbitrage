import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { auth, fetchUserFromFirestore, registerAdminIdentity, saveUserToFirestore, signInWithGoogle } from '../services/firebase';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { PlatformUser, UserRole } from '../types';
import { TigerLogo } from './TigerLogo';
import {
  CheckCircle2,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  User,
  UserCheck,
  UserPlus,
  Wallet,
  X,
  Zap,
} from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultRole?: 'User' | 'Admin';
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, defaultRole = 'User' }) => {
  const {
    currentUser,
    setCurrentUser,
    setActiveRole,
    setAdminWallet,
    setUserWallet,
    userWallet,
    adminWallet,
    addToast,
    users,
    setUsers,
    setActivePage,
    setExecutionMode,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'quick' | 'email'>('quick');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [roleSelect, setRoleSelect] = useState<UserRole>(defaultRole === 'Admin' ? 'Trader' : 'Trader');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      setErrorMsg('');
      setRoleSelect('Trader');
      if (defaultRole === 'Admin') {
        setEmail('boluxscryptoworld@gmail.com');
      }
    }
  }, [isOpen, defaultRole]);

  if (!isOpen) return null;

  const isVerifiedPrimaryAdminEmail = (addr?: string | null, verified?: boolean): boolean =>
    Boolean(verified) && (addr || '').toLowerCase() === 'boluxscryptoworld@gmail.com';

  // Verified Admin Sign-In (Enforces Real Firebase Authentication — Zero Fake Elevation)
  const handleQuickAdminLogin = async () => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const fbUser = isVerifiedPrimaryAdminEmail(auth.currentUser?.email, auth.currentUser?.emailVerified)
        ? auth.currentUser!
        : await signInWithGoogle();

      if (!isVerifiedPrimaryAdminEmail(fbUser.email, fbUser.emailVerified)) {
        setErrorMsg(
          `Access Denied: Verified Firebase account (${fbUser.email || 'unknown'}) is not authorized as Primary Admin (boluxscryptoworld@gmail.com).`
        );
        return;
      }

      const existingProfile = await fetchUserFromFirestore(fbUser.uid).catch(() => null);
      const adminUser: PlatformUser = existingProfile || {
        id: fbUser.uid,
        username: fbUser.displayName || 'BoluxsAdmin_Master',
        email: fbUser.email || 'boluxscryptoworld@gmail.com',
        walletAddress: adminWallet.address || '0x0A92B38F17A63901b6727289c0205De36177fDe5',
        role: 'Admin',
        status: 'ACTIVE',
        kycStatus: 'VERIFIED',
        registeredAt: Date.now(),
        lastActiveAt: Date.now(),
        totalVolumeUsd: 0,
        totalNetProfitUsd: 0,
        totalProfitUsd: 0,
        totalAdminFeesGeneratedUsd: 0,
        executionCount: 0,
        successfulTrades: 0,
        revertedTrades: 0,
      };

      setCurrentUser({ ...adminUser, role: 'Admin', status: 'ACTIVE', lastActiveAt: Date.now() });
      setActiveRole('Admin');
      setAdminWallet((prev) => ({
        ...prev,
        isConnected: Boolean(prev.address),
        address: adminUser.walletAddress || prev.address,
        role: 'Admin',
      }));

      await registerAdminIdentity(fbUser.uid, adminUser.email).catch(() => {});
      await saveUserToFirestore({ ...adminUser, role: 'Admin', status: 'ACTIVE' }).catch(() => {});

      addToast({
        type: 'success',
        title: 'Verified Firebase Admin Signed In',
        message: `Authenticated ${adminUser.email} with live Firestore RBAC governance access.`,
      });
      setActivePage('admin_dashboard');
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Admin sign-in cancelled or failed. Authenticate with verified Admin Google credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  // Guest Paper Exploration Session (Clearly Isolated in Paper Simulation Mode)
  const handleQuickTraderLogin = async (selectedRole: UserRole = 'Trader') => {
    setIsLoading(true);
    try {
      const randomSuffix =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID().slice(0, 8)
          : Date.now().toString(36);
      const safeRole: UserRole = selectedRole === 'Quant' ? 'Quant' : 'Trader';
      const traderUser: PlatformUser = {
        id: `guest-paper-${randomSuffix}`,
        username: safeRole === 'Quant' ? 'GuestQuant_Paper' : 'GuestTrader_Paper',
        email: safeRole === 'Quant' ? 'guest-quant@paper.local' : 'guest-trader@paper.local',
        walletAddress: userWallet.address || '',
        role: safeRole,
        status: 'ACTIVE',
        kycStatus: 'NOT_REQUIRED',
        registeredAt: Date.now(),
        lastActiveAt: Date.now(),
        totalVolumeUsd: 0,
        totalNetProfitUsd: 0,
        totalProfitUsd: 0,
        totalAdminFeesGeneratedUsd: 0,
        executionCount: 0,
        successfulTrades: 0,
        revertedTrades: 0,
      };

      setCurrentUser(traderUser);
      setActiveRole('User');
      setExecutionMode('PAPER_SIMULATION');

      addToast({
        type: 'info',
        title: `Guest ${safeRole} Paper Session Started`,
        message: 'Running in isolated Paper Simulation mode. Sign in with Google/Email and connect an external Web3 wallet for live execution.',
      });
      setActivePage('terminal');
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to start guest session.');
    } finally {
      setIsLoading(false);
    }
  };

  // Google Sign-In with Firebase Auth
  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const fbUser = await signInWithGoogle();
      const isAdminEmail = isVerifiedPrimaryAdminEmail(fbUser.email, fbUser.emailVerified);
      const existingRemote = await fetchUserFromFirestore(fbUser.uid).catch(() => null);
      const assignedRole: UserRole = isAdminEmail ? 'Admin' : existingRemote?.role === 'Quant' || existingRemote?.role === 'Pro' ? existingRemote.role : 'Trader';

      const profile: PlatformUser = existingRemote
        ? {
            ...existingRemote,
            id: fbUser.uid,
            email: fbUser.email || existingRemote.email,
            role: assignedRole,
            status: isAdminEmail ? 'ACTIVE' : existingRemote.status,
            lastActiveAt: Date.now(),
          }
        : {
            id: fbUser.uid,
            username: fbUser.displayName || fbUser.email?.split('@')[0] || 'Web3Trader',
            email: fbUser.email || 'user@boluxs.io',
            walletAddress: assignedRole === 'Admin' ? adminWallet.address : userWallet.address,
            role: assignedRole,
            status: isAdminEmail ? 'ACTIVE' : 'PENDING',
            kycStatus: isAdminEmail ? 'VERIFIED' : 'NOT_REQUIRED',
            registeredAt: Date.now(),
            lastActiveAt: Date.now(),
            totalVolumeUsd: 0,
            totalNetProfitUsd: 0,
            totalProfitUsd: 0,
            totalAdminFeesGeneratedUsd: 0,
            executionCount: 0,
            successfulTrades: 0,
            revertedTrades: 0,
          };

      setCurrentUser(profile);
      setActiveRole(assignedRole === 'Admin' ? 'Admin' : 'User');
      if (assignedRole === 'Admin') {
        setAdminWallet((prev) => ({
          ...prev,
          isConnected: Boolean(profile.walletAddress || prev.address),
          address: profile.walletAddress || prev.address,
          role: 'Admin',
        }));
        await registerAdminIdentity(profile.id, profile.email).catch(() => {});
      } else {
        setUserWallet((prev) => ({
          ...prev,
          isConnected: Boolean(profile.walletAddress || prev.address),
          address: profile.walletAddress || prev.address,
          role: 'User',
        }));
      }
      await saveUserToFirestore(profile).catch(() => {});

      addToast({
        type: profile.status === 'PENDING' ? 'warning' : 'success',
        title: `Signed in as ${profile.role} with Google`,
        message:
          profile.status === 'PENDING'
            ? `Welcome ${profile.username}! Account registered in Firestore and awaiting Admin approval.`
            : `Welcome ${profile.username}! Synced live profile from Firestore.`,
      });
      setActivePage(assignedRole === 'Admin' ? 'admin_dashboard' : 'terminal');
      onClose();
    } catch (err: any) {
      console.warn('Google sign-in error:', err);
      setErrorMsg(err.message || 'Google Sign-In was cancelled or failed.');
    } finally {
      setIsLoading(false);
    }
  };

  // Email / Password Authentication
  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setErrorMsg('Please enter both email and password.');
      return;
    }

    setIsLoading(true);
    setErrorMsg('');

    try {
      let uid = 'usr-' + Date.now();
      let userEmail = email;
      let emailVerified = false;

      if (isRegisterMode) {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        uid = cred.user.uid;
        userEmail = cred.user.email || email;
        emailVerified = Boolean(cred.user.emailVerified);
      } else {
        const cred = await signInWithEmailAndPassword(auth, email, password);
        uid = cred.user.uid;
        userEmail = cred.user.email || email;
        emailVerified = Boolean(cred.user.emailVerified);
      }

      const isAdminEmail = isVerifiedPrimaryAdminEmail(userEmail, emailVerified);
      const safeRequestedRole: UserRole = roleSelect === 'Admin' ? 'Trader' : roleSelect;
      const assignedRole: UserRole = isAdminEmail ? 'Admin' : safeRequestedRole;
      
      // Check existing user status if logging in
      const existingUser = users.find((u) => u.email.toLowerCase() === userEmail.toLowerCase());
      const initialStatus = isRegisterMode
        ? (isAdminEmail ? 'ACTIVE' : 'PENDING')
        : (existingUser ? existingUser.status : (isAdminEmail ? 'ACTIVE' : 'PENDING'));

      const profile: PlatformUser = {
        id: existingUser ? existingUser.id : uid,
        username: existingUser ? existingUser.username : email.split('@')[0],
        email: userEmail,
        walletAddress: existingUser ? existingUser.walletAddress : (assignedRole === 'Admin' ? adminWallet.address : userWallet.address),
        role: existingUser ? existingUser.role : assignedRole,
        status: initialStatus,
        kycStatus: assignedRole === 'Admin' ? 'VERIFIED' : (existingUser ? existingUser.kycStatus : 'NOT_REQUIRED'),
        registeredAt: existingUser ? existingUser.registeredAt : Date.now(),
        lastActiveAt: Date.now(),
        totalVolumeUsd: existingUser ? existingUser.totalVolumeUsd : 0,
        totalNetProfitUsd: existingUser ? existingUser.totalNetProfitUsd : 0,
        totalProfitUsd: existingUser ? existingUser.totalProfitUsd : 0,
        totalAdminFeesGeneratedUsd: existingUser ? existingUser.totalAdminFeesGeneratedUsd : 0,
        executionCount: existingUser ? existingUser.executionCount : 0,
        successfulTrades: existingUser ? existingUser.successfulTrades : 0,
        revertedTrades: existingUser ? existingUser.revertedTrades : 0,
      };

      setCurrentUser(profile);
      setActiveRole(assignedRole === 'Admin' ? 'Admin' : 'User');

      if (assignedRole === 'Admin') {
        setAdminWallet((prev) => ({
          ...prev,
          isConnected: true,
          address: profile.walletAddress,
          role: 'Admin',
        }));
        await registerAdminIdentity(profile.id, profile.email).catch(() => {});
      } else {
        setUserWallet((prev) => ({
          ...prev,
          isConnected: true,
          address: profile.walletAddress,
          role: 'User',
        }));
      }
      await saveUserToFirestore(profile).catch(() => {});

      if (profile.status === 'PENDING') {
        addToast({
          type: 'warning',
          title: isRegisterMode ? 'Registration Submitted — Awaiting Approval' : 'Account Pending Admin Approval',
          message: isRegisterMode
            ? `Welcome ${profile.username}! Your registration has been submitted and requires administrator approval before dashboard and flash trading access is unlocked.`
            : `Your account is pending administrator review. Live dashboard and trading access will unlock once approved by boluxscryptoworld@gmail.com.`,
        });
        setActivePage('dashboard');
      } else {
        addToast({
          type: 'success',
          title: `Signed in as ${profile.role}`,
          message: `Authenticated as ${profile.email}.`,
        });
        setActivePage(assignedRole === 'Admin' ? 'admin_dashboard' : 'terminal');
      }
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Authentication failed. Please verify credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      id="auth-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs font-sans"
      onClick={onClose}
    >
      <div
        id="auth-modal-content"
        className="relative w-full max-w-md bg-[#ffffff] border border-[#cde0f3] rounded-[6px] shadow-2xl overflow-hidden text-[#0c2340] flex flex-col font-mono"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#e1edf9] bg-[#f8fbfe]">
          <div className="flex items-center gap-3">
            <TigerLogo size="sm" />
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <h2 className="text-sm font-bold text-[#0c2340] uppercase tracking-wider">
                  Boluxs Quantum AI Nig Ltd
                </h2>
                <span className="text-[9px] bg-[#059669]/15 text-[#047857] border border-[#059669]/30 px-1.5 py-0.2 rounded font-bold uppercase">
                  LIVE MAINNET PLATFORM
                </span>
              </div>
              <p className="text-[11px] text-[#627d98]">
                Firebase Zero-Trust Identity • +2347031252994
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1 rounded-[3px] text-[#627d98] hover:text-[#0c2340] hover:bg-[#edf4fc] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="flex border-b border-[#e1edf9] text-xs font-semibold bg-[#f4f8fd]">
          <button
            onClick={() => setActiveTab('quick')}
            className={`flex-1 py-2.5 text-center transition-colors cursor-pointer ${
              activeTab === 'quick'
                ? 'bg-[#ffffff] text-[#0284c7] border-b-2 border-[#0284c7] font-bold'
                : 'text-[#486581] hover:text-[#0c2340]'
            }`}
          >
            🔐 Google SSO &amp; Paper Guest
          </button>
          <button
            onClick={() => setActiveTab('email')}
            className={`flex-1 py-2.5 text-center transition-colors cursor-pointer ${
              activeTab === 'email'
                ? 'bg-[#ffffff] text-[#0284c7] border-b-2 border-[#0284c7] font-bold'
                : 'text-[#486581] hover:text-[#0c2340]'
            }`}
          >
            ✉️ Email & Password
          </button>
        </div>

        {errorMsg && (
          <div className="mx-5 mt-3 p-2 bg-[#dc2626]/10 border border-[#dc2626]/30 text-[#dc2626] rounded text-[11px]">
            {errorMsg}
          </div>
        )}

        {/* TAB 1: Firebase SSO & Verified Admin / Paper Guest */}
        {activeTab === 'quick' && (
          <div className="p-5 space-y-3 text-xs">
            <p className="text-[11px] text-[#486581] leading-relaxed">
              Sign in with Google for persistent Firestore history and live permissions, or launch an isolated Paper Simulation guest session:
            </p>

            {/* Primary Google Sign-In Button */}
            <button
              id="google-login-btn"
              onClick={handleGoogleSignIn}
              disabled={isLoading}
              className="w-full p-3 bg-white hover:bg-[#f0f9ff] border-2 border-[#0284c7] rounded-[4px] text-left transition-all cursor-pointer flex items-center justify-center gap-2.5 shadow-xs font-sans text-xs font-bold text-[#0c2340]"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.65v3.03h3.88c2.27-2.09 3.66-5.17 3.66-9.12z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.03c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.26v3.13C3.26 21.36 7.35 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.29c-.25-.72-.38-1.49-.38-2.29s.13-1.57.38-2.29V6.58H1.26C.46 8.17 0 9.98 0 12s.46 3.83 1.26 5.42l4.02-3.13z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.35 0 3.26 2.64 1.26 6.58l4.02 3.13c.95-2.83 3.6-4.96 6.72-4.96z"
                />
              </svg>
              <span>Continue with Google (Live Account)</span>
            </button>

            {/* Verified Admin Google Auth Button */}
            <button
              id="quick-login-admin-btn"
              onClick={handleQuickAdminLogin}
              disabled={isLoading}
              className="w-full p-3.5 bg-[#fef3c7] hover:bg-[#fde68a] border border-[#f59e0b] rounded-[4px] text-left transition-all cursor-pointer flex items-center justify-between group shadow-xs"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-[4px] bg-[#d97706] text-white flex items-center justify-center shadow-xs">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-bold text-[#b45309] text-xs flex items-center gap-1.5">
                    <span>Verified Admin Sign-In</span>
                    <span className="text-[9px] bg-[#d97706] text-white px-1.5 py-0.2 rounded font-bold">
                      FIREBASE SSO
                    </span>
                  </div>
                  <div className="text-[10px] text-[#78350f] mt-0.5">
                    Requires verified boluxscryptoworld@gmail.com account
                  </div>
                </div>
              </div>
              <span className="text-xs font-bold text-[#b45309] group-hover:translate-x-1 transition-transform">
                →
              </span>
            </button>

            {/* Guest Trader Paper Simulation Button */}
            <button
              id="quick-login-trader-btn"
              onClick={() => handleQuickTraderLogin('Trader')}
              disabled={isLoading}
              className="w-full p-3 bg-[#ecfdf5] hover:bg-[#d1fae5] border border-[#10b981] rounded-[4px] text-left transition-all cursor-pointer flex items-center justify-between group shadow-xs"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-[4px] bg-[#059669] text-white flex items-center justify-center shadow-xs">
                  <User className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-bold text-[#047857] text-xs flex items-center gap-1.5">
                    <span>Guest Trader (Paper Mode)</span>
                    <span className="text-[9px] bg-[#059669] text-white px-1.5 py-0.2 rounded font-bold">
                      SIMULATION
                    </span>
                  </div>
                  <div className="text-[10px] text-[#065f46] mt-0.5">
                    Explore live DEX quotes &amp; run paper strategy simulations
                  </div>
                </div>
              </div>
              <span className="text-xs font-bold text-[#047857] group-hover:translate-x-1 transition-transform">
                →
              </span>
            </button>

            {/* Quick Quant Fund Button */}
            <button
              id="quick-login-quant-btn"
              onClick={() => handleQuickTraderLogin('Quant')}
              disabled={isLoading}
              className="w-full p-3 bg-[#f0f9ff] hover:bg-[#e0f2fe] border border-[#0284c7] rounded-[4px] text-left transition-all cursor-pointer flex items-center justify-between group"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-[4px] bg-[#0284c7] text-white flex items-center justify-center shadow-xs">
                  <Zap className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-bold text-[#0284c7] text-xs">
                    Sign In as Quant Fund Desk
                  </div>
                  <div className="text-[10px] text-[#0369a1] mt-0.5">
                    Institutional flash liquidity & sub-block MEV bundles
                  </div>
                </div>
              </div>
              <span className="text-xs font-bold text-[#0284c7] group-hover:translate-x-1 transition-transform">
                →
              </span>
            </button>
          </div>
        )}

        {/* TAB 2: Email & Password */}
        {activeTab === 'email' && (
          <form onSubmit={handleEmailAuth} className="p-5 space-y-3.5 text-xs">
            <div>
              <label className="block text-[#486581] text-[11px] font-semibold mb-1">
                Account Email
              </label>
              <input
                type="email"
                placeholder="name@firm.com or admin@boluxs.io"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-[#f4f8fd] border border-[#cde0f3] rounded-[3px] px-3 py-1.5 text-[#0c2340] text-xs focus:outline-none focus:border-[#0284c7]"
              />
            </div>

            <div>
              <label className="block text-[#486581] text-[11px] font-semibold mb-1">
                Password
              </label>
              <input
                type="password"
                placeholder="••••••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-[#f4f8fd] border border-[#cde0f3] rounded-[3px] px-3 py-1.5 text-[#0c2340] text-xs focus:outline-none focus:border-[#0284c7]"
              />
            </div>

            {isRegisterMode && (
              <div>
                <label className="block text-[#486581] text-[11px] font-semibold mb-1">
                  Desired Role
                </label>
                <select
                  value={roleSelect}
                  onChange={(e) => setRoleSelect(e.target.value as UserRole)}
                  className="w-full bg-[#f4f8fd] border border-[#cde0f3] rounded-[3px] p-1.5 text-xs text-[#0c2340] focus:outline-none"
                >
                  <option value="Trader">Trader (75% Profit Share)</option>
                  <option value="Pro">Pro Trader</option>
                  <option value="Quant">Quant Fund</option>
                </select>

                <div className="bg-[#fffbeb] border border-[#fde68a] rounded-[3px] p-2 text-[11px] text-[#92400e] leading-snug">
                  🛡️ <strong>Admin Approval Gate:</strong> New non-admin registrations are created in <strong>PENDING</strong> status and require approval by platform admin (<strong>boluxscryptoworld@gmail.com</strong>) before dashboard and trading access is enabled.
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-2 bg-[#0284c7] hover:bg-[#0369a1] text-white rounded-[3px] font-bold text-xs uppercase cursor-pointer disabled:opacity-50 transition-colors"
            >
              {isLoading ? 'Authenticating...' : isRegisterMode ? 'Create Account' : 'Sign In'}
            </button>

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => setIsRegisterMode(!isRegisterMode)}
                className="text-[11px] text-[#0284c7] hover:underline cursor-pointer"
              >
                {isRegisterMode
                  ? 'Already have an account? Sign in'
                  : "Don't have an account? Register new profile"}
              </button>
            </div>
          </form>
        )}

        {/* Modal Footer */}
        <div className="px-5 py-3 border-t border-[#e1edf9] bg-[#f8fbfe] flex items-center justify-between text-[10px] text-[#627d98]">
          <span className="flex items-center gap-1 text-[#047857]">
            <CheckCircle2 className="w-3 h-3" />
            Zero-Trust Firebase Backend
          </span>
          <span>Argon-Respect Cloud Engine</span>
        </div>
      </div>
    </div>
  );
};
