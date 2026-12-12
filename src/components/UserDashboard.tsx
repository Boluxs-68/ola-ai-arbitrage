import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { SUPPORTED_NETWORKS } from '../data/exchanges';
import { formatUsd } from '../utils/arbitrageMath';
import { PlatformUser } from '../types';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flame,
  Lock,
  Mail,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  UserPlus,
  Wallet,
  Zap,
} from 'lucide-react';
import { AiStrategyProfitChart } from './AiStrategyProfitChart';
import { NetworkLatencyWidget } from './NetworkLatencyWidget';
import { ExecutionHistoryDataGrid } from './ExecutionHistoryDataGrid';

interface PendingApprovalGateProps {
  user: PlatformUser;
  onCheckApproval: () => Promise<PlatformUser | null>;
  onApproveTest: () => void;
  onOpenAdminLogin: () => void;
  onExploreTerminal: () => void;
  canInstantApprove?: boolean;
}

const PendingApprovalGate: React.FC<PendingApprovalGateProps> = ({
  user,
  onCheckApproval,
  onApproveTest,
  onOpenAdminLogin,
  onExploreTerminal,
  canInstantApprove = false,
}) => {
  const [isChecking, setIsChecking] = useState(false);
  const [lastCheckMessage, setLastCheckMessage] = useState<string | null>(null);

  const handleCheck = async () => {
    setIsChecking(true);
    setLastCheckMessage(null);
    try {
      const updated = await onCheckApproval();
      if (updated && updated.status === 'ACTIVE') {
        return;
      }
      setLastCheckMessage('Checked just now: Account is still awaiting administrator review (boluxscryptoworld@gmail.com).');
    } catch {
      setLastCheckMessage('Unable to reach server. Please try again in a few moments.');
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <div id="pending-approval-gate-root" className="py-6 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto space-y-6 font-sans text-[#e0e0e0]">
      {/* Top Banner */}
      <div className="bg-[#181822] border border-[#f59e0b]/40 rounded-[6px] p-5 shadow-lg relative overflow-hidden">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-12 h-12 rounded-[6px] bg-[#f59e0b]/15 border border-[#f59e0b]/40 flex items-center justify-center text-[#f59e0b] shrink-0">
              <Clock className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] bg-[#f59e0b]/20 text-[#fbbf24] border border-[#f59e0b]/40 px-2 py-0.5 rounded font-mono font-bold uppercase tracking-wider">
                  Access Gated
                </span>
                <span className="text-xs text-[#808080] font-mono">User ID: {user.id}</span>
              </div>
              <h2 className="text-lg font-bold text-white mt-1">
                Registration Submitted — Awaiting Admin Approval
              </h2>
              <p className="text-xs text-[#a0a0a0] mt-0.5 max-w-xl">
                Welcome <strong className="text-white">{user.username}</strong>! Your account has been registered with status <strong className="text-[#fbbf24]">PENDING</strong>. An administrator must approve your account before you can access the User Dashboard, live P&amp;L telemetry, and flash-loan execution.
              </p>
            </div>
          </div>

          <button
            onClick={handleCheck}
            disabled={isChecking}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#0284c7] hover:bg-[#0369a1] text-white rounded-[4px] text-xs font-mono font-bold transition-all shadow-sm cursor-pointer disabled:opacity-60 shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin' : ''}`} />
            <span>{isChecking ? 'Checking...' : 'Check Approval Status'}</span>
          </button>
        </div>

        {lastCheckMessage && (
          <div className="mt-4 p-2.5 bg-[#0f0f14] border border-[#2a2a38] rounded-[4px] text-xs font-mono text-[#fbbf24] flex items-center gap-2">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>{lastCheckMessage}</span>
          </div>
        )}
      </div>

      {/* Account Dossier & Verification Stages */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-xs">
        {/* Account Details */}
        <div className="bg-[#101016] border border-[#22222a] rounded-[6px] p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[#22222a] pb-2">
            <span className="font-bold text-white uppercase tracking-wider text-[11px] flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-[#00d1ff]" />
              Account Credentials
            </span>
            <span className="text-[10px] bg-[#fbbf24]/15 text-[#fbbf24] px-1.5 py-0.5 rounded border border-[#fbbf24]/30 font-bold">
              {user.status}
            </span>
          </div>

          <div className="space-y-2 text-[11px]">
            <div className="flex justify-between">
              <span className="text-[#808080]">Username:</span>
              <span className="text-white font-bold">{user.username}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#808080]">Email:</span>
              <span className="text-white">{user.email}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#808080]">Wallet Address:</span>
              <span className="text-[#00d1ff] font-semibold truncate max-w-[200px]" title={user.walletAddress}>
                {user.walletAddress}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#808080]">Requested Role:</span>
              <span className="text-[#00ff88] font-bold">{user.role}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#808080]">Registered On:</span>
              <span className="text-[#a0a0a0]">{new Date(user.registeredAt).toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#808080]">Profit Split:</span>
              <span className="text-[#00ff88] font-bold">75% User / 25% Admin</span>
            </div>
          </div>
        </div>

        {/* Verification Progress Stages */}
        <div className="bg-[#101016] border border-[#22222a] rounded-[6px] p-5 space-y-3">
          <div className="border-b border-[#22222a] pb-2">
            <span className="font-bold text-white uppercase tracking-wider text-[11px] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#00ff88]" />
              Onboarding Lifecycle
            </span>
          </div>

          <div className="space-y-3 text-[11px]">
            <div className="flex items-start gap-2.5">
              <div className="w-5 h-5 rounded-full bg-[#10b981]/20 border border-[#10b981] flex items-center justify-center text-[#10b981] shrink-0 mt-0.5">
                <CheckCircle2 className="w-3 h-3" />
              </div>
              <div>
                <span className="text-white font-bold">Step 1: Registration Form Submitted</span>
                <p className="text-[10px] text-[#808080]">Credentials and non-custodial wallet registered in Firestore database.</p>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <div className="w-5 h-5 rounded-full bg-[#f59e0b]/20 border border-[#f59e0b] flex items-center justify-center text-[#f59e0b] shrink-0 mt-0.5 animate-pulse">
                <Clock className="w-3 h-3" />
              </div>
              <div>
                <span className="text-[#fbbf24] font-bold">Step 2: Administrator Approval (Current)</span>
                <p className="text-[10px] text-[#808080]">
                  Platform admin (<strong className="text-white">boluxscryptoworld@gmail.com</strong>) reviews compliance and promotes status to ACTIVE.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2.5 opacity-60">
              <div className="w-5 h-5 rounded-full bg-[#22222a] border border-[#444450] flex items-center justify-center text-[#808080] shrink-0 mt-0.5">
                <Lock className="w-3 h-3" />
              </div>
              <div>
                <span className="text-[#808080] font-bold">Step 3: User Dashboard &amp; Trading Unlocked</span>
                <p className="text-[10px] text-[#55555c]">Access to live P&amp;L telemetry, autonomous engine, and flash loan execution.</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Admin Testing & Contact Actions */}
      <div className="bg-[#12121a] border border-[#22222a] rounded-[6px] p-5 font-mono text-xs space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-[#22222a] pb-3">
          <div>
            <h4 className="text-white font-bold text-xs uppercase tracking-wider flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-[#00d1ff]" />
              Admin Verification &amp; Review Actions
            </h4>
            <p className="text-[11px] text-[#808080] mt-0.5">
              Need immediate approval? Contact the administrator or sign in as Admin to test the approval workflow.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onOpenAdminLogin}
              className="px-3 py-1.5 bg-[#fef3c7] hover:bg-[#fde68a] text-[#b45309] border border-[#d97706] rounded-[3px] text-xs font-bold cursor-pointer transition-colors shadow-xs"
            >
              Sign In as Admin
            </button>
            {canInstantApprove && (
              <button
                onClick={onApproveTest}
                className="px-3 py-1.5 bg-[#10b981] hover:bg-[#059669] text-white rounded-[3px] text-xs font-bold cursor-pointer transition-colors shadow-xs flex items-center gap-1.5"
                title="Approve this account to ACTIVE"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Approve User Account</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <a
            href={`mailto:boluxscryptoworld@gmail.com?subject=Account%20Approval%20Request%20for%20${encodeURIComponent(user.username)}`}
            className="text-[11px] text-[#00d1ff] hover:underline flex items-center gap-1.5"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Email Administrator (boluxscryptoworld@gmail.com)</span>
          </a>

          <button
            onClick={onExploreTerminal}
            className="text-[11px] text-[#00ff88] hover:underline flex items-center gap-1.5 cursor-pointer font-bold"
          >
            <span>Preview Arbitrage Opportunities in Terminal</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

export const UserDashboard: React.FC = () => {
  const {
    wallet,
    executions,
    setActivePage,
    isBotRunning,
    setIsRegisterModalOpen,
    cumulativeGasSavedUsd,
    currentUser,
    activeRole,
    checkCurrentUserApproval,
    updateUserStatus,
    openAuthModal,
  } = useApp();

  // If the user's registration is pending admin approval, gate dashboard access
  if (currentUser && currentUser.status === 'PENDING') {
    const canInstantApprove = activeRole === 'Admin';
    return (
      <PendingApprovalGate
        user={currentUser}
        onCheckApproval={checkCurrentUserApproval}
        onApproveTest={() => updateUserStatus(currentUser.id, 'ACTIVE')}
        onOpenAdminLogin={() => openAuthModal('Admin')}
        onExploreTerminal={() => setActivePage('terminal')}
        canInstantApprove={canInstantApprove}
      />
    );
  }

  const totalUserProfit = executions.reduce((acc, curr) => acc + curr.userPayoutUsd, 0);
  const totalVolumeTraded = executions.reduce((acc, curr) => acc + curr.loanAmountUsd, 0);
  const totalAdminFees = executions.reduce((acc, curr) => acc + curr.adminFeeUsd, 0);
  const totalGasSaved = executions.reduce((acc, curr) => acc + (curr.gasSavedUsd || 0), 0);
  const successfulCount = executions.filter((e) => e.status === 'SUCCESS').length;
  const revertedCount = executions.filter((e) => e.status === 'REVERTED_SAFE').length;

  return (
    <div id="user-dashboard-root" className="space-y-4 py-4 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto text-[#0c2340] font-sans">
      {/* Dashboard Action Header */}
      <div className="bg-[#ffffff] border border-[#cde0f3] rounded-[6px] p-4 flex flex-wrap items-center justify-between gap-3 font-mono text-xs shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="text-[#0c2340] font-bold text-sm uppercase tracking-wider">Trading Performance & P&L Telemetry</div>
          <span className="text-[10px] text-[#059669] bg-[#059669]/10 px-2 py-0.5 rounded font-bold border border-[#059669]/30">
            75% USER RETENTION
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setActivePage('wallet_gas')}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#10b981]/15 hover:bg-[#10b981]/25 text-[#34d399] border border-[#34d399]/40 rounded-[4px] font-bold cursor-pointer transition-colors shadow-sm"
          >
            <Zap className="w-3.5 h-3.5 text-[#34d399]" />
            <span>Google Cloud Perpetual: Non-Stop</span>
          </button>

          <button
            onClick={() => setActivePage('wallet_gas')}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#edf4fc] hover:bg-[#dceaf9] text-[#0284c7] border border-[#cde0f3] rounded-[4px] font-bold cursor-pointer transition-colors"
          >
            <Flame className="w-3.5 h-3.5 text-[#059669]" />
            <span>Gas Hub: -35% Active</span>
          </button>

          <button
            id="dashboard-register-user-btn"
            onClick={() => setIsRegisterModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#059669] hover:bg-[#047857] text-white rounded-[4px] font-bold cursor-pointer shadow-sm transition-colors"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>+ Register New User</span>
          </button>
        </div>
      </div>

      {/* Top Stat Bento Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 font-mono">
        <div className="bg-[#ffffff] border border-[#cde0f3] rounded-[6px] p-4 space-y-1 shadow-sm">
          <div className="flex items-center justify-between text-[10px] text-[#627d98] uppercase tracking-wider font-bold">
            <span>Net User Payout (75%)</span>
            <TrendingUp className="w-3.5 h-3.5 text-[#059669]" />
          </div>
          <div className="text-2xl font-bold text-[#059669]">
            +{formatUsd(totalUserProfit)}
          </div>
          <div className="text-[10px] text-[#829ab1]">Direct non-custodial payouts</div>
        </div>

        <div className="bg-[#ffffff] border border-[#cde0f3] rounded-[6px] p-4 space-y-1 shadow-sm">
          <div className="flex items-center justify-between text-[10px] text-[#627d98] uppercase tracking-wider font-bold">
            <span>Flash Loan Volume</span>
            <Zap className="w-3.5 h-3.5 text-[#0284c7]" />
          </div>
          <div className="text-2xl font-bold text-[#0c2340]">
            {formatUsd(totalVolumeTraded)}
          </div>
          <div className="text-[10px] text-[#829ab1]">Zero collateral borrowed</div>
        </div>

        <div className="bg-[#ffffff] border border-[#cde0f3] rounded-[6px] p-4 space-y-1 shadow-sm">
          <div className="flex items-center justify-between text-[10px] text-[#627d98] uppercase tracking-wider font-bold">
            <span>Settled / Reverted Safe</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-[#059669]" />
          </div>
          <div className="text-2xl font-bold text-[#0c2340]">
            {successfulCount} <span className="text-xs font-normal text-[#627d98]">/ {revertedCount} safe</span>
          </div>
          <div className="text-[10px] text-[#829ab1]">100% atomic profit safety</div>
        </div>

        <div className="bg-[#ffffff] border border-[#cde0f3] rounded-[6px] p-4 space-y-1 shadow-sm">
          <div className="flex items-center justify-between text-[10px] text-[#627d98] uppercase tracking-wider font-bold">
            <span>Gas Fees Saved</span>
            <Flame className="w-3.5 h-3.5 text-[#059669]" />
          </div>
          <div className="text-2xl font-bold text-[#059669]">
            +{formatUsd(totalGasSaved)}
          </div>
          <div className="text-[10px] text-[#829ab1]">Calldata & bundle optimization</div>
        </div>

        <div className="bg-[#ffffff] border border-[#cde0f3] rounded-[6px] p-4 space-y-1 shadow-sm">
          <div className="flex items-center justify-between text-[10px] text-[#627d98] uppercase tracking-wider font-bold">
            <span>Admin Performance Split</span>
            <Shield className="w-3.5 h-3.5 text-[#d97706]" />
          </div>
          <div className="text-2xl font-bold text-[#0c2340]">
            {formatUsd(totalAdminFees)}
          </div>
          <div className="text-[10px] text-[#829ab1]">25% deducted from net gain</div>
        </div>
      </div>

      {/* AI Strategy Engine 24-Hour Historical Profit Line Chart */}
      <AiStrategyProfitChart />

      {/* Real-Time Engine-to-MEV Relay Network Latency Widget */}
      <NetworkLatencyWidget />

      {/* Multi-Chain Gas Reserves Tracker */}
      <div className="bg-[#ffffff] border border-[#cde0f3] rounded-[6px] p-4 space-y-3 font-mono shadow-sm">
        <div className="flex items-center justify-between border-b border-[#e1edf9] pb-2">
          <div className="flex items-center gap-2">
            <Wallet className="w-3.5 h-3.5 text-[#0284c7]" />
            <h3 className="font-bold text-xs text-[#0c2340] uppercase tracking-wider">Multi-Chain Gas Balances</h3>
          </div>
          <button
            onClick={() => setActivePage('wallet_gas')}
            className="text-[11px] text-[#0284c7] hover:underline font-bold cursor-pointer"
          >
            Manage Gas & Approvals →
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {SUPPORTED_NETWORKS.map((net) => {
            const gas = wallet.gasTokens[net.id] || 0;
            const isLow = gas < 0.05;
            return (
              <div
                key={net.id}
                className={`p-2.5 rounded-[4px] border text-center transition-all ${
                  isLow
                    ? 'bg-[#dc2626]/10 border-[#dc2626]/40 text-[#dc2626]'
                    : 'bg-[#f4f8fd] border-[#cde0f3] text-[#0c2340]'
                }`}
              >
                <div className="text-lg mb-0.5">{net.icon}</div>
                <div className="text-[11px] font-bold">{net.shortName}</div>
                <div className="font-bold text-[11px] mt-0.5 text-[#0c2340]">
                  {gas.toFixed(3)} {net.nativeCurrency.symbol}
                </div>
                {isLow && <div className="text-[9px] text-[#dc2626] mt-0.5 font-bold">LOW GAS</div>}
              </div>
            );
          })}
        </div>
      </div>

      {/* Execution History Data Grid (Requested Feature) */}
      <ExecutionHistoryDataGrid />
    </div>
  );
};

