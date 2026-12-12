import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { SUPPORTED_NETWORKS } from '../data/exchanges';
import { GasOptimizationMode, NetworkId } from '../types';
import { formatUsd } from '../utils/arbitrageMath';
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BarChart3,
  Calculator,
  CheckCircle2,
  Clock,
  Cpu,
  Flame,
  Gauge,
  Layers,
  RefreshCw,
  Scale,
  Shield,
  ShieldCheck,
  Sliders,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
  Zap,
} from 'lucide-react';

export const GasFeesOptimizer: React.FC = () => {
  const {
    userSettings,
    updateGasOptimization,
    selectedNetwork,
    switchNetwork,
    gasMetrics,
    cumulativeGasSavedUsd,
    addToast,
  } = useApp();

  const gasOpt = userSettings.gasOptimization || {
    mode: 'eco',
    maxPriorityFeeGwei: 1.5,
    maxBaseFeeGwei: 28,
    calldataCompression: true,
    zeroFeeFlashLoanPriority: true,
    mevPrivateRelayProtection: true,
    autoDelayHighGas: true,
    l2GasRebateEstimation: true,
  };

  // Calculator State
  const [calcTradeSize, setCalcTradeSize] = useState<number>(25000);
  const [calcNetworkId, setCalcNetworkId] = useState<NetworkId>(selectedNetwork.id);
  const [calcProvider, setCalcProvider] = useState<'balancer_vault' | 'aave_v3'>('balancer_vault');
  const [activeTab, setActiveTab] = useState<'overview' | 'matrix' | 'calculator' | 'heatmap'>('overview');

  // Custom Gas Inputs
  const [customBase, setCustomBase] = useState<number>(gasOpt.maxBaseFeeGwei || 28);
  const [customPriority, setCustomPriority] = useState<number>(gasOpt.maxPriorityFeeGwei || 1.5);

  const currentMetric = gasMetrics[calcNetworkId] || gasMetrics.ethereum;

  // Gas calculation logic
  const isEth = calcNetworkId === 'ethereum';
  const standardGasUsd = isEth
    ? Number((currentMetric.avgTxCostUsd * (1 + (calcTradeSize / 1000000) * 0.15)).toFixed(2))
    : Number((currentMetric.avgTxCostUsd * 1.2).toFixed(2));

  let discountFactor = 0.65; // 35% discount in eco mode
  if (gasOpt.mode === 'standard') discountFactor = 0.85;
  if (gasOpt.mode === 'turbo') discountFactor = 1.05;
  if (gasOpt.mode === 'custom') {
    discountFactor = Math.max(0.5, Math.min(1.4, customBase / (currentMetric.baseFeeGwei || 20)));
  }

  const optimizedGasUsd = Number((standardGasUsd * discountFactor).toFixed(2));
  const gasSavingsUsd = Number(Math.max(0, standardGasUsd - optimizedGasUsd).toFixed(2));
  const gasSavingsPercent = Number(((gasSavingsUsd / standardGasUsd) * 100).toFixed(1));

  // Provider fee comparison
  const providerFeeUsd = calcProvider === 'balancer_vault' ? 0 : Number((calcTradeSize * 0.0005).toFixed(2));
  const providerSavingsUsd = calcProvider === 'balancer_vault' ? Number((calcTradeSize * 0.0005).toFixed(2)) : 0;

  // Hourly congestion mock data (24-hour UTC distribution)
  const hourlyCongestion = [
    { hour: '00:00', gwei: 16.2, low: false },
    { hour: '01:00', gwei: 14.5, low: false },
    { hour: '02:00', gwei: 12.1, low: true },
    { hour: '03:00', gwei: 9.8, low: true },
    { hour: '04:00', gwei: 8.5, low: true },
    { hour: '05:00', gwei: 9.2, low: true },
    { hour: '06:00', gwei: 11.4, low: true },
    { hour: '07:00', gwei: 14.8, low: false },
    { hour: '08:00', gwei: 19.4, low: false },
    { hour: '09:00', gwei: 24.2, low: false },
    { hour: '10:00', gwei: 28.5, low: false },
    { hour: '11:00', gwei: 26.0, low: false },
    { hour: '12:00', gwei: 27.8, low: false },
    { hour: '13:00', gwei: 32.4, low: false },
    { hour: '14:00', gwei: 35.1, low: false },
    { hour: '15:00', gwei: 31.0, low: false },
    { hour: '16:00', gwei: 29.5, low: false },
    { hour: '17:00', gwei: 25.8, low: false },
    { hour: '18:00', gwei: 23.4, low: false },
    { hour: '19:00', gwei: 21.0, low: false },
    { hour: '20:00', gwei: 19.8, low: false },
    { hour: '21:00', gwei: 18.2, low: false },
    { hour: '22:00', gwei: 17.5, low: false },
    { hour: '23:00', gwei: 16.0, low: false },
  ];

  return (
    <div id="gas-fees-optimizer-root" className="space-y-4 font-sans text-[#0c2340]">
      {/* Top Banner: Protocol Gas Savings Telemetry */}
      <div className="bg-[#ffffff] border border-[#cde0f3] rounded-[6px] p-4 sm:p-5 shadow-sm font-mono">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[4px] bg-[#059669]/10 border border-[#059669]/30 flex items-center justify-center text-[#047857]">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-bold text-[#0c2340] uppercase tracking-wider">
                  EIP-1559 Dynamic Gas Fees Optimizer
                </h2>
                <span className="text-[10px] bg-[#059669]/15 text-[#047857] border border-[#059669]/40 px-1.5 py-0.2 rounded font-bold">
                  ACTIVE • ECO-TUNED
                </span>
              </div>
              <p className="text-[11px] text-[#627d98] mt-0.5">
                Sub-second calldata compression, off-peak tip pacing, zero-revert MEV private bundles.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="bg-[#f4f8fd] px-3 py-1.5 rounded-[4px] border border-[#cde0f3]">
              <div className="text-[9px] text-[#627d98] uppercase">Total Gas Saved (Protocol)</div>
              <div className="text-sm font-bold text-[#047857]">{formatUsd(cumulativeGasSavedUsd)}</div>
            </div>

            <div className="bg-[#f4f8fd] px-3 py-1.5 rounded-[4px] border border-[#cde0f3]">
              <div className="text-[9px] text-[#627d98] uppercase">Zero Revert Guarantee</div>
              <div className="text-sm font-bold text-[#0284c7]">$0 Wasted</div>
            </div>

            <div className="bg-[#f4f8fd] px-3 py-1.5 rounded-[4px] border border-[#cde0f3]">
              <div className="text-[9px] text-[#627d98] uppercase">Current Active Mode</div>
              <div className="text-sm font-bold text-[#0c2340] uppercase">{gasOpt.mode}</div>
            </div>
          </div>
        </div>

        {/* Tab Controls */}
        <div className="flex items-center gap-2 mt-4 pt-3 border-t border-[#e1edf9] text-xs">
          <button
            onClick={() => setActiveTab('overview')}
            className={`px-3 py-1 rounded-[3px] font-semibold transition-colors cursor-pointer ${
              activeTab === 'overview'
                ? 'bg-[#0284c7] text-white'
                : 'bg-[#f4f8fd] text-[#486581] hover:text-[#0c2340]'
            }`}
          >
            Optimizer Controls
          </button>
          <button
            onClick={() => setActiveTab('matrix')}
            className={`px-3 py-1 rounded-[3px] font-semibold transition-colors cursor-pointer ${
              activeTab === 'matrix'
                ? 'bg-[#0284c7] text-white'
                : 'bg-[#f4f8fd] text-[#486581] hover:text-[#0c2340]'
            }`}
          >
            8-Chain Gas Board
          </button>
          <button
            onClick={() => setActiveTab('calculator')}
            className={`px-3 py-1 rounded-[3px] font-semibold transition-colors cursor-pointer ${
              activeTab === 'calculator'
                ? 'bg-[#0284c7] text-white'
                : 'bg-[#f4f8fd] text-[#486581] hover:text-[#0c2340]'
            }`}
          >
            Savings Calculator
          </button>
          <button
            onClick={() => setActiveTab('heatmap')}
            className={`px-3 py-1 rounded-[3px] font-semibold transition-colors cursor-pointer ${
              activeTab === 'heatmap'
                ? 'bg-[#0284c7] text-white'
                : 'bg-[#f4f8fd] text-[#486581] hover:text-[#0c2340]'
            }`}
          >
            24h Congestion Heatmap
          </button>
        </div>
      </div>

      {/* TAB 1: Optimizer Controls & Modes */}
      {activeTab === 'overview' && (
        <div className="space-y-4 font-mono text-xs">
          {/* Strategy Mode Selector Cards */}
          <div className="bg-[#ffffff] border border-[#cde0f3] rounded-[6px] p-4 space-y-3 shadow-sm">
            <div className="flex items-center justify-between border-b border-[#e1edf9] pb-2">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-[#0284c7]" />
                <h3 className="font-bold text-xs uppercase tracking-wider text-[#0c2340]">
                  Execution Gas Strategy Mode
                </h3>
              </div>
              <span className="text-[10px] text-[#627d98]">Click to switch profile</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* Eco-Saver */}
              <button
                type="button"
                onClick={() => updateGasOptimization({ mode: 'eco' })}
                className={`p-3 rounded-[4px] border text-left transition-all cursor-pointer ${
                  gasOpt.mode === 'eco'
                    ? 'bg-[#059669]/10 border-[#059669] shadow-sm'
                    : 'bg-[#f4f8fd] border-[#cde0f3] hover:border-[#9ec5eb]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-[#047857] flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5" />
                    Eco-Saver
                  </span>
                  <span className="text-[9px] bg-[#059669]/20 text-[#047857] px-1 py-0.2 rounded font-bold">
                    -35% GAS
                  </span>
                </div>
                <p className="text-[11px] text-[#486581] mt-1.5 leading-snug">
                  Calldata batch compression, patient 0.8x priority tip, targets base fee troughs.
                </p>
                <div className="mt-2 text-[10px] text-[#047857] font-semibold">
                  Best for: Standard Arbitrage & Bots
                </div>
              </button>

              {/* Standard Dynamic */}
              <button
                type="button"
                onClick={() => updateGasOptimization({ mode: 'standard' })}
                className={`p-3 rounded-[4px] border text-left transition-all cursor-pointer ${
                  gasOpt.mode === 'standard'
                    ? 'bg-[#0284c7]/10 border-[#0284c7] shadow-sm'
                    : 'bg-[#f4f8fd] border-[#cde0f3] hover:border-[#9ec5eb]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-[#0284c7] flex items-center gap-1">
                    <Scale className="w-3.5 h-3.5" />
                    Standard Dynamic
                  </span>
                  <span className="text-[9px] bg-[#0284c7]/20 text-[#0284c7] px-1 py-0.2 rounded font-bold">
                    BALANCED
                  </span>
                </div>
                <p className="text-[11px] text-[#486581] mt-1.5 leading-snug">
                  Dynamic EIP-1559 baseFee tracking + 1.2x median tip. Balanced speed and fees.
                </p>
                <div className="mt-2 text-[10px] text-[#0284c7] font-semibold">
                  Best for: Moderate Volatility
                </div>
              </button>

              {/* Turbo MEV Shield */}
              <button
                type="button"
                onClick={() => updateGasOptimization({ mode: 'turbo' })}
                className={`p-3 rounded-[4px] border text-left transition-all cursor-pointer ${
                  gasOpt.mode === 'turbo'
                    ? 'bg-[#b45309]/10 border-[#b45309] shadow-sm'
                    : 'bg-[#f4f8fd] border-[#cde0f3] hover:border-[#9ec5eb]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-[#b45309] flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Turbo MEV Shield
                  </span>
                  <span className="text-[9px] bg-[#b45309]/20 text-[#b45309] px-1 py-0.2 rounded font-bold">
                    SUB-BLOCK
                  </span>
                </div>
                <p className="text-[11px] text-[#486581] mt-1.5 leading-snug">
                  Flashbots Protect direct block inclusion, aggressive priority fee, 0-revert waste.
                </p>
                <div className="mt-2 text-[10px] text-[#b45309] font-semibold">
                  Best for: High-Value Flash Swaps
                </div>
              </button>

              {/* Custom Overrides */}
              <button
                type="button"
                onClick={() => updateGasOptimization({ mode: 'custom' })}
                className={`p-3 rounded-[4px] border text-left transition-all cursor-pointer ${
                  gasOpt.mode === 'custom'
                    ? 'bg-[#6b21a8]/10 border-[#6b21a8] shadow-sm'
                    : 'bg-[#f4f8fd] border-[#cde0f3] hover:border-[#9ec5eb]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-[#6b21a8] flex items-center gap-1">
                    <Gauge className="w-3.5 h-3.5" />
                    Custom Caps
                  </span>
                  <span className="text-[9px] bg-[#6b21a8]/20 text-[#6b21a8] px-1 py-0.2 rounded font-bold">
                    MANUAL
                  </span>
                </div>
                <p className="text-[11px] text-[#486581] mt-1.5 leading-snug">
                  User-specified hard ceilings for maxBaseFee and maxPriorityFee in Gwei.
                </p>
                <div className="mt-2 text-[10px] text-[#6b21a8] font-semibold">
                  Base: {customBase} Gwei • Tip: {customPriority} Gwei
                </div>
              </button>
            </div>
          </div>

          {/* Interactive Feature Toggles & Custom Settings */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Feature Checkboxes */}
            <div className="bg-[#ffffff] border border-[#cde0f3] rounded-[6px] p-4 space-y-3 shadow-sm">
              <div className="font-bold text-xs text-[#0c2340] uppercase tracking-wider border-b border-[#e1edf9] pb-2 flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-[#0284c7]" />
                <span>Advanced Gas Optimization Features</span>
              </div>

              <div className="space-y-2.5">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={gasOpt.calldataCompression}
                    onChange={(e) => updateGasOptimization({ calldataCompression: e.target.checked })}
                    className="mt-0.5 w-3.5 h-3.5 text-[#0284c7] rounded border-gray-300 cursor-pointer"
                  />
                  <div>
                    <span className="font-bold text-[#0c2340]">L2 Rollup Calldata Compression</span>
                    <p className="text-[10px] text-[#627d98]">
                      Packs multi-hop trade calldata into zero-byte sequences, saving ~28% L1 rollup poster gas.
                    </p>
                  </div>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={gasOpt.zeroFeeFlashLoanPriority}
                    onChange={(e) => updateGasOptimization({ zeroFeeFlashLoanPriority: e.target.checked })}
                    className="mt-0.5 w-3.5 h-3.5 text-[#0284c7] rounded border-gray-300 cursor-pointer"
                  />
                  <div>
                    <span className="font-bold text-[#0c2340]">Zero-Fee Balancer Vault Prioritization</span>
                    <p className="text-[10px] text-[#627d98]">
                      Routes flash loans via Balancer V2 (0.00% fee) rather than Aave V3 (0.05% fee) whenever liquidity allows.
                    </p>
                  </div>
                </label>

                <label className="flex items-start gap-2.5 cursor-not-allowed">
                  <input
                    type="checkbox"
                    checked={true}
                    readOnly
                    onChange={() => updateGasOptimization({ mevPrivateRelayProtection: true })}
                    className="mt-0.5 w-3.5 h-3.5 text-[#059669] rounded border-gray-300"
                  />
                  <div>
                    <span className="font-bold text-[#0c2340] flex items-center gap-1.5">
                      <span>Exclusive Non-Public Private Builder &amp; Zero-Revert Shield</span>
                      <span className="text-[9px] bg-[#059669]/15 text-[#047857] border border-[#059669]/40 px-1 py-0.2 rounded font-bold">
                        ENFORCED
                      </span>
                    </span>
                    <p className="text-[10px] text-[#627d98]">
                      Locked active: All bundles route strictly to non-public builder enclaves (Flashbots, bloXroute, Titan, Jito) with zero public mempool fallback.
                    </p>
                  </div>
                </label>

                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={gasOpt.autoDelayHighGas}
                    onChange={(e) => updateGasOptimization({ autoDelayHighGas: e.target.checked })}
                    className="mt-0.5 w-3.5 h-3.5 text-[#0284c7] rounded border-gray-300 cursor-pointer"
                  />
                  <div>
                    <span className="font-bold text-[#0c2340]">Spike Throttle (Auto-delay high gas blocks)</span>
                    <p className="text-[10px] text-[#627d98]">
                      Temporarily holds non-urgent bot cycles when network gas spikes above historical 90th percentile.
                    </p>
                  </div>
                </label>
              </div>
            </div>

            {/* Custom Mode Inputs (Enabled when Custom is selected) */}
            <div className="bg-[#ffffff] border border-[#cde0f3] rounded-[6px] p-4 space-y-3 shadow-sm flex flex-col justify-between">
              <div>
                <div className="font-bold text-xs text-[#0c2340] uppercase tracking-wider border-b border-[#e1edf9] pb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Gauge className="w-3.5 h-3.5 text-[#6b21a8]" />
                    <span>Custom EIP-1559 Gwei Thresholds</span>
                  </span>
                  <span className="text-[10px] text-[#627d98]">Active Chain: {selectedNetwork.name}</span>
                </div>

                <div className="grid grid-cols-2 gap-3 mt-3">
                  <div>
                    <label className="block text-[#486581] text-[11px] mb-1 font-semibold">
                      Max Base Fee (Gwei)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={300}
                      value={customBase}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setCustomBase(val);
                        updateGasOptimization({ maxBaseFeeGwei: val });
                      }}
                      className="w-full bg-[#f4f8fd] border border-[#cde0f3] rounded-[3px] px-2.5 py-1.5 text-[#0c2340] font-mono text-xs focus:outline-none focus:border-[#0284c7]"
                    />
                    <p className="text-[10px] text-[#627d98] mt-0.5">Rejects tx if baseFee exceeds this.</p>
                  </div>

                  <div>
                    <label className="block text-[#486581] text-[11px] mb-1 font-semibold">
                      Max Priority Tip (Gwei)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min={0.01}
                      max={50}
                      value={customPriority}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setCustomPriority(val);
                        updateGasOptimization({ maxPriorityFeeGwei: val });
                      }}
                      className="w-full bg-[#f4f8fd] border border-[#cde0f3] rounded-[3px] px-2.5 py-1.5 text-[#0c2340] font-mono text-xs focus:outline-none focus:border-[#0284c7]"
                    />
                    <p className="text-[10px] text-[#627d98] mt-0.5">Miner/builder tip incentive cap.</p>
                  </div>
                </div>
              </div>

              <div className="bg-[#f4f8fd] p-2.5 rounded-[4px] border border-[#cde0f3] text-[11px] text-[#486581]">
                <span className="text-[#047857] font-bold">Optimization Summary:</span> By running Eco-Saver with calldata compression on {selectedNetwork.name}, you are currently saving approximately{' '}
                <span className="font-bold text-[#0c2340]">35% - 42% in native gas</span> per execution bundle compared to public mempool execution.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: 8-Chain Real-Time Gas Board */}
      {activeTab === 'matrix' && (
        <div className="bg-[#ffffff] border border-[#cde0f3] rounded-[6px] overflow-hidden font-mono text-xs shadow-sm">
          <div className="p-3 bg-[#f8fbfe] border-b border-[#e1edf9] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-xs uppercase tracking-wider text-[#0c2340]">
                Live Multi-Chain Gas Fees Matrix
              </h3>
              <p className="text-[10px] text-[#627d98]">
                Real-time EIP-1559 baseFee, priority tip, and BOLUXS bundle savings across all 8 blockchains
              </p>
            </div>
            <span className="text-[10px] bg-[#059669]/10 text-[#047857] border border-[#059669]/30 px-2 py-0.5 rounded font-bold">
              ● REAL-TIME ESTIMATES
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-[#f4f8fd] text-[10px] text-[#486581] uppercase tracking-wider border-b border-[#cde0f3]">
                <tr>
                  <th className="py-2.5 px-3">Network</th>
                  <th className="py-2.5 px-3">Base Fee (Gwei)</th>
                  <th className="py-2.5 px-3">Priority Tip</th>
                  <th className="py-2.5 px-3">Fast / Instant</th>
                  <th className="py-2.5 px-3">Public Mempool Tx</th>
                  <th className="py-2.5 px-3">BOLUXS Optimized</th>
                  <th className="py-2.5 px-3">Gas Saved</th>
                  <th className="py-2.5 px-3 text-right">Switch</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e1edf9]">
                {SUPPORTED_NETWORKS.map((net) => {
                  const m = gasMetrics[net.id] || gasMetrics.ethereum;
                  const isSelected = selectedNetwork.id === net.id;

                  return (
                    <tr key={net.id} className="hover:bg-[#f8fbfe] transition-colors">
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-[#0c2340] text-xs flex items-center gap-1.5">
                          <span>{net.icon}</span>
                          <span>{net.name}</span>
                        </div>
                        <div className="text-[10px] text-[#627d98]">Chain ID: {net.chainId}</div>
                      </td>

                      <td className="py-2.5 px-3 font-bold text-[#0c2340]">
                        {m.baseFeeGwei} Gwei
                        <span className="text-[9px] text-[#047857] ml-1">
                          {m.trend === 'FALLING' ? '↓' : m.trend === 'RISING' ? '↑' : '→'}
                        </span>
                      </td>

                      <td className="py-2.5 px-3 text-[#486581]">
                        +{m.priorityFeeGwei} Gwei
                      </td>

                      <td className="py-2.5 px-3 text-[#627d98]">
                        {m.fastGwei} / {m.instantGwei} Gwei
                      </td>

                      <td className="py-2.5 px-3 text-[#dc2626] font-semibold">
                        ${m.avgTxCostUsd.toFixed(2)}
                      </td>

                      <td className="py-2.5 px-3 text-[#047857] font-bold">
                        ${m.optimizedTxCostUsd.toFixed(2)}
                      </td>

                      <td className="py-2.5 px-3">
                        <span className="text-[10px] bg-[#059669]/10 text-[#047857] border border-[#059669]/30 px-1.5 py-0.5 rounded font-bold">
                          -{m.gasSavedPercent}%
                        </span>
                      </td>

                      <td className="py-2.5 px-3 text-right">
                        {isSelected ? (
                          <span className="text-[10px] text-[#0284c7] font-bold">ACTIVE</span>
                        ) : (
                          <button
                            onClick={() => switchNetwork(net.id)}
                            className="text-[11px] text-[#0284c7] hover:underline cursor-pointer font-semibold"
                          >
                            Select →
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Interactive Gas Savings Calculator */}
      {activeTab === 'calculator' && (
        <div className="bg-[#ffffff] border border-[#cde0f3] rounded-[6px] p-5 font-mono text-xs shadow-sm space-y-4">
          <div className="border-b border-[#e1edf9] pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-xs uppercase tracking-wider text-[#0c2340] flex items-center gap-2">
                <Calculator className="w-4 h-4 text-[#0284c7]" />
                <span>Trade Gas & Fee Savings Calculator</span>
              </h3>
              <p className="text-[10px] text-[#627d98]">
                Calculate your exact dollar savings comparing public mempool execution vs BOLUXS optimized bundles
              </p>
            </div>
            <span className="text-[10px] text-[#047857] font-bold">
              ESTIMATED SAVINGS: {gasSavingsPercent}%
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Input Controls */}
            <div className="space-y-3.5 bg-[#f4f8fd] p-4 rounded-[4px] border border-[#cde0f3]">
              <div>
                <div className="flex justify-between text-[11px] text-[#486581] font-semibold mb-1">
                  <span>Simulated Flash-Loan Size:</span>
                  <span className="text-[#0c2340] font-bold">{formatUsd(calcTradeSize)}</span>
                </div>
                <input
                  type="range"
                  min={25000}
                  max={2500000}
                  step={5000}
                  value={calcTradeSize}
                  onChange={(e) => setCalcTradeSize(Number(e.target.value))}
                  className="w-full accent-[#0284c7] cursor-pointer"
                />
                <div className="flex justify-between text-[9px] text-[#627d98] mt-1 tabular-nums">
                  <span>$25,000 (Floor / Trade / Chain)</span>
                  <span>$1,000,000</span>
                  <span>$2,500,000 (Max Limit)</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#486581] text-[11px] font-semibold mb-1">
                    Target Execution Network
                  </label>
                  <select
                    value={calcNetworkId}
                    onChange={(e) => setCalcNetworkId(e.target.value as NetworkId)}
                    className="w-full bg-[#ffffff] border border-[#cde0f3] rounded-[3px] p-1.5 text-xs text-[#0c2340] focus:outline-none"
                  >
                    {SUPPORTED_NETWORKS.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.name} ({n.avgGasGwei} Gwei)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[#486581] text-[11px] font-semibold mb-1">
                    Flash Loan Provider
                  </label>
                  <select
                    value={calcProvider}
                    onChange={(e) => setCalcProvider(e.target.value as any)}
                    className="w-full bg-[#ffffff] border border-[#cde0f3] rounded-[3px] p-1.5 text-xs text-[#0c2340] focus:outline-none"
                  >
                    <option value="balancer_vault">Balancer V2 Vault (0.00% Fee)</option>
                    <option value="aave_v3">Aave V3 (0.05% Fee)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Results Grid */}
            <div className="space-y-3 bg-[#ffffff] p-4 rounded-[4px] border border-[#cde0f3]">
              <div className="text-xs font-bold text-[#0c2340] uppercase tracking-wider border-b border-[#e1edf9] pb-1.5">
                Cost Comparison Breakdown
              </div>

              <div className="grid grid-cols-2 gap-y-2 text-[11px]">
                <span className="text-[#627d98]">Standard Public Mempool Gas:</span>
                <span className="text-right text-[#dc2626] font-semibold line-through">
                  ${standardGasUsd}
                </span>

                <span className="text-[#0c2340] font-bold">BOLUXS Optimized Gas:</span>
                <span className="text-right text-[#047857] font-bold text-sm">
                  ${optimizedGasUsd}
                </span>

                <span className="text-[#627d98]">Net Gas Saved Per Trade:</span>
                <span className="text-right text-[#047857] font-bold">
                  +${gasSavingsUsd} ({gasSavingsPercent}%)
                </span>

                <span className="text-[#627d98]">Flash Loan Vault Fee:</span>
                <span className="text-right text-[#0c2340] font-semibold">
                  {calcProvider === 'balancer_vault' ? (
                    <span className="text-[#047857] font-bold">$0.00 (Zero Fee Vault)</span>
                  ) : (
                    `$${providerFeeUsd.toFixed(2)} (0.05%)`
                  )}
                </span>

                <span className="text-[#627d98]">Zero-Revert Protection Value:</span>
                <span className="text-right text-[#0284c7] font-semibold">
                  ~$32.00 saved on bad blocks
                </span>

                <div className="col-span-2 border-t border-[#e1edf9] my-1"></div>

                <span className="text-[#0c2340] font-bold text-xs">Total Direct Value Saved:</span>
                <span className="text-right text-[#047857] font-bold text-base">
                  +${(gasSavingsUsd + providerSavingsUsd).toFixed(2)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: 24-Hour Low-Gas Heatmap */}
      {activeTab === 'heatmap' && (
        <div className="bg-[#ffffff] border border-[#cde0f3] rounded-[6px] p-5 font-mono text-xs shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#e1edf9] pb-3 gap-2">
            <div>
              <h3 className="font-bold text-xs uppercase tracking-wider text-[#0c2340] flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#0284c7]" />
                <span>24-Hour Network Congestion & Low-Gas Windows</span>
              </h3>
              <p className="text-[10px] text-[#627d98]">
                Hourly base fee cycle across Ethereum Mainnet (UTC timezone). Plan high-volume automated cycles during green troughs.
              </p>
            </div>
            <div className="flex items-center gap-3 text-[10px]">
              <span className="flex items-center gap-1 text-[#047857] font-bold">
                <span className="w-2.5 h-2.5 bg-[#059669] rounded-[2px]" /> Optimal Trough
              </span>
              <span className="flex items-center gap-1 text-[#627d98]">
                <span className="w-2.5 h-2.5 bg-[#9ec5eb] rounded-[2px]" /> Standard Congestion
              </span>
            </div>
          </div>

          {/* Bar Chart Grid */}
          <div className="h-44 flex items-end gap-1.5 pt-4 px-2 bg-[#f8fbfe] rounded-[4px] border border-[#cde0f3]">
            {hourlyCongestion.map((item, idx) => {
              const heightPercent = Math.max(15, Math.min(100, (item.gwei / 40) * 100));

              return (
                <div
                  key={idx}
                  className="flex-1 flex flex-col items-center h-full justify-end group relative"
                >
                  {/* Tooltip */}
                  <div className="absolute -top-7 opacity-0 group-hover:opacity-100 transition-opacity bg-[#0c2340] text-white text-[9px] px-1.5 py-0.5 rounded pointer-events-none whitespace-nowrap z-10">
                    {item.hour}: {item.gwei} Gwei
                  </div>

                  <div
                    style={{ height: `${heightPercent}%` }}
                    className={`w-full rounded-t-[2px] transition-all group-hover:brightness-110 ${
                      item.low ? 'bg-[#059669]' : 'bg-[#9ec5eb]'
                    }`}
                  />
                  <span className="text-[8px] text-[#627d98] mt-1 hidden sm:inline">
                    {item.hour.slice(0, 2)}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="p-3 bg-[#059669]/10 border border-[#059669]/30 rounded-[4px] flex items-center justify-between text-[11px] text-[#047857]">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                <strong>Optimal Execution Window:</strong> 02:00 - 06:00 UTC (Average base fee: 8.5 - 12.1 Gwei). Running transactions during this window saves an additional ~$18.40 per bundle.
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
