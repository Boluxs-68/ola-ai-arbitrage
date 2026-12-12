import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { GasOptimizationMode, PlatformUser, UserRole } from '../types';
import { TigerLogo } from './TigerLogo';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Cpu,
  Flame,
  KeyRound,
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

export const NewUserRegistrationModal: React.FC = () => {
  const {
    isRegisterModalOpen,
    setIsRegisterModalOpen,
    registerUser,
    userWallet,
    selectedNetwork,
    setActivePage,
  } = useApp();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [walletAddress, setWalletAddress] = useState('');
  const [role, setRole] = useState<UserRole>('Trader');
  const [gasMode, setGasMode] = useState<GasOptimizationMode>('eco');
  const [autoSwitch, setAutoSwitch] = useState(true);
  const [fundTestGas, setFundTestGas] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [registeredUser, setRegisteredUser] = useState<PlatformUser | null>(null);

  if (!isRegisterModalOpen) return null;

  const handleClose = () => {
    setIsRegisterModalOpen(false);
    setRegisteredUser(null);
    setUsername('');
    setEmail('');
    setWalletAddress('');
    setRole('Trader');
    setErrors({});
  };

  const handleUseConnectedWallet = () => {
    const addr = userWallet.address || '0x71C83a489E58A403612d765384F4982B49479321';
    setWalletAddress(addr);
    setErrors((prev) => ({ ...prev, walletAddress: '' }));
  };

  const handleGenerateRandomAddress = () => {
    const chars = '0123456789abcdef';
    let addr = '0x';
    for (let i = 0; i < 40; i++) {
      addr += chars[Math.floor(Math.random() * chars.length)];
    }
    setWalletAddress(addr);
    setErrors((prev) => ({ ...prev, walletAddress: '' }));
  };

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!username.trim()) {
      newErrors.username = 'Username is required';
    } else if (username.length < 3) {
      newErrors.username = 'Username must be at least 3 characters';
    }

    if (!email.trim()) {
      newErrors.email = 'Email address is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      newErrors.email = 'Please enter a valid email address';
    }

    if (!walletAddress.trim()) {
      newErrors.walletAddress = 'EVM wallet address is required';
    } else if (!/^0x[a-fA-F0-9]{40}$/.test(walletAddress)) {
      newErrors.walletAddress = 'Address must be a valid 42-character 0x hex EVM address';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    setTimeout(() => {
      const isVerifiedPrimaryAdmin = email.trim().toLowerCase() === 'boluxscryptoworld@gmail.com';
      const initialStatus: PlatformUser['status'] = isVerifiedPrimaryAdmin ? 'ACTIVE' : 'PENDING';

      const userRecord = registerUser({
        username,
        email,
        walletAddress,
        role,
        status: initialStatus,
        kycStatus: role === 'Quant' ? 'VERIFIED' : 'NOT_REQUIRED',
        initialGasDeposit: fundTestGas ? 2.5 : 0,
        autoSwitchAccount: autoSwitch,
        gasOptimizationMode: gasMode,
      });

      setIsSubmitting(false);
      setRegisteredUser(userRecord);
    }, 400);
  };

  return (
    <div
      id="new-user-registration-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs font-sans"
      onClick={handleClose}
    >
      <div
        id="new-user-registration-modal"
        className="relative w-full max-w-xl bg-[#ffffff] border border-[#cde0f3] rounded-[6px] shadow-2xl overflow-hidden text-[#0c2340] max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#e1edf9] bg-[#f8fbfe]">
          <div className="flex items-center gap-3">
            <TigerLogo size="sm" />
            <div>
              <h2 className="text-sm font-bold font-mono text-[#0c2340] uppercase tracking-wider flex flex-wrap items-center gap-2">
                <span>Boluxs Quantum AI Nig Ltd — Registration</span>
                <span className="text-[10px] bg-[#fef3c7] text-[#b45309] border border-[#fde68a] px-1.5 py-0.2 rounded font-mono font-bold">
                  VIRTUAL BUT REAL
                </span>
              </h2>
              <p className="text-[11px] text-[#627d98] font-mono mt-0.5">
                Onboard trader or quant desk with 75% profit payout &amp; support (+2347031252994).
              </p>
            </div>
          </div>

          <button
            id="close-registration-modal-btn"
            onClick={handleClose}
            className="p-1 rounded-[3px] text-[#627d98] hover:text-[#0c2340] hover:bg-[#edf4fc] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {registeredUser ? (
          <div className="p-6 font-mono space-y-5 overflow-y-auto">
            <div className="bg-[#fffbeb] border border-[#fde68a] rounded-[6px] p-5 text-[#92400e] space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-[#fef3c7] border border-[#f59e0b]/40 flex items-center justify-center text-[#d97706]">
                  <Clock className="w-4 h-4 animate-pulse" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#b45309] uppercase tracking-wider flex items-center gap-2">
                    <span>Registration Submitted</span>
                    <span className="text-[10px] bg-[#fbbf24]/30 text-[#92400e] border border-[#f59e0b]/40 px-2 py-0.5 rounded font-bold">
                      AWAITING ADMIN APPROVAL
                    </span>
                  </h3>
                  <p className="text-xs text-[#78350f] mt-0.5">
                    Your account has been registered with status <strong className="text-[#b45309]">{registeredUser.status}</strong>.
                  </p>
                </div>
              </div>

              <div className="bg-white/90 border border-[#fde68a] rounded-[4px] p-3 text-xs space-y-1.5 text-[#451a03]">
                <div className="flex items-center justify-between">
                  <span className="text-[#92400e]">Username:</span>
                  <span className="font-bold text-[#0c2340]">{registeredUser.username}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#92400e]">Email:</span>
                  <span className="font-bold text-[#0c2340]">{registeredUser.email}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#92400e]">Wallet Address:</span>
                  <span className="font-bold text-[#0284c7] text-[11px]">{registeredUser.walletAddress}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#92400e]">Role Requested:</span>
                  <span className="font-bold text-[#0c2340]">{registeredUser.role}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#92400e]">Account Status:</span>
                  <span className={`font-bold px-2 py-0.5 rounded border text-[10px] ${
                    registeredUser.status === 'ACTIVE'
                      ? 'bg-[#ecfdf5] text-[#059669] border-[#a7f3d0]'
                      : 'bg-[#fef3c7] text-[#b45309] border-[#fde68a]'
                  }`}>
                    {registeredUser.status}
                  </span>
                </div>
              </div>

              <div className="text-xs text-[#78350f] leading-relaxed">
                <span className="font-bold">Next Steps:</span> Platform administrator (<strong className="text-[#92400e]">boluxscryptoworld@gmail.com</strong>) must verify and approve your registration before full access to the User Dashboard and live flash trading is unlocked.
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-end gap-2 pt-2 border-t border-[#e1edf9]">
              <button
                type="button"
                onClick={handleClose}
                className="w-full sm:w-auto px-4 py-2 bg-[#edf4fc] hover:bg-[#e0effd] text-[#486581] border border-[#cde0f3] rounded-[4px] text-xs font-semibold cursor-pointer"
              >
                Close Window
              </button>
              <button
                type="button"
                id="modal-view-dashboard-btn"
                onClick={() => {
                  setActivePage('dashboard');
                  handleClose();
                }}
                className="w-full sm:w-auto btn-execute flex items-center justify-center gap-1.5 px-5 py-2 text-xs font-bold cursor-pointer"
              >
                <span>Go to User Dashboard (Check Status)</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          /* Scrollable Form Body */
          <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-4 font-mono text-xs">
          {/* Identity Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[#486581] text-[11px] font-semibold mb-1">
                Trader Username / Handle <span className="text-[#dc2626]">*</span>
              </label>
              <div className="relative">
                <input
                  id="reg-input-username"
                  type="text"
                  placeholder="e.g. ApexTrader_01"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className={`w-full bg-[#f4f8fd] border ${
                    errors.username ? 'border-[#dc2626]' : 'border-[#cde0f3]'
                  } rounded-[3px] px-3 py-1.5 text-[#0c2340] text-xs focus:outline-none focus:border-[#0284c7]`}
                />
              </div>
              {errors.username && <p className="text-[10px] text-[#dc2626] mt-0.5">{errors.username}</p>}
            </div>

            <div>
              <label className="block text-[#486581] text-[11px] font-semibold mb-1">
                Desk Email Address <span className="text-[#dc2626]">*</span>
              </label>
              <input
                id="reg-input-email"
                type="email"
                placeholder="e.g. desk@arbitrage-fund.xyz"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={`w-full bg-[#f4f8fd] border ${
                  errors.email ? 'border-[#dc2626]' : 'border-[#cde0f3]'
                } rounded-[3px] px-3 py-1.5 text-[#0c2340] text-xs focus:outline-none focus:border-[#0284c7]`}
              />
              {errors.email && <p className="text-[10px] text-[#dc2626] mt-0.5">{errors.email}</p>}
            </div>
          </div>

          {/* Wallet Address Input with Helpers */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[#486581] text-[11px] font-semibold">
                Payout & Gas EVM Wallet Address (0x...) <span className="text-[#dc2626]">*</span>
              </label>
              <div className="flex items-center gap-1.5 text-[10px]">
                <button
                  type="button"
                  onClick={handleUseConnectedWallet}
                  className="text-[#0284c7] hover:underline cursor-pointer flex items-center gap-0.5"
                >
                  <Wallet className="w-2.5 h-2.5" />
                  <span>Use Active Wallet</span>
                </button>
                <span className="text-[#cde0f3]">|</span>
                <button
                  type="button"
                  onClick={handleGenerateRandomAddress}
                  className="text-[#047857] hover:underline cursor-pointer flex items-center gap-0.5"
                >
                  <Sparkles className="w-2.5 h-2.5" />
                  <span>Generate Test EOA</span>
                </button>
              </div>
            </div>

            <input
              id="reg-input-wallet"
              type="text"
              placeholder="0x71C8360f388742feE72d24B276326E1742614982"
              value={walletAddress}
              onChange={(e) => setWalletAddress(e.target.value)}
              className={`w-full bg-[#f4f8fd] border ${
                errors.walletAddress ? 'border-[#dc2626]' : 'border-[#cde0f3]'
              } rounded-[3px] px-3 py-1.5 text-[#0c2340] font-mono text-[11px] focus:outline-none focus:border-[#0284c7]`}
            />
            {errors.walletAddress && (
              <p className="text-[10px] text-[#dc2626] mt-0.5">{errors.walletAddress}</p>
            )}
            <p className="text-[10px] text-[#627d98] mt-1">
              Smart contract automatically routes 75% net profits directly to this non-custodial address upon atomic bundle settlement.
            </p>
          </div>

          {/* Role / Tier Selection */}
          <div>
            <label className="block text-[#486581] text-[11px] font-semibold mb-1.5">
              Account Role & Privilege Tier
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(
                [
                  {
                    id: 'Trader',
                    label: 'Trader',
                    desc: 'Standard 75% Split',
                    cap: '$1M Max Loan',
                    icon: <User className="w-3.5 h-3.5" />,
                  },
                  {
                    id: 'Pro',
                    label: 'Pro Trader',
                    desc: 'MEV Relays + Bot',
                    cap: '$2.5M Max Loan',
                    icon: <Zap className="w-3.5 h-3.5" />,
                  },
                  {
                    id: 'Quant',
                    label: 'Quant Fund',
                    desc: 'High Frequency Desk',
                    cap: '$10M Max Loan',
                    icon: <Cpu className="w-3.5 h-3.5" />,
                  },
                ] as const
              ).map((tier) => (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => setRole(tier.id)}
                  className={`p-2.5 rounded-[4px] border text-left transition-all cursor-pointer ${
                    role === tier.id
                      ? 'bg-[#0284c7]/10 border-[#0284c7] text-[#0284c7] shadow-sm'
                      : 'bg-[#f4f8fd] border-[#cde0f3] text-[#486581] hover:border-[#9ec5eb]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold text-xs">
                    {tier.icon}
                    <span>{tier.label}</span>
                  </div>
                  <div className="text-[10px] text-[#627d98] mt-1 font-normal">{tier.desc}</div>
                  <div className="text-[9px] font-bold text-[#0c2340] mt-0.5">{tier.cap}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Preferred Gas Optimization Strategy */}
          <div>
            <label className="block text-[#486581] text-[11px] font-semibold mb-1.5 flex items-center justify-between">
              <span>Default Gas Fees Optimization Profile</span>
              <span className="text-[10px] text-[#047857] font-normal">Active across all EVM Chains</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(
                [
                  {
                    id: 'eco',
                    name: '⚡ Eco-Saver (-35% Gas)',
                    desc: 'Batch calldata compression, low priority tip, off-peak routing',
                  },
                  {
                    id: 'standard',
                    name: '⚖️ Standard Dynamic',
                    desc: 'Dynamic EIP-1559 baseFee + median tip, balanced latency',
                  },
                  {
                    id: 'turbo',
                    name: '🚀 Turbo MEV Shield',
                    desc: 'Flashbots builder bundle, sub-block inclusion, zero-revert waste',
                  },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setGasMode(m.id)}
                  className={`p-2.5 rounded-[4px] border text-left transition-all cursor-pointer ${
                    gasMode === m.id
                      ? 'bg-[#059669]/10 border-[#059669] text-[#047857] shadow-sm'
                      : 'bg-[#f4f8fd] border-[#cde0f3] text-[#486581] hover:border-[#9ec5eb]'
                  }`}
                >
                  <div className="font-bold text-[11px]">{m.name}</div>
                  <div className="text-[9px] text-[#627d98] mt-1 leading-snug">{m.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Registration Options / Checkboxes */}
          <div className="bg-[#f4f8fd] border border-[#cde0f3] rounded-[4px] p-3 space-y-2 text-[11px]">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={fundTestGas}
                onChange={(e) => setFundTestGas(e.target.checked)}
                className="w-3.5 h-3.5 text-[#0284c7] rounded border-gray-300 cursor-pointer"
              />
              <span className="text-[#0c2340] font-semibold">
                Pre-fund with 2.50 {selectedNetwork.nativeCurrency.symbol} test gas for sandbox simulation
              </span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={autoSwitch}
                onChange={(e) => setAutoSwitch(e.target.checked)}
                className="w-3.5 h-3.5 text-[#0284c7] rounded border-gray-300 cursor-pointer"
              />
              <span className="text-[#0c2340]">
                Automatically switch active app wallet context to this user upon creation
              </span>
            </label>
          </div>

          {/* Admin Approval Gate Notice */}
          <div className="bg-[#fffbeb] border border-[#fde68a] rounded-[4px] p-3 text-xs text-[#92400e] flex items-start gap-2.5">
            <Clock className="w-4 h-4 text-[#d97706] shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Admin Approval Gate Notice:</span> All newly registered accounts are created in <strong className="text-[#b45309]">PENDING</strong> status. The platform administrator (<strong className="text-[#92400e]">boluxscryptoworld@gmail.com</strong>) must review and approve your account in the Admin Registry before access to the User Dashboard and flash trading is unlocked.
            </div>
          </div>

          {/* Modal Actions */}
          <div className="pt-2 flex items-center justify-between border-t border-[#e1edf9]">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 bg-[#edf4fc] hover:bg-[#e0effd] text-[#486581] border border-[#cde0f3] rounded-[3px] text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>

            <button
              id="submit-registration-btn"
              type="submit"
              disabled={isSubmitting}
              className="btn-execute flex items-center gap-1.5 px-6 py-2 text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'Registering...' : 'Complete User Registration'}</span>
            </button>
          </div>
        </form>
        )}
      </div>
    </div>
  );
};
