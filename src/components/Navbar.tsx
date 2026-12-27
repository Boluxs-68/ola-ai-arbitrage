import React, { useState } from 'react';
import { useApp, PageId } from '../context/AppContext';
import { SUPPORTED_NETWORKS } from '../data/exchanges';
import { truncateAddress } from '../utils/arbitrageMath';
import { WalletConnectModal } from './WalletConnectModal';
import { NewUserRegistrationModal } from './NewUserRegistrationModal';
import { AuthModal } from './AuthModal';
import { TigerLogo } from './TigerLogo';
import { MarketTickerBar } from './MarketTickerBar';
import { auth } from '../services/firebase';
import { signOut } from 'firebase/auth';
import {
  Activity,
  AlertTriangle,
  ArrowRightLeft,
  Bot,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  Cloud,
  Cpu,
  Flame,
  Globe,
  KeyRound,
  Layers,
  LayoutDashboard,
  LogIn,
  LogOut,
  Moon,
  Radio,
  RefreshCw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sun,
  User,
  UserPlus,
  Users,
  Wallet,
  Zap,
} from 'lucide-react';

export const Navbar: React.FC = () => {
  const {
    activePage,
    setActivePage,
    selectedNetwork,
    switchNetwork,
    wallet,
    userWallet,
    adminWallet,
    activeRole,
    setActiveRole,
    openWalletModal,
    disconnectWallet,
    userSettings,
    systemHealth,
    isBotRunning,
    setIsBotRunning,
    socketStatus,
    isWalletModalOpen,
    setIsWalletModalOpen,
    setIsRegisterModalOpen,
    currentUser,
    setCurrentUser,
    isAuthModalOpen,
    setIsAuthModalOpen,
    authModalDefaultRole,
    openAuthModal,
    addToast,
    cloudTrading,
    users,
    toggleAutoTrade,
    setIsAutoTradeModalOpen,
    executionMode,
    setExecutionMode,
  } = useApp();

  const [networkDropdownOpen, setNetworkDropdownOpen] = useState(false);
  const [userWalletDropdownOpen, setUserWalletDropdownOpen] = useState(false);
  const [adminWalletDropdownOpen, setAdminWalletDropdownOpen] = useState(false);
  const [userProfileDropdownOpen, setUserProfileDropdownOpen] = useState(false);

  const pendingCount = users.filter((u) => u.status === 'PENDING').length;

  const navItems: { id: PageId; label: string; icon: React.ReactNode; badge?: string }[] = [
    { id: 'landing', label: 'Overview', icon: <Globe className="w-3.5 h-3.5" /> },
    { id: 'terminal', label: 'Terminal', icon: <Zap className="w-3.5 h-3.5" />, badge: 'LIVE' },
    { id: 'autonomous', label: 'Autonomous AI', icon: <BrainCircuit className="w-3.5 h-3.5" />, badge: 'SMART' },
    { id: 'dashboard', label: 'P&L Logs', icon: <LayoutDashboard className="w-3.5 h-3.5" /> },
    { id: 'wallet_gas', label: 'Gas Hub', icon: <Flame className="w-3.5 h-3.5 text-[#059669]" /> },
    { id: 'connectors', label: 'Connectors', icon: <ArrowRightLeft className="w-3.5 h-3.5" /> },
    { id: 'audit_security', label: 'Audits', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
    { id: 'admin_dashboard', label: 'Admin Ops', icon: <Cpu className="w-3.5 h-3.5" /> },
    {
      id: 'admin_users',
      label: 'Users',
      icon: <Users className="w-3.5 h-3.5" />,
      badge: pendingCount > 0 ? `${pendingCount} PENDING` : undefined,
    },
    { id: 'settings', label: 'Settings', icon: <Settings className="w-3.5 h-3.5" /> },
  ];

  return (
    <header id="app-navbar" className="sticky top-0 z-50 bg-[#19263d]/95 backdrop-blur-md border-b border-[#38bdf8]/30 text-[#f0f7ff] shadow-[0_4px_24px_rgba(14,165,233,0.18)]">
      {/* Circuit Breaker Emergency Strip */}
      {(userSettings.emergencyStop || systemHealth.globalCircuitBreaker) && (
        <div id="emergency-banner" className="bg-[#dc2626] text-white px-4 py-1 text-[11px] font-mono font-bold flex items-center justify-center gap-2 uppercase tracking-wider">
          <AlertTriangle className="w-3.5 h-3.5 text-white" />
          <span>
            {systemHealth.globalCircuitBreaker
              ? 'GLOBAL CIRCUIT BREAKER ACTIVE: Execution halted on all EVM chains'
              : 'USER EMERGENCY KILL SWITCH ACTIVE: Automation engine paused'}
          </span>
        </div>
      )}

      {/* Main Top Header Grid */}
      <div className="w-full px-4 sm:px-6 lg:px-8 border-b border-[#38bdf8]/20">
        <div className="flex items-center justify-between h-14">
          {/* Brand Logo & Navigation */}
          <div className="flex items-center gap-4">
            <button
              id="brand-logo-btn"
              onClick={() => setActivePage('landing')}
              className="flex items-center gap-2.5 cursor-pointer group shrink-0"
              title="Boluxs Quantum AI Nig Ltd • Flash Arbitrage Protocol • On-Chain Execution Suite"
            >
              <TigerLogo size="sm" />
              <div className="text-left font-mono">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-xs sm:text-sm tracking-tight text-[#f0f7ff] whitespace-nowrap">
                    BOLUXS QUANTUM AI NIG LTD
                  </span>
                </div>
                <div className="text-[9px] text-[#38bdf8] font-bold tracking-wider uppercase flex items-center gap-1">
                  <span>FLASH ARBITRAGE PROTOCOL</span>
                  <span className="text-[#38bdf8]/60 hidden md:inline">•</span>
                  <span className="text-[#34d399] hidden md:inline">ON-CHAIN EXECUTION SUITE</span>
                </div>
              </div>
            </button>

            {/* Desktop Navigation Links */}
            <nav id="desktop-nav-links" className="hidden lg:flex items-center gap-1 ml-2 border-l border-[#38bdf8]/25 pl-3">
              {navItems.map((item) => {
                const isActive = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    id={`nav-link-${item.id}`}
                    onClick={() => setActivePage(item.id)}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] text-xs font-medium transition-all cursor-pointer ${
                      isActive
                        ? 'bg-[#38bdf8]/20 text-[#38bdf8] border border-[#38bdf8]/50 font-semibold shadow-[0_0_14px_rgba(56,189,248,0.25)]'
                        : 'text-[#b4cae4] hover:text-[#f0f7ff] hover:bg-[#233554]'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                    {item.badge && (
                      <span className="text-[9px] bg-[#10b981]/20 text-[#34d399] border border-[#34d399]/40 px-1 py-0 rounded-[2px] font-mono font-bold">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Right Controls (Bot, Network, DISTINCT USER WALLET & DISTINCT ADMIN WALLET BUTTONS) */}
          <div className="flex items-center gap-2 sm:gap-2.5 text-xs font-mono">
            {/* Cloud Perpetual Trading Status Indicator */}
            {cloudTrading.isActivated && (
              <button
                id="navbar-cloud-daemon-btn"
                onClick={() => setActivePage('wallet_gas')}
                title="Google Cloud Perpetual Trading is running 24/7 across multiple blockchains simultaneously"
                className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] text-[11px] bg-[#10b981]/15 border border-[#10b981]/40 text-[#34d399] font-semibold cursor-pointer shadow-[0_0_10px_rgba(16,185,129,0.2)]"
              >
                <Cloud className="w-3.5 h-3.5 animate-pulse text-[#38bdf8]" />
                <span>CLOUD: {cloudTrading.activeSimultaneousChains?.length || 8} CHAINS ACTIVE</span>
              </button>
            )}

            {/* Execution Mode Toggle (MAINNET LIVE vs PAPER SIM) */}
            <button
              id="navbar-execution-mode-btn"
              onClick={() => {
                const nextMode = executionMode === 'MAINNET_LIVE' ? 'PAPER_SIMULATION' : 'MAINNET_LIVE';
                setExecutionMode(nextMode);
                if (nextMode === 'MAINNET_LIVE') {
                  if (!wallet.isConnected || !wallet.isExternal) {
                    addToast({
                      type: 'warning',
                      title: 'MAINNET LIVE Mode Active — Signer Required',
                      message:
                        'Connect an external Web3 or Phantom wallet and bind a verified on-chain contract before executing live transactions.',
                    });
                  } else {
                    addToast({
                      type: 'info',
                      title: 'Switched to MAINNET LIVE Mode',
                      message: 'Trades will require real external wallet signatures against verified deployed contracts.',
                    });
                  }
                } else {
                  addToast({
                    type: 'info',
                    title: 'Switched to PAPER SIM Mode',
                    message: 'Executions run in zero-risk paper simulation without broadcasting on-chain.',
                  });
                }
              }}
              title={
                executionMode === 'MAINNET_LIVE'
                  ? 'MAINNET LIVE: Dispatches real signed transactions to bound on-chain contracts. Click to switch to Paper Simulation.'
                  : 'PAPER SIM: Safe strategy simulation mode. Click to switch to Mainnet Live execution.'
              }
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] text-[11px] font-mono font-bold border transition-all cursor-pointer shrink-0 ${
                executionMode === 'MAINNET_LIVE'
                  ? 'bg-[#dc2626]/20 border-[#ef4444] text-[#fca5a5] shadow-[0_0_12px_rgba(239,68,68,0.3)]'
                  : 'bg-[#0284c7]/20 border-[#38bdf8]/50 text-[#38bdf8]'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  executionMode === 'MAINNET_LIVE' ? 'bg-[#ef4444] animate-ping' : 'bg-[#38bdf8]'
                }`}
              />
              <span>{executionMode === 'MAINNET_LIVE' ? 'MAINNET LIVE' : 'PAPER SIM'}</span>
            </button>

            {/* Zero-Touch Autonomous Auto Trade Button */}
            <button
              id="navbar-auto-trade-btn"
              onClick={() => toggleAutoTrade()}
              title={
                cloudTrading.autoTradeEnabled
                  ? 'Auto Trade is currently executing non-stop across multiple blockchains simultaneously on Google Cloud. Click to pause.'
                  : 'Start Zero-Touch Auto Trade across 8 blockchains without human interaction.'
              }
              className={`flex items-center gap-1.5 px-3 py-1 rounded-[4px] text-xs font-mono font-bold transition-all cursor-pointer ${
                cloudTrading.autoTradeEnabled
                  ? 'bg-[#059669]/25 border border-[#10b981] text-[#34d399] shadow-[0_0_15px_rgba(16,185,129,0.4)]'
                  : 'bg-gradient-to-r from-[#059669] to-[#10b981] hover:from-[#047857] hover:to-[#059669] text-white border border-[#34d399]/60 shadow-[0_0_14px_rgba(16,185,129,0.35)]'
              }`}
            >
              <Zap className={`w-3.5 h-3.5 ${cloudTrading.autoTradeEnabled ? 'fill-[#34d399] animate-pulse text-[#34d399]' : 'fill-white text-white'}`} />
              <span>{cloudTrading.autoTradeEnabled ? 'AUTO TRADE: ON' : 'AUTO TRADE'}</span>
              <span className={`text-[9px] px-1 py-0.2 rounded font-mono ${cloudTrading.autoTradeEnabled ? 'bg-[#34d399]/20 text-[#34d399]' : 'bg-black/20 text-white'}`}>
                {cloudTrading.autoTradeEnabled ? 'NON-STOP' : 'START'}
              </span>
            </button>

            {/* Network Selector Dropdown */}
            <div className="relative">
              <button
                id="network-selector-dropdown-btn"
                onClick={() => {
                  setNetworkDropdownOpen(!networkDropdownOpen);
                  setUserProfileDropdownOpen(false);
                  setUserWalletDropdownOpen(false);
                  setAdminWalletDropdownOpen(false);
                }}
                className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1 bg-[#f4f8fd] hover:bg-[#e8f2fc] border border-[#cde0f3] rounded-[4px] text-xs font-mono text-[#0c2340] cursor-pointer"
              >
                <span>{selectedNetwork.icon}</span>
                <span className="hidden sm:inline font-semibold">{selectedNetwork.name}</span>
                <span className="sm:hidden font-semibold">{selectedNetwork.shortName}</span>
                <ChevronDown className="w-3 h-3 text-[#627d98]" />
              </button>

              {networkDropdownOpen && (
                <div
                  id="network-dropdown-menu"
                  className="absolute right-0 mt-1.5 w-56 bg-[#ffffff] border border-[#cde0f3] rounded-[4px] shadow-xl py-1 z-50 font-mono"
                >
                  <div className="px-3 py-1 text-[9px] font-bold text-[#627d98] uppercase tracking-wider border-b border-[#e1edf9]">
                    Execution Network
                  </div>
                  {SUPPORTED_NETWORKS.map((net) => (
                    <button
                      key={net.id}
                      id={`network-option-${net.id}`}
                      onClick={() => {
                        switchNetwork(net.id);
                        setNetworkDropdownOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-1.5 text-xs text-left hover:bg-[#edf4fc] cursor-pointer ${
                        selectedNetwork.id === net.id ? 'bg-[#0284c7]/10 text-[#0284c7] font-bold' : 'text-[#0c2340]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span>{net.icon}</span>
                        <span>{net.name}</span>
                      </div>
                      <span className="text-[10px] text-[#627d98]">
                        {net.avgGasGwei} Gwei
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* ================= USER & ADMIN LOGIN BUTTONS ================= */}
            {currentUser ? (
              <div className="flex items-center gap-1.5">
                <div className="relative">
                  <button
                    id="navbar-logged-in-profile-btn"
                    onClick={() => {
                      setUserProfileDropdownOpen(!userProfileDropdownOpen);
                      setNetworkDropdownOpen(false);
                      setUserWalletDropdownOpen(false);
                      setAdminWalletDropdownOpen(false);
                    }}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] text-xs font-mono transition-all cursor-pointer border ${
                      currentUser.status === 'PENDING'
                        ? 'bg-[#fef3c7] border-[#d97706] text-[#b45309]'
                        : currentUser.role === 'Admin'
                        ? 'bg-[#fef3c7] border-[#f59e0b] text-[#b45309]'
                        : 'bg-[#ecfdf5] border-[#10b981] text-[#047857]'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${
                      currentUser.status === 'ACTIVE'
                        ? 'bg-[#059669] animate-pulse'
                        : currentUser.status === 'PENDING'
                        ? 'bg-[#f59e0b] animate-ping'
                        : 'bg-[#dc2626]'
                    }`} />
                    {currentUser.role === 'Admin' ? (
                      <ShieldCheck className="w-3.5 h-3.5 text-[#d97706]" />
                    ) : (
                      <User className="w-3.5 h-3.5 text-[#059669]" />
                    )}
                    <span className="font-bold truncate max-w-[90px] sm:max-w-[120px]">
                      {currentUser.username}
                    </span>
                    <span className={`text-[9px] px-1 py-0.2 rounded font-bold uppercase ${
                      currentUser.status === 'PENDING'
                        ? 'bg-[#d97706] text-white'
                        : 'bg-white/60'
                    }`}>
                      {currentUser.status === 'PENDING' ? 'PENDING' : currentUser.role}
                    </span>
                    <ChevronDown className="w-2.5 h-2.5 text-[#627d98]" />
                  </button>

                  {userProfileDropdownOpen && (
                    <div
                      id="user-profile-dropdown-menu"
                      className="absolute right-0 mt-1.5 w-64 bg-[#ffffff] border border-[#cde0f3] rounded-[4px] shadow-xl p-3 z-50 text-xs font-mono"
                    >
                      <div className="flex items-center justify-between pb-2 border-b border-[#e1edf9]">
                        <div className="font-bold text-[#0c2340] flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#059669]" />
                          <span>Signed In Session</span>
                        </div>
                        <span className={`text-[9px] px-1.5 py-0.2 rounded font-bold ${
                          currentUser.status === 'PENDING'
                            ? 'bg-[#fef3c7] text-[#b45309] border border-[#fde68a]'
                            : 'bg-[#059669]/10 text-[#047857]'
                        }`}>
                          {currentUser.status}
                        </span>
                      </div>

                      <div className="py-2 space-y-1 text-[11px]">
                        <div className="text-[10px] text-[#627d98] uppercase">Email:</div>
                        <div className="text-[#0c2340] font-semibold truncate">{currentUser.email}</div>
                        <div className="text-[10px] text-[#627d98] uppercase pt-1">Role Authority:</div>
                        <div className="text-[#0284c7] font-bold">{currentUser.role} Level</div>
                      </div>

                      <div className="pt-2 border-t border-[#e1edf9] flex flex-col gap-1.5">
                        {currentUser.role === 'Admin' ? (
                          <>
                            <button
                              id="navbar-admin-ops-dropdown-btn"
                              onClick={() => {
                                setActivePage('admin_dashboard');
                                setUserProfileDropdownOpen(false);
                              }}
                              className="w-full py-1 text-center bg-[#edf4fc] hover:bg-[#e0effd] text-[#0c2340] border border-[#cde0f3] rounded-[3px] font-bold text-[11px] cursor-pointer"
                            >
                              Admin Ops & MEV Relays
                            </button>
                            <button
                              id="navbar-admin-manage-users-btn"
                              onClick={() => {
                                setActivePage('admin_users');
                                setUserProfileDropdownOpen(false);
                              }}
                              className="w-full py-1 text-center bg-[#fef3c7] hover:bg-[#fde68a] text-[#b45309] border border-[#f59e0b] rounded-[3px] font-bold text-[11px] cursor-pointer"
                            >
                              Manage Users (Approve / Suspend / Delete)
                            </button>
                          </>
                        ) : (
                          <button
                            onClick={() => {
                              openAuthModal('Admin');
                              setUserProfileDropdownOpen(false);
                            }}
                            className="w-full py-1 text-center bg-[#fef3c7] hover:bg-[#fde68a] text-[#b45309] border border-[#f59e0b] rounded-[3px] font-bold text-[11px] cursor-pointer flex items-center justify-center gap-1"
                          >
                            <ShieldCheck className="w-3 h-3 text-[#d97706]" />
                            <span>Switch to Admin Mode</span>
                          </button>
                        )}

                        <button
                          onClick={() => {
                            openAuthModal('User');
                            setUserProfileDropdownOpen(false);
                          }}
                          className="w-full py-1 text-center bg-[#f4f8fd] hover:bg-[#e8f2fc] text-[#486581] border border-[#cde0f3] rounded-[3px] text-[11px] cursor-pointer"
                        >
                          Switch Account / Role
                        </button>

                        <button
                          id="navbar-signout-btn"
                          onClick={async () => {
                            setCurrentUser(null);
                            setUserProfileDropdownOpen(false);
                            try {
                              await signOut(auth);
                            } catch (e) {
                              // ignore
                            }
                            addToast({
                              type: 'info',
                              title: 'Signed Out',
                              message: 'You have been signed out successfully.',
                            });
                          }}
                          className="w-full py-1 text-center bg-[#dc2626]/10 hover:bg-[#dc2626]/20 text-[#dc2626] border border-[#dc2626]/30 rounded-[3px] font-bold text-[11px] cursor-pointer flex items-center justify-center gap-1"
                        >
                          <LogOut className="w-3 h-3" />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {currentUser.role !== 'Admin' && (
                  <button
                    id="navbar-switch-admin-btn"
                    onClick={() => openAuthModal('Admin')}
                    className="flex items-center gap-1 px-2.5 py-1.5 bg-[#fef3c7] hover:bg-[#fde68a] border border-[#d97706] text-[#b45309] rounded-[4px] text-xs font-mono font-bold transition-all shadow-xs cursor-pointer"
                    title="Sign in as Admin with moderation and treasury authority"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">ADMIN LOGIN</span>
                    <span className="sm:hidden">ADMIN</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                {/* User Login Button */}
                <button
                  id="navbar-user-login-btn"
                  onClick={() => openAuthModal('User')}
                  className="flex items-center gap-1 px-2.5 py-1.5 bg-[#f4f8fd] hover:bg-[#e8f2fc] border border-[#0284c7] text-[#0284c7] rounded-[4px] text-xs font-mono font-bold transition-all shadow-xs cursor-pointer"
                  title="Sign in as User / Trader"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">USER LOGIN</span>
                  <span className="sm:hidden">LOGIN</span>
                </button>

                {/* Admin Login Button */}
                <button
                  id="navbar-admin-login-btn"
                  onClick={() => openAuthModal('Admin')}
                  className="flex items-center gap-1 px-2.5 py-1.5 bg-[#fef3c7] hover:bg-[#fde68a] border border-[#d97706] text-[#b45309] rounded-[4px] text-xs font-mono font-bold transition-all shadow-xs cursor-pointer"
                  title="Sign in as Admin with user moderation authority"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">ADMIN LOGIN</span>
                  <span className="sm:hidden">ADMIN</span>
                </button>
              </div>
            )}

            {/* ================= NEW USER REGISTRATION BUTTON ================= */}
            <button
              id="navbar-register-user-btn"
              onClick={() => setIsRegisterModalOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#059669] hover:bg-[#047857] text-white rounded-[4px] text-xs font-mono font-bold transition-all shadow-sm cursor-pointer"
              title="Register new trader or quant desk account"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">REGISTER USER</span>
              <span className="sm:hidden">REGISTER</span>
            </button>

            {/* ================= DISTINCT USER WALLET BUTTON ================= */}
            <div className="relative">
              {userWallet.isConnected ? (
                <div>
                  <button
                    id="user-wallet-connected-btn"
                    onClick={() => {
                      setUserWalletDropdownOpen(!userWalletDropdownOpen);
                      setAdminWalletDropdownOpen(false);
                      setNetworkDropdownOpen(false);
                      setUserProfileDropdownOpen(false);
                      setActiveRole('User');
                    }}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] text-xs font-mono transition-all cursor-pointer border ${
                      activeRole === 'User'
                        ? 'bg-[#059669]/15 border-[#059669]/50 text-[#047857] shadow-sm font-semibold'
                        : 'bg-[#f4f8fd] border-[#cde0f3] text-[#334e68] hover:border-[#059669]/40'
                    }`}
                    title="User / Trader External Wallet (75% Profit Share & Gas)"
                  >
                    <div className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-[#059669] animate-pulse" />
                      <User className="w-3 h-3 text-[#059669]" />
                    </div>
                    <div className="flex flex-col items-start leading-none text-left">
                      <span className="text-[9px] uppercase font-bold text-[#047857]">USER</span>
                      <span className="font-bold text-[11px] text-[#0c2340] truncate max-w-[85px] sm:max-w-[110px]">
                        {truncateAddress(userWallet.address)}
                      </span>
                    </div>
                    <ChevronDown className="w-2.5 h-2.5 text-[#627d98]" />
                  </button>

                  {userWalletDropdownOpen && (
                    <div
                      id="user-wallet-dropdown-menu"
                      className="absolute right-0 mt-1.5 w-72 bg-[#ffffff] border border-[#059669]/40 rounded-[4px] shadow-xl p-3 z-50 text-xs font-mono"
                    >
                      <div className="flex items-center justify-between pb-2 border-b border-[#e1edf9]">
                        <div className="flex items-center gap-1.5 text-[#047857]">
                          <User className="w-3.5 h-3.5" />
                          <span className="text-[10px] font-bold uppercase tracking-wider">
                            User Trader Wallet
                          </span>
                        </div>
                        <span className="text-[9px] bg-[#059669]/10 text-[#047857] border border-[#059669]/30 px-1.5 py-0.5 rounded-[2px] font-semibold">
                          {userWallet.isExternal
                            ? userWallet.walletType === 'PhantomSolana'
                              ? 'Solana Signer'
                              : 'External EOA Signer'
                            : userWallet.walletType === 'WatchOnly'
                            ? 'Watch-Only (Read-Only RPC)'
                            : 'Paper Wallet'}
                        </span>
                      </div>

                      <div className="py-2 space-y-1">
                        <div className="text-[10px] text-[#627d98] uppercase">Connected Address:</div>
                        <div className="text-[11px] text-[#0c2340] break-all bg-[#f4f8fd] p-1.5 rounded border border-[#cde0f3]">
                          {userWallet.address}
                        </div>
                      </div>

                      <div className="py-1 flex justify-between text-[#486581] text-[11px]">
                        <span>Trader Gas ({selectedNetwork.shortName}):</span>
                        <span className="font-bold text-[#047857]">
                          {userWallet.nativeBalance.toFixed(4)} {selectedNetwork.nativeCurrency.symbol}
                        </span>
                      </div>

                      <div className="py-1 flex justify-between text-[#486581] text-[10px]">
                        <span>Profit Entitlement:</span>
                        <span className="font-bold text-[#047857]">75% Net Profit</span>
                      </div>

                      <div className="pt-2 mt-2 border-t border-[#e1edf9] flex flex-col gap-1.5">
                        <div className="flex gap-2">
                          <button
                            id="user-open-gas-btn"
                            onClick={() => {
                              setActivePage('wallet_gas');
                              setUserWalletDropdownOpen(false);
                            }}
                            className="flex-1 py-1 text-center bg-[#edf4fc] hover:bg-[#e0effd] text-[#0c2340] border border-[#cde0f3] rounded-[3px] cursor-pointer text-[11px] font-semibold"
                          >
                            Gas Inventory
                          </button>
                          <button
                            id="disconnect-user-wallet-btn"
                            onClick={() => {
                              disconnectWallet('User');
                              setUserWalletDropdownOpen(false);
                            }}
                            className="py-1 px-2.5 bg-[#dc2626]/10 hover:bg-[#dc2626]/20 text-[#dc2626] border border-[#dc2626]/30 rounded-[3px] cursor-pointer text-[11px] font-semibold"
                          >
                            Disconnect
                          </button>
                        </div>

                        <button
                          onClick={() => {
                            openWalletModal('User');
                            setUserWalletDropdownOpen(false);
                          }}
                          className="w-full py-1 text-center bg-[#0284c7]/10 hover:bg-[#0284c7]/20 text-[#0284c7] border border-[#0284c7]/30 rounded-[3px] cursor-pointer text-[10px] font-bold"
                        >
                          Switch User Web3 Wallet
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <button
                  id="connect-user-wallet-btn"
                  onClick={() => openWalletModal('User')}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#0284c7] hover:bg-[#0369a1] text-white rounded-[3px] text-xs font-mono font-bold transition-all shadow-sm cursor-pointer"
                  title="Connect external wallet for Trader execution & 75% profit payout"
                >
                  <User className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">USER WALLET</span>
                  <span className="sm:hidden">USER</span>
                </button>
              )}
            </div>

            {/* ================= DISTINCT ADMIN WALLET BUTTON ================= */}
            <div className="relative">
              {adminWallet.isConnected ? (
                <div>
                  <button
                    id="admin-wallet-connected-btn"
                    onClick={() => {
                      setAdminWalletDropdownOpen(!adminWalletDropdownOpen);
                      setUserWalletDropdownOpen(false);
                      setNetworkDropdownOpen(false);
                      setUserProfileDropdownOpen(false);
                      setActiveRole('Admin');
                    }}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] text-xs font-mono transition-all cursor-pointer border ${
                      activeRole === 'Admin'
                        ? 'bg-[#d97706]/15 border-[#d97706]/50 text-[#b45309] shadow-sm font-semibold'
                        : 'bg-[#f4f8fd] border-[#cde0f3] text-[#334e68] hover:border-[#d97706]/40'
                    }`}
                    title="Admin / Multisig External Wallet (25% Treasury & Governance)"
                  >
                    <div className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-[#d97706] animate-pulse" />
                      <ShieldCheck className="w-3 h-3 text-[#d97706]" />
                    </div>
                    <div className="flex flex-col items-start leading-none text-left">
                      <span className="text-[9px] uppercase font-bold text-[#b45309]">ADMIN</span>
                      <span className="font-bold text-[11px] text-[#0c2340] truncate max-w-[85px] sm:max-w-[110px]">
                        {truncateAddress(adminWallet.address)}
                      </span>
                    </div>
                    <ChevronDown className="w-2.5 h-2.5 text-[#627d98]" />
                  </button>

                  {adminWalletDropdownOpen && (
                    <div
                      id="admin-wallet-dropdown-menu"
                      className="absolute right-0 mt-1.5 w-72 bg-[#ffffff] border border-[#d97706]/40 rounded-[4px] shadow-xl p-3 z-50 text-xs font-mono"
                    >
                      <div className="flex items-center justify-between pb-2 border-b border-[#e1edf9]">
                        <div className="flex items-center gap-1.5 text-[#b45309]">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span className="text-[10px] font-bold uppercase tracking-wider">
                            Admin Treasury Multisig
                          </span>
                        </div>
                        <span className="text-[9px] bg-[#d97706]/10 text-[#b45309] border border-[#d97706]/30 px-1.5 py-0.5 rounded-[2px] font-semibold">
                          {adminWallet.isExternal
                            ? 'External Admin Key'
                            : adminWallet.walletType === 'WatchOnly'
                            ? 'Watch-Only (Read-Only RPC)'
                            : 'Gnosis Safe Multisig'}
                        </span>
                      </div>

                      <div className="py-2 space-y-1">
                        <div className="text-[10px] text-[#627d98] uppercase">Admin Multisig Address:</div>
                        <div className="text-[11px] text-[#0c2340] break-all bg-[#f4f8fd] p-1.5 rounded border border-[#cde0f3]">
                          {adminWallet.address}
                        </div>
                      </div>

                      <div className="py-1 flex justify-between text-[#486581] text-[11px]">
                        <span>Treasury Balance:</span>
                        <span className="font-bold text-[#b45309]">
                          {adminWallet.nativeBalance.toFixed(4)} {selectedNetwork.nativeCurrency.symbol}
                        </span>
                      </div>

                      <div className="py-1 flex justify-between text-[#486581] text-[10px]">
                        <span>Fee Vault Entitlement:</span>
                        <span className="font-bold text-[#b45309]">25% Admin Fee Pool</span>
                      </div>

                      <div className="pt-2 mt-2 border-t border-[#e1edf9] flex flex-col gap-1.5">
                        <div className="flex gap-2">
                          <button
                            id="admin-open-ops-btn"
                            onClick={() => {
                              setActivePage('admin_dashboard');
                              setAdminWalletDropdownOpen(false);
                            }}
                            className="flex-1 py-1 text-center bg-[#edf4fc] hover:bg-[#e0effd] text-[#0c2340] border border-[#cde0f3] rounded-[3px] cursor-pointer text-[11px] font-semibold"
                          >
                            Admin Ops
                          </button>
                          <button
                            id="disconnect-admin-wallet-btn"
                            onClick={() => {
                              disconnectWallet('Admin');
                              setAdminWalletDropdownOpen(false);
                            }}
                            className="py-1 px-2.5 bg-[#dc2626]/10 hover:bg-[#dc2626]/20 text-[#dc2626] border border-[#dc2626]/30 rounded-[3px] cursor-pointer text-[11px] font-semibold"
                          >
                            Disconnect
                          </button>
                        </div>

                        <button
                          onClick={() => {
                            openWalletModal('Admin');
                            setAdminWalletDropdownOpen(false);
                          }}
                          className="w-full py-1 text-center bg-[#d97706]/10 hover:bg-[#d97706]/20 text-[#b45309] border border-[#d97706]/30 rounded-[3px] cursor-pointer text-[10px] font-bold"
                        >
                          Switch Admin External Key
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <button
                  id="connect-admin-wallet-btn"
                  onClick={() => openWalletModal('Admin')}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#f4f8fd] hover:bg-[#e8f2fc] border border-[#d97706]/50 text-[#b45309] rounded-[3px] text-xs font-mono font-bold transition-all shadow-sm cursor-pointer"
                  title="Connect external wallet for Admin multisig governance & 25% treasury fee pool"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">ADMIN WALLET</span>
                  <span className="sm:hidden">ADMIN</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Mobile Navigation Sub-bar */}
        <div id="mobile-nav-subbar" className="lg:hidden flex items-center gap-1 py-1.5 overflow-x-auto no-scrollbar border-t border-[#e1edf9] text-xs font-mono">
          {navItems.map((item) => {
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActivePage(item.id)}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-[3px] text-xs whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-[#0284c7]/15 text-[#0284c7] font-semibold border border-[#0284c7]/30'
                    : 'text-[#486581] hover:text-[#0c2340]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Market WebSocket Ticker Bar */}
      <MarketTickerBar />

      {/* External Wallet Connect Modal */}
      <WalletConnectModal
        isOpen={isWalletModalOpen}
        onClose={() => setIsWalletModalOpen(false)}
      />

      {/* New User Registration Modal */}
      <NewUserRegistrationModal />

      {/* User & Admin Authentication Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        defaultRole={authModalDefaultRole}
      />
    </header>
  );
};

export const ToastContainer: React.FC = () => {
  const { toasts, removeToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div id="toast-container" className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none font-mono">
      {toasts.map((toast) => {
        const borderColors = {
          success: 'border-[#059669]/40 bg-[#ffffff] text-[#047857] shadow-lg',
          info: 'border-[#0284c7]/40 bg-[#ffffff] text-[#0284c7] shadow-lg',
          warning: 'border-[#d97706]/40 bg-[#ffffff] text-[#b45309] shadow-lg',
          error: 'border-[#dc2626]/40 bg-[#ffffff] text-[#b91c1c] shadow-lg',
        }[toast.type];

        return (
          <div
            key={toast.id}
            id={`toast-item-${toast.id}`}
            className={`pointer-events-auto border ${borderColors} p-3 rounded-[4px] shadow-md backdrop-blur text-xs animate-in slide-in-from-right-4 duration-150`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="font-bold text-[#0c2340] uppercase text-[11px] tracking-wider">{toast.title}</div>
              <button
                onClick={() => removeToast(toast.id)}
                className="text-[#627d98] hover:text-[#0c2340] cursor-pointer -mr-1 text-xs"
              >
                ✕
              </button>
            </div>
            <p className="mt-1 text-[#334e68] leading-relaxed text-[11px]">{toast.message}</p>
            {toast.txHash && (
              <div className="mt-1.5 text-[10px] text-[#0284c7] truncate font-semibold">
                Tx: {toast.txHash}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
