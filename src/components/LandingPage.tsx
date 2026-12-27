import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { FLASH_LOAN_PROVIDERS, SUPPORTED_NETWORKS } from '../data/exchanges';
import { calculateRouteProfitability, formatUsd, MIN_TRADE_SIZE_USD } from '../utils/arbitrageMath';
import { COMPANY_NAME, COMPANY_PHONES, TigerLogo } from './TigerLogo';
import {
  AlertCircle,
  ArrowRight,
  Bot,
  CheckCircle,
  CheckCircle2,
  Cpu,
  Flame,
  Layers,
  Lock,
  Phone,
  Play,
  RefreshCw,
  Scale,
  Shield,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserPlus,
  Wallet,
  Zap,
  LogIn,
} from 'lucide-react';

export const LandingPage: React.FC = () => {
  const { setActivePage, openWalletModal, wallet, opportunities, setIsRegisterModalOpen, openAuthModal, switchNetwork, selectedNetwork, addToast, toggleAutoTrade, cloudTrading, marketTickers, gasMetrics } = useApp();

  const liveEthPriceUsd = marketTickers.ETH?.price || 2500;
  const liveEthGasGwei = gasMetrics.ethereum?.baseFeeGwei || 18;

  // Interactive Live Simulator on Landing Page
  const [simLoanAmount, setSimLoanAmount] = useState<number>(25000);
  const [simProvider, setSimProvider] = useState<'balancer_vault' | 'aave_v3' | 'uniswap_v3'>('balancer_vault');
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [simResult, setSimResult] = useState<any>(() => {
    return calculateRouteProfitability({
      loanAmountUsd: 25000,
      provider: 'balancer_vault',
      route: opportunities[0]?.route || [],
      gasPriceGwei: liveEthGasGwei,
      nativeTokenPriceUsd: liveEthPriceUsd,
      networkId: 'ethereum',
    });
  });

  const handleSimulate = (customAmount?: number, customProvider?: 'balancer_vault' | 'aave_v3' | 'uniswap_v3', showToast?: boolean) => {
    const amountToUse = customAmount ?? simLoanAmount;
    const providerToUse = customProvider ?? simProvider;
    setIsSimulating(true);
    const res = calculateRouteProfitability({
      loanAmountUsd: amountToUse,
      provider: providerToUse,
      route: opportunities[0]?.route || [],
      gasPriceGwei: liveEthGasGwei,
      nativeTokenPriceUsd: liveEthPriceUsd,
      networkId: 'ethereum',
    });
    setSimResult(res);
    setIsSimulating(false);
    if (showToast) {
      addToast({
        type: 'info',
        title: 'PnL Simulation Updated',
        message: `Calculated ${formatUsd(amountToUse)} flash loan via ${providerToUse.replace('_', ' ').toUpperCase()} at ${liveEthGasGwei} Gwei / $${liveEthPriceUsd.toLocaleString()} ETH: +${formatUsd(res.userPayoutUsd)} User Payout (75%).`,
      });
    }
  };

  return (
    <div id="landing-page-root" className="space-y-6 py-6 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto text-[#0c2340] font-sans">
      {/* Hero Section */}
      <section id="hero-section" className="bg-[#ffffff] border border-[#cde0f3] rounded-[6px] p-6 sm:p-8 space-y-6 shadow-sm">
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <span className="status-chip-optimal text-[10px] px-2 py-0.5 rounded-[2px] font-bold">
            ● SYSTEM ACTIVE
          </span>
          <span className="text-[#9ec5eb]">|</span>
          <span className="text-[#0284c7] font-semibold">FLASHBOTS PRIVATE RPC ENABLED</span>
          <span className="text-[#9ec5eb]">|</span>
          <span className="text-[#627d98]">8 MAINNETS & WEBSOCKETS CONNECTED</span>
          <span className="text-[#9ec5eb]">|</span>
          <span className="text-[#047857] font-bold bg-[#ecfdf5] px-2 py-0.5 rounded border border-[#a7f3d0]">
            ★ MAINNET + PAPER MODES
          </span>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-3 font-mono">
            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-[#0c2340] uppercase">
              {COMPANY_NAME}
            </h1>

            <p className="text-[#486581] text-xs sm:text-sm leading-relaxed max-w-2xl">
              Sub-second atomic execution engine dispatching multiple concurrent trades simultaneously across 8 blockchains inside Stealth TEE Block-Privacy Enclaves (hidden from public mempools, MEV bots &amp; frontrunners).
              Zero initial capital borrowing from MakerDAO (0% fee), Balancer Vault (0% fee), Morpho Blue (0% fee), Euler V2 (0% fee), Aave V3, and PancakeSwap.
              Non-custodial 75% user payout / 25% admin performance split.
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#ecfdf5] border border-[#a7f3d0] rounded text-xs text-[#047857] font-bold">
                <span>Engine:</span>
                <span className="tracking-wider uppercase">Non-Custodial Atomic Execution</span>
              </div>

              <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1 bg-[#f0f9ff] border border-[#bae6fd] rounded text-xs text-[#0c2340]">
                <Phone className="w-3.5 h-3.5 text-[#0284c7] shrink-0" />
                <span className="text-[10px] text-[#627d98] uppercase font-bold">Hotlines:</span>
                {COMPANY_PHONES.map((phone, idx) => (
                  <React.Fragment key={phone}>
                    <a
                      href={`tel:${phone}`}
                      className="text-[11px] font-bold text-[#0284c7] hover:underline tabular-nums whitespace-nowrap"
                    >
                      {phone}
                    </a>
                    {idx < COMPANY_PHONES.length - 1 && (
                      <span className="text-[#9ec5eb]" aria-hidden="true">|</span>
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>

          {/* Official Company Logo Emblem Showcase */}
          <div className="flex flex-col items-center justify-center p-4 bg-gradient-to-b from-[#0b1726] to-[#12263f] border border-[#38bdf8]/40 rounded-[8px] shrink-0 shadow-md">
            <TigerLogo size="xl" />
            <div className="text-center font-mono mt-2.5">
              <div className="text-[11px] font-bold text-[#f0f7ff]">{COMPANY_NAME}</div>
              <div className="text-[10px] text-[#34d399] font-bold uppercase tracking-wider mt-0.5">
                Multi-Chain Atomic MEV
              </div>
            </div>
          </div>
        </div>

        {/* Key Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 font-mono">
          <div className="bg-[#f4f8fd] border border-[#cde0f3] rounded-[4px] p-3">
            <div className="text-[10px] text-[#627d98] uppercase font-semibold">Unit Trade Floor</div>
            <div className="text-lg font-bold text-[#b45309] mt-0.5 tabular-nums">$25,000 / Trade / Chain</div>
          </div>
          <div className="bg-[#f4f8fd] border border-[#cde0f3] rounded-[4px] p-3">
            <div className="text-[10px] text-[#627d98] uppercase font-semibold">Profit Target</div>
            <div className="text-lg font-bold text-[#047857] mt-0.5 tabular-nums">&ge; 0.08% ($20+)</div>
          </div>
          <div className="bg-[#f4f8fd] border border-[#cde0f3] rounded-[4px] p-3">
            <div className="text-[10px] text-[#627d98] uppercase font-semibold">Profit Split</div>
            <div className="text-lg font-bold text-[#0284c7] mt-0.5">75% User / 25% Admin</div>
          </div>
          <div className="bg-[#f4f8fd] border border-[#cde0f3] rounded-[4px] p-3">
            <div className="text-[10px] text-[#627d98] uppercase font-semibold">Cloud Execution</div>
            <div className="text-lg font-bold text-[#0c2340] mt-0.5">24/7 Simultaneous</div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-3 pt-2 font-mono">
          {/* Zero-Touch Auto Trade Button */}
          <button
            id="hero-auto-trade-btn"
            onClick={() => toggleAutoTrade()}
            className="px-4 py-2 bg-gradient-to-r from-[#059669] to-[#10b981] hover:from-[#047857] hover:to-[#059669] text-white font-bold text-xs uppercase rounded-[4px] transition-all cursor-pointer flex items-center gap-2 shadow-[0_0_16px_rgba(16,185,129,0.4)]"
          >
            <Zap className={`w-3.5 h-3.5 ${cloudTrading.autoTradeEnabled ? 'fill-white animate-pulse' : 'fill-white'}`} />
            <span>{cloudTrading.autoTradeEnabled ? 'AUTO TRADE: RUNNING' : 'START AUTO TRADE (ZERO-TOUCH)'}</span>
          </button>

          <button
            id="hero-launch-terminal-btn"
            onClick={() => setActivePage('terminal')}
            className="btn-execute flex items-center gap-2"
          >
            <Zap className="w-3.5 h-3.5 fill-white" />
            <span>Launch Trade Terminal</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          {/* User Sign In Button */}
          <button
            id="hero-user-login-btn"
            onClick={() => openAuthModal('User')}
            className="px-4 py-2 bg-[#f4f8fd] hover:bg-[#e8f2fc] border border-[#0284c7] text-[#0284c7] font-bold text-xs uppercase rounded-[4px] transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
            title="Sign in as Trader / Quant Desk"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>User Login</span>
          </button>

          {/* Admin Login Button */}
          <button
            id="hero-admin-login-btn"
            onClick={() => openAuthModal('Admin')}
            className="px-4 py-2 bg-[#fef3c7] hover:bg-[#fde68a] border border-[#d97706] text-[#b45309] font-bold text-xs uppercase rounded-[4px] transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
            title="Sign in as Admin with supreme control"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Admin Login</span>
          </button>

          {/* New User Registration Button */}
          <button
            id="hero-register-user-btn"
            onClick={() => setIsRegisterModalOpen(true)}
            className="px-4 py-2 bg-[#059669] hover:bg-[#047857] text-white font-bold text-xs uppercase rounded-[4px] transition-colors cursor-pointer flex items-center gap-1.5 shadow-sm"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>New User Registration</span>
          </button>

          {!wallet.isConnected && (
            <button
              id="hero-connect-wallet-btn"
              onClick={() => openWalletModal('User')}
              className="px-4 py-2 bg-[#edf4fc] hover:bg-[#e0effd] border border-[#cde0f3] text-[#0c2340] font-bold text-xs uppercase rounded-[4px] transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <Wallet className="w-3.5 h-3.5 text-[#0284c7]" />
              <span>Connect Wallet</span>
            </button>
          )}

          <button
            id="hero-view-gas-opt-btn"
            onClick={() => setActivePage('wallet_gas')}
            className="px-3 py-2 bg-[#f4f8fd] hover:bg-[#e8f2fc] border border-[#cde0f3] text-[#0284c7] text-xs uppercase flex items-center gap-1.5 cursor-pointer font-bold rounded-[4px]"
          >
            <Flame className="w-3.5 h-3.5 text-[#059669]" />
            <span>Gas Optimization Hub</span>
          </button>

          <button
            id="hero-view-audits-btn"
            onClick={() => setActivePage('audit_security')}
            className="px-3 py-2 text-[#486581] hover:text-[#0c2340] text-xs uppercase flex items-center gap-1.5 cursor-pointer font-semibold"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[#047857]" />
            <span>Smart Contract Audits</span>
          </button>
        </div>
      </section>

      {/* Interactive Simulator */}
      <section id="interactive-simulator-section" className="bg-[#ffffff] border border-[#cde0f3] rounded-[6px] p-5 space-y-4 font-mono shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#e1edf9] pb-3">
          <div>
            <h2 className="text-sm font-bold text-[#0c2340] uppercase tracking-wider">
              Flash-Loan PnL Simulator
            </h2>
            <p className="text-[11px] text-[#627d98] mt-0.5">
              Simulate dynamic flash loan size, multi-provider fees, gas hurdle, and 75/25 split.
            </p>
          </div>
          <span className="status-chip-info text-[10px] px-2 py-0.5 rounded-[2px] font-bold">
            FLOOR: $25,000 / TRADE / CHAIN (0.08%+ TARGET)
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Controls */}
          <div className="space-y-3 bg-[#f4f8fd] p-3.5 rounded-[4px] border border-[#cde0f3] text-xs">
            <div>
              <div className="flex justify-between text-[11px] text-[#486581] mb-1 font-semibold">
                <span>Loan Sizing:</span>
                <span className="text-[#047857] font-bold tabular-nums">{formatUsd(simLoanAmount)}</span>
              </div>
              <input
                id="sim-loan-amount-slider"
                type="range"
                min={25000}
                max={2500000}
                step={5000}
                value={simLoanAmount}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setSimLoanAmount(val);
                  setSimResult(
                    calculateRouteProfitability({
                      loanAmountUsd: val,
                      provider: simProvider,
                      route: opportunities[0]?.route || [],
                      gasPriceGwei: liveEthGasGwei,
                      nativeTokenPriceUsd: liveEthPriceUsd,
                      networkId: 'ethereum',
                    })
                  );
                }}
                className="w-full h-1.5 bg-[#cde0f3] rounded-lg appearance-none cursor-pointer accent-[#0284c7]"
              />
              <div className="flex justify-between text-[9px] text-[#627d98] mt-1 font-medium tabular-nums">
                <span>$25k</span>
                <span>$500k</span>
                <span>$2.5M</span>
              </div>
            </div>

            <div>
              <div className="text-[11px] text-[#486581] mb-1.5 font-semibold">Flash Loan Liquidity Source</div>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'balancer_vault', name: 'Balancer', fee: '0.00%' },
                  { id: 'aave_v3', name: 'Aave V3', fee: '0.05%' },
                  { id: 'uniswap_v3', name: 'Uniswap V3', fee: '0.05%' },
                ].map((p) => (
                  <button
                    key={p.id}
                    id={`sim-provider-${p.id}`}
                    onClick={() => {
                      setSimProvider(p.id as any);
                      handleSimulate(simLoanAmount, p.id as any, false);
                    }}
                    className={`p-1.5 rounded-[3px] border text-center text-xs transition-colors cursor-pointer ${
                      simProvider === p.id
                        ? 'bg-[#0284c7]/10 border-[#0284c7] text-[#0284c7] font-bold shadow-sm'
                        : 'bg-[#ffffff] border-[#cde0f3] text-[#486581] hover:text-[#0c2340]'
                    }`}
                  >
                    <div className="text-[11px] font-bold">{p.name}</div>
                    <div className="text-[9px] text-[#627d98]">{p.fee}</div>
                  </button>
                ))}
              </div>
            </div>

            <button
              id="run-sim-calc-btn"
              onClick={() => handleSimulate(simLoanAmount, simProvider, true)}
              disabled={isSimulating}
              className="w-full py-2 bg-[#0284c7] hover:bg-[#0369a1] text-white rounded-[3px] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer uppercase shadow-sm"
            >
              {isSimulating ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3 fill-white text-white" />}
              <span>Recalculate PnL</span>
            </button>
          </div>

          {/* Mathematical PnL Results Breakdown */}
          <div className="lg:col-span-2 bg-[#f4f8fd] p-4 rounded-[4px] border border-[#cde0f3] space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="p-2.5 bg-[#ffffff] rounded-[3px] border border-[#cde0f3] shadow-xs">
                <div className="text-[10px] text-[#627d98] uppercase font-semibold">Gross Profit</div>
                <div className="text-sm font-bold text-[#0c2340] mt-0.5">
                  +{formatUsd(simResult.grossProfitUsd)}
                </div>
              </div>
              <div className="p-2.5 bg-[#ffffff] rounded-[3px] border border-[#cde0f3] shadow-xs">
                <div className="text-[10px] text-[#627d98] uppercase font-semibold">Loan Fee</div>
                <div className="text-sm font-bold text-[#627d98] mt-0.5">
                  -{formatUsd(simResult.loanFeeUsd)}
                </div>
              </div>
              <div className="p-2.5 bg-[#ffffff] rounded-[3px] border border-[#cde0f3] shadow-xs">
                <div className="text-[10px] text-[#627d98] uppercase font-semibold">Gas & DEX Fees</div>
                <div className="text-sm font-bold text-[#627d98] mt-0.5">
                  -{formatUsd(simResult.dexFeesUsd + simResult.gasCostUsd)}
                </div>
              </div>
              <div className="p-2.5 bg-[#ffffff] rounded-[3px] border border-[#cde0f3] shadow-xs">
                <div className="text-[10px] text-[#047857] uppercase font-bold">Net Spread</div>
                <div className="text-sm font-bold text-[#047857] mt-0.5">
                  +{formatUsd(simResult.netProfitUsd)}
                </div>
              </div>
            </div>

            {/* Smart Contract Enforced 75/25 Splitter */}
            <div className="p-3 bg-[#ffffff] border border-[#cde0f3] rounded-[3px] space-y-2 shadow-xs">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#0c2340] uppercase font-bold">Smart Contract Settlement Distribution</span>
                <span className="text-[10px] text-[#627d98] font-medium">Rule: 0.75 User / 0.25 Admin</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 bg-[#059669]/10 border border-[#059669]/30 rounded-[3px] flex items-center justify-between">
                  <div>
                    <div className="text-[10px] text-[#047857] font-bold uppercase">User Payout (75%)</div>
                    <div className="text-[10px] text-[#486581]">Direct non-custodial transfer</div>
                  </div>
                  <div className="text-base font-bold text-[#047857]">
                    +{formatUsd(simResult.userPayoutUsd)}
                  </div>
                </div>

                <div className="p-2.5 bg-[#edf4fc] border border-[#cde0f3] rounded-[3px] flex items-center justify-between">
                  <div>
                    <div className="text-[10px] text-[#0284c7] font-bold uppercase">Admin Fee (25%)</div>
                    <div className="text-[10px] text-[#627d98]">Treasury contract</div>
                  </div>
                  <div className="text-base font-bold text-[#0c2340]">
                    {formatUsd(simResult.adminFeeUsd)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Multi-Tier Arbitrage Trading Systems Showcase */}
      <section id="arbitrage-systems-showcase" className="bg-[#ffffff] border border-[#cde0f3] rounded-[6px] p-5 space-y-4 font-mono shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#e1edf9] pb-3">
          <div>
            <h2 className="text-sm font-bold text-[#0c2340] uppercase tracking-wider">
              Multi-Tier Arbitrage Trading Systems
            </h2>
            <p className="text-[11px] text-[#627d98] mt-0.5">
              Trade across Simple Spatial (2-Leg), Triangular Cyclic (3-Asset Ring), and 4 Advanced Quant Arbitrage Systems.
            </p>
          </div>
          <button
            type="button"
            id="landing-launch-strategy-terminal-btn"
            onClick={() => setActivePage('terminal')}
            className="px-3 py-1.5 bg-[#0284c7] hover:bg-[#0369a1] text-white text-xs font-bold uppercase rounded-[4px] cursor-pointer flex items-center gap-1.5 self-start sm:self-auto"
          >
            <span>Open Strategy Terminal</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs">
          {/* Tier 1: Simple Arbitrage */}
          <div className="bg-[#f4f8fd] border border-[#cde0f3] rounded-[5px] p-4 flex flex-col justify-between space-y-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-bold text-[#047857] uppercase">01 · Simple Arbitrage</span>
                <span className="text-[#627d98]">2-Leg Spatial · ~74ms</span>
              </div>
              <h3 className="text-sm font-bold text-[#0c2340]">Direct Two-Venue Spatial Spread</h3>
              <p className="text-[11px] text-[#486581] leading-relaxed">
                Borrows flash liquidity, buys Token B on the lower-priced DEX (e.g. Uniswap V3), and immediately sells on the higher-priced venue (e.g. SushiSwap / Aerodrome) in one atomic block.
              </p>
              <div className="p-2 bg-[#ffffff] border border-[#cde0f3] rounded-[3px] text-[10px] text-[#0284c7] font-bold">
                Token A (Buy Venue 1) → Token B (Sell Venue 2) → Token A
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('terminal')}
              className="w-full py-1.5 bg-[#059669] hover:bg-[#047857] text-white rounded-[3px] text-[11px] font-bold uppercase cursor-pointer"
            >
              Trade Simple Arbitrage
            </button>
          </div>

          {/* Tier 2: Triangular Arbitrage */}
          <div className="bg-[#f4f8fd] border border-[#cde0f3] rounded-[5px] p-4 flex flex-col justify-between space-y-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-bold text-[#0284c7] uppercase">02 · Triangular Arbitrage</span>
                <span className="text-[#627d98]">3-Asset Ring · ~118ms</span>
              </div>
              <h3 className="text-sm font-bold text-[#0c2340]">Cyclic Three-Asset Cross-Rate Ring</h3>
              <p className="text-[11px] text-[#486581] leading-relaxed">
                Exploits cross-currency exchange rate discrepancies across three assets (e.g. USDC → WETH → WBTC → USDC) when the cyclic exchange product R_AB × R_BC × R_CA exceeds 1.000 + fees.
              </p>
              <div className="p-2 bg-[#ffffff] border border-[#cde0f3] rounded-[3px] text-[10px] text-[#0284c7] font-bold">
                Token A → Token B → Token C → Token A (Closed Ring)
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('terminal')}
              className="w-full py-1.5 bg-[#0284c7] hover:bg-[#0369a1] text-white rounded-[3px] text-[11px] font-bold uppercase cursor-pointer"
            >
              Trade Triangular Arbitrage
            </button>
          </div>

          {/* Tier 3: Advanced Quant Arbitrage Systems */}
          <div className="bg-[#f4f8fd] border border-[#cde0f3] rounded-[5px] p-4 flex flex-col justify-between space-y-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-bold text-[#b45309] uppercase">03 · Advanced Quant Systems</span>
                <span className="text-[#627d98]">4 Specialized Engines</span>
              </div>
              <h3 className="text-sm font-bold text-[#0c2340]">Multi-Hop Graph, CLMM & Syndicated Matrix</h3>
              <p className="text-[11px] text-[#486581] leading-relaxed">
                Includes Bellman-Ford 4+ Hop Graph Pathfinding, CLMM Tick-Boundary Stat-Arb, Multi-Provider Syndicated Flash Matrix (0% fee), and Atomic CEX-DEX Orderbook Bridges.
              </p>
              <div className="p-2 bg-[#ffffff] border border-[#cde0f3] rounded-[3px] text-[10px] text-[#b45309] font-bold">
                N-Hop Graph · CLMM Tick Bin · Syndicated Vaults · CEX-DEX
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActivePage('terminal')}
              className="w-full py-1.5 bg-[#d97706] hover:bg-[#b45309] text-white rounded-[3px] text-[11px] font-bold uppercase cursor-pointer"
            >
              Trade Advanced Systems
            </button>
          </div>
        </div>
      </section>

      {/* Architectural Pillars */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono text-xs">
        <div className="bg-[#ffffff] border border-[#cde0f3] p-4 rounded-[6px] space-y-2 shadow-sm">
          <div className="text-[10px] text-[#0284c7] font-bold uppercase">Pillar 01</div>
          <h3 className="text-sm font-bold text-[#0c2340]">Non-Custodial Signatures</h3>
          <p className="text-[#486581] leading-relaxed text-[11px]">
            Users connect external Web3 wallets exclusively for EIP-712 execution batches and gas fees. The platform never holds private keys.
          </p>
        </div>

        <div className="bg-[#ffffff] border border-[#cde0f3] p-4 rounded-[6px] space-y-2 shadow-sm">
          <div className="text-[10px] text-[#047857] font-bold uppercase">Pillar 02</div>
          <h3 className="text-sm font-bold text-[#0c2340]">Stealth Block-Privacy &amp; MEV Relays</h3>
          <p className="text-[#486581] leading-relaxed text-[11px]">
            Trades execute inside hidden private builder enclaves (Flashbots Protect, bloXroute BDN, Jito) with commit-reveal calldata and ephemeral CREATE2 proxies so transactions remain invisible in the block to MEV bots and frontrunners.
          </p>
        </div>

        <div className="bg-[#ffffff] border border-[#cde0f3] p-4 rounded-[6px] space-y-2 shadow-sm">
          <div className="text-[10px] text-[#b45309] font-bold uppercase">Pillar 03</div>
          <h3 className="text-sm font-bold text-[#0c2340]">Atomic Revert Guarantee</h3>
          <p className="text-[#486581] leading-relaxed text-[11px]">
            Single-block loan borrow, multi-hop swap, and loan repayment. Unprofitable market movements trigger an atomic bytecode revert with 0 fee.
          </p>
        </div>
      </div>

      {/* Supported Chains Grid */}
      <section id="networks-grid-section" className="bg-[#ffffff] border border-[#cde0f3] rounded-[6px] p-4 space-y-3 font-mono shadow-sm">
        <div className="flex items-center justify-between border-b border-[#e1edf9] pb-2">
          <div className="flex items-center gap-2">
            <Zap className="w-3.5 h-3.5 text-[#0284c7]" />
            <h3 className="font-bold text-xs text-[#0c2340] uppercase tracking-wider">Connected EVM Chains</h3>
          </div>
          <span className="text-[10px] text-[#627d98] font-medium">8 Active Networks</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {SUPPORTED_NETWORKS.map((net) => {
            const isSelected = selectedNetwork.id === net.id;
            return (
              <button
                key={net.id}
                type="button"
                id={`landing-net-card-${net.id}`}
                onClick={() => switchNetwork(net.id)}
                className={`rounded-[4px] p-2.5 text-center transition-all cursor-pointer border ${
                  isSelected
                    ? 'bg-[#e8f2fc] border-[#0284c7] shadow-sm'
                    : 'bg-[#f4f8fd] border-[#cde0f3] hover:border-[#0284c7]/50 hover:bg-[#edf5fd]'
                }`}
              >
                <div className="text-lg mb-0.5">{net.icon}</div>
                <div className="font-bold text-xs text-[#0c2340]">{net.shortName}</div>
                <div className="text-[10px] text-[#627d98] mt-0.5">{net.avgGasGwei} Gwei</div>
                <div className={`text-[9px] mt-1 font-bold ${isSelected ? 'text-[#0284c7]' : 'text-[#047857]'}`}>
                  {isSelected ? '★ SELECTED' : '● ACTIVE'}
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
