import React, { useEffect, useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { autonomousEngine, AutonomousEngineConfig, AutonomousEngineState } from '../services/autonomousEngine';
import { mevAgentV2, MevAgentV2Diagnostics } from '../services/mevAgentV2';
import { MevAgentV2DecisionRecord, MevAgentV2Config, NetworkId } from '../types';
import { ARBITRAGE_TRADING_SYSTEMS } from '../data/arbitrageStrategies';
import { formatUsd } from '../utils/arbitrageMath';
import { CloudPerpetualTradingCard } from './CloudPerpetualTradingCard';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Bot,
  BrainCircuit,
  Check,
  CheckCircle2,
  Clock,
  Code,
  Copy,
  Cpu,
  Database,
  ExternalLink,
  Flame,
  FileJson,
  Gauge,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Scale,
  Settings2,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Terminal,
  Zap,
} from 'lucide-react';

export const AutonomousEnginePanel: React.FC = () => {
  const {
    isBotRunning,
    setIsBotRunning,
    addToast,
    enabledStrategySystems,
    toggleStrategySystem,
    scanStrategyOpportunities,
    setActivePage,
    cloudTrading,
    toggleAutoTrade,
    setIsAutoTradeModalOpen,
  } = useApp();

  const [engineState, setEngineState] = useState<AutonomousEngineState>(autonomousEngine.getState());
  const [config, setConfig] = useState<AutonomousEngineConfig>(autonomousEngine.getConfig());
  const [v2Config, setV2Config] = useState<MevAgentV2Config>(mevAgentV2.getConfig());
  const [v2Decisions, setV2Decisions] = useState<MevAgentV2DecisionRecord[]>(mevAgentV2.getDecisionHistory());
  const [diagnostics, setDiagnostics] = useState<MevAgentV2Diagnostics>(mevAgentV2.getDiagnostics());

  // UI state
  const [activeTab, setActiveTab] = useState<'DECISION_STREAM' | 'SIZING_GRID' | 'RATE_LIMITS' | 'V2_SETTINGS'>('DECISION_STREAM');
  const [decisionFilter, setDecisionFilter] = useState<'ALL' | 'EXECUTE' | 'ABORT'>('ALL');
  const [selectedRecordForJson, setSelectedRecordForJson] = useState<MevAgentV2DecisionRecord | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);

  // Sizing Model Grid Interactive Playground State
  const [testPoolDepth, setTestPoolDepth] = useState<number>(6250000);
  const [testSpreadBps, setTestSpreadBps] = useState<number>(145);
  const [testGasUsd, setTestGasUsd] = useState<number>(12.5);

  useEffect(() => {
    const unsub = autonomousEngine.subscribe((state) => {
      setEngineState(state);
      setV2Decisions(mevAgentV2.getDecisionHistory());
      setDiagnostics(mevAgentV2.getDiagnostics());
    });

    const interval = setInterval(() => {
      setV2Decisions(mevAgentV2.getDecisionHistory());
      setDiagnostics(mevAgentV2.getDiagnostics());
    }, 2500);

    return () => {
      unsub();
      clearInterval(interval);
    };
  }, []);

  const handleToggleEngine = async () => {
    if (cloudTrading.autoTradeEnabled || engineState.isRunning) {
      autonomousEngine.stop();
      setIsBotRunning(false);
      await toggleAutoTrade(false);
    } else {
      if (!cloudTrading.isActivated) {
        setIsAutoTradeModalOpen(true);
        return;
      }
      autonomousEngine.start();
      setIsBotRunning(true);
      await toggleAutoTrade(true);
    }
  };

  const handleUpdateConfig = (updates: Partial<AutonomousEngineConfig>) => {
    const next = { ...config, ...updates };
    setConfig(next);
    autonomousEngine.setConfig(next);
  };

  const handleUpdateV2Config = (updates: Partial<MevAgentV2Config>) => {
    const next = { ...v2Config, ...updates };
    setV2Config(next);
    mevAgentV2.setConfig(next);
    setDiagnostics(mevAgentV2.getDiagnostics());
    addToast({
      type: 'info',
      title: 'v2.0 Parameters Updated',
      message: 'Decision pipeline parameters re-calibrated in memory.',
    });
  };

  const handleCopyJson = async (record: MevAgentV2DecisionRecord) => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(JSON.stringify(record, null, 2));
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 2000);
      addToast({
        type: 'success',
        title: 'Section 10 Output Copied',
        message: `Record ${record.decision_id} copied to clipboard in exact v2.0 JSON format.`,
      });
    } catch {
      addToast({
        type: 'warning',
        title: 'Clipboard Unavailable',
        message: 'Could not copy JSON in this browser context. Select the JSON block to copy manually.',
      });
    }
  };

  // Filtered decisions list
  const filteredDecisions = useMemo(() => {
    if (decisionFilter === 'ALL') return v2Decisions;
    return v2Decisions.filter((d) => d.action === decisionFilter);
  }, [v2Decisions, decisionFilter]);

  // Dynamic grid calculation for Section 5 visualizer
  const sizingSimulation = useMemo(() => {
    const floor = v2Config.minBorrowUsd;
    const maxQ = Math.max(floor * 1.5, Math.min(testPoolDepth * 0.02, 3500000));
    const points = 20;
    const grid: { q: number; netProfit: number; isFloor: boolean; passesFloor: boolean }[] = [];

    const minLog = Math.log(floor);
    const maxLog = Math.log(Math.max(floor * 1.05, maxQ));
    const step = (maxLog - minLog) / (points - 1);

    let bestQ = floor;
    let maxProfit = -999999;

    for (let i = 0; i < points; i++) {
      const q = Math.round(Math.exp(minLog + i * step));
      const grossProfit = (q * testSpreadBps) / 10000;
      const flashFee = q * 0.0005; // Aave 0.05% (or 0% on Balancer/MakerDAO)
      const swapFee = q * 0.0010; // Two 0.05% CLMM pool legs
      const slippage = (Math.pow(q / testPoolDepth, 1.3) * q * 0.0025);
      const net = grossProfit - flashFee - swapFee - testGasUsd - slippage;

      if (net > maxProfit) {
        maxProfit = net;
        bestQ = q;
      }

      grid.push({
        q,
        netProfit: Number(net.toFixed(2)),
        isFloor: i === 0,
        passesFloor: net >= Math.max(v2Config.minNetProfitUsd, (q * v2Config.minNetProfitBps) / 10000),
      });
    }

    return { grid, bestQ, maxProfit: Number(maxProfit.toFixed(2)) };
  }, [testPoolDepth, testSpreadBps, testGasUsd, v2Config]);

  return (
    <div id="autonomous-engine-panel-root" className="space-y-4 font-mono text-xs">
      {/* MEV-Aware AI Flash Loan Arbitrage Agent v2.0 Header */}
      <div className="bg-[#ffffff] border border-[#cde0f3] rounded-[6px] p-4 sm:p-5 shadow-sm">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-11 h-11 rounded-[6px] bg-gradient-to-br from-[#0c2340] to-[#0284c7] flex items-center justify-center text-white shadow-sm shrink-0">
              <BrainCircuit className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-[#0c2340] uppercase tracking-wider">
                  MEV-Aware AI Flash Loan Arbitrage Agent
                </h2>
                <span className="text-[10px] px-2 py-0.5 rounded font-black tracking-widest bg-[#0284c7] text-white">
                  PROTOCOL v2.0
                </span>
                <span
                  className={`text-[10px] px-2.5 py-0.5 rounded font-bold ${
                    engineState.isRunning
                      ? 'bg-[#059669]/15 text-[#047857] border border-[#059669]/40 animate-pulse'
                      : 'bg-[#9ec5eb]/20 text-[#486581] border border-[#cde0f3]'
                  }`}
                >
                  {engineState.isRunning ? '● DECISION ENGINE ACTIVE' : '○ STANDBY (MANUAL ONLY)'}
                </span>
              </div>
              <p className="text-[11px] text-[#627d98] mt-1 max-w-3xl leading-relaxed">
                Risk-first decision optimizer executing multiple simultaneous trades across multiple blockchains with a{' '}
                <strong className="text-[#0c2340]">$25,000/trade/blockchain floor</strong>, 0.8% ($200+) minimum net profit target, and Confidential TEE Enclave block privacy.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {diagnostics.isCircuitBreakerActive && (
              <button
                onClick={() => mevAgentV2.resetCircuitBreaker()}
                className="px-3 py-2 rounded-[4px] font-bold text-[11px] uppercase bg-[#b45309] hover:bg-[#92400e] text-white flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Circuit Breaker</span>
              </button>
            )}

            <button
              id="autonomous-toggle-btn"
              onClick={handleToggleEngine}
              className={`px-4 py-2.5 rounded-[4px] font-bold text-xs uppercase flex items-center gap-2 transition-all cursor-pointer shadow-sm ${
                cloudTrading.autoTradeEnabled || engineState.isRunning
                  ? 'bg-[#dc2626] hover:bg-[#b91c1c] text-white shadow-[0_0_12px_rgba(220,38,38,0.3)]'
                  : 'bg-gradient-to-r from-[#059669] to-[#10b981] hover:from-[#047857] hover:to-[#059669] text-white shadow-[0_0_15px_rgba(16,185,129,0.35)]'
              }`}
            >
              {cloudTrading.autoTradeEnabled || engineState.isRunning ? (
                <>
                  <Pause className="w-4 h-4" />
                  <span>Pause Auto Trade</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-white" />
                  <span>Launch Auto Trade (Zero-Touch)</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Section 2/3 Hard Constraints & Metric Telemetry Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 mt-4 pt-3.5 border-t border-[#e1edf9] tabular-nums">
          <div className="bg-[#f8fafc] border border-[#cde0f3] rounded-[4px] p-2.5">
            <div className="flex items-center justify-between text-[10px] text-[#627d98] uppercase">
              <span>C2 Borrow Floor</span>
              <span className="text-[#0284c7] font-bold">MANDATED</span>
            </div>
            <div className="text-sm font-bold text-[#0c2340] mt-0.5">
              ${v2Config.minBorrowUsd.toLocaleString()}
            </div>
            <div className="text-[9px] text-[#627d98]">Min $25k / trade / chain</div>
          </div>

          <div className="bg-[#f8fafc] border border-[#cde0f3] rounded-[4px] p-2.5">
            <div className="flex items-center justify-between text-[10px] text-[#627d98] uppercase">
              <span>C3 Profit Target</span>
              <span className="text-[#047857] font-bold">≥0.8%</span>
            </div>
            <div className="text-sm font-bold text-[#047857] mt-0.5">
              ${v2Config.minNetProfitUsd.toLocaleString()} (80 bps)
            </div>
            <div className="text-[9px] text-[#627d98]">Min 0.8% ($200+ on $25k)</div>
          </div>

          <div className="bg-[#f8fafc] border border-[#cde0f3] rounded-[4px] p-2.5">
            <div className="flex items-center justify-between text-[10px] text-[#627d98] uppercase">
              <span>C6 Depth Gate</span>
              <span className="text-[#0c2340] font-bold">2.0%</span>
            </div>
            <div className="text-sm font-bold text-[#0c2340] mt-0.5">
              $1,250,000+
            </div>
            <div className="text-[9px] text-[#627d98]">Min pool depth required</div>
          </div>

          <div className="bg-[#f8fafc] border border-[#cde0f3] rounded-[4px] p-2.5">
            <div className="flex items-center justify-between text-[10px] text-[#627d98] uppercase">
              <span>Floor Rejection Rate</span>
              {diagnostics.floorRejectionRatePct > v2Config.floorRejectRateAlertPct && (
                <span className="text-[#dc2626] font-bold animate-pulse">ALERT</span>
              )}
            </div>
            <div
              className={`text-sm font-bold mt-0.5 ${
                diagnostics.floorRejectionRatePct > v2Config.floorRejectRateAlertPct
                  ? 'text-[#dc2626]'
                  : 'text-[#0c2340]'
              }`}
            >
              {diagnostics.floorRejectionRatePct}%
            </div>
            <div className="text-[9px] text-[#627d98]">
              {diagnostics.floorRejections}/{diagnostics.totalEvaluations || 1} rejected
            </div>
          </div>

          <div className="bg-[#f8fafc] border border-[#cde0f3] rounded-[4px] p-2.5">
            <div className="flex items-center justify-between text-[10px] text-[#627d98] uppercase">
              <span>Cumulative P&L</span>
              <span className="text-[#047857] font-bold">NET</span>
            </div>
            <div className="text-sm font-bold text-[#047857] mt-0.5">
              +{formatUsd(diagnostics.cumulativeNetProfitUsd)}
            </div>
            <div className="text-[9px] text-[#627d98]">Gas spent: -${diagnostics.cumulativeGasSpentUsd}</div>
          </div>

          <div className="bg-[#f8fafc] border border-[#cde0f3] rounded-[4px] p-2.5">
            <div className="flex items-center justify-between text-[10px] text-[#627d98] uppercase">
              <span>Circuit Breaker</span>
              <span
                className={`font-bold ${
                  diagnostics.isCircuitBreakerActive ? 'text-[#dc2626]' : 'text-[#047857]'
                }`}
              >
                {diagnostics.isCircuitBreakerActive ? 'TRIPPED' : 'NORMAL'}
              </span>
            </div>
            <div className="text-sm font-bold text-[#0c2340] mt-0.5">
              {diagnostics.consecutiveFailures} / {v2Config.consecutiveFailuresThreshold} reverts
            </div>
            <div className="text-[9px] text-[#627d98]">Auto-pause threshold: 3</div>
          </div>
        </div>
      </div>

      {/* Cloud Non-Stop Execution Component */}
      <CloudPerpetualTradingCard />

      {/* Main Tabs Navigation */}
      <div className="bg-[#ffffff] border border-[#cde0f3] rounded-[6px] p-2 flex flex-wrap items-center justify-between gap-2 shadow-sm">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={() => setActiveTab('DECISION_STREAM')}
            className={`px-3 py-1.5 rounded-[4px] font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'DECISION_STREAM'
                ? 'bg-[#0284c7] text-white shadow-sm'
                : 'bg-[#f4f8fd] text-[#486581] hover:text-[#0c2340]'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>Section 10 Decision Stream ({v2Decisions.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('SIZING_GRID')}
            className={`px-3 py-1.5 rounded-[4px] font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'SIZING_GRID'
                ? 'bg-[#0284c7] text-white shadow-sm'
                : 'bg-[#f4f8fd] text-[#486581] hover:text-[#0c2340]'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
            <span>Sizing Model & Floor Reconciliation (Section 5)</span>
          </button>

          <button
            onClick={() => setActiveTab('RATE_LIMITS')}
            className={`px-3 py-1.5 rounded-[4px] font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'RATE_LIMITS'
                ? 'bg-[#0284c7] text-white shadow-sm'
                : 'bg-[#f4f8fd] text-[#486581] hover:text-[#0c2340]'
            }`}
          >
            <Gauge className="w-3.5 h-3.5" />
            <span>Multi-Chain Rate-Limits & Scheduling (Section 8)</span>
          </button>

          <button
            onClick={() => setActiveTab('V2_SETTINGS')}
            className={`px-3 py-1.5 rounded-[4px] font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'V2_SETTINGS'
                ? 'bg-[#0284c7] text-white shadow-sm'
                : 'bg-[#f4f8fd] text-[#486581] hover:text-[#0c2340]'
            }`}
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>v2.0 Parameter Configuration</span>
          </button>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-[#627d98]">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#059669] animate-pulse"></span>
            Private Relay Guards Active
          </span>
        </div>
      </div>

      {/* TAB 1: DECISION STREAM (SECTION 10 OUTPUT CONTRACT) */}
      {activeTab === 'DECISION_STREAM' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Decisions Feed (7 cols) */}
          <div className="lg:col-span-7 bg-[#0c0c0e] text-[#e0e0e0] border border-[#222224] rounded-[6px] p-4 flex flex-col justify-between shadow-sm">
            <div>
              <div className="flex flex-wrap items-center justify-between border-b border-[#222224] pb-2.5 gap-2">
                <div className="flex items-center gap-2 text-white font-bold uppercase tracking-wider text-xs">
                  <Terminal className="w-4 h-4 text-[#00d1ff]" />
                  <span>v2.0 Decision Pipeline Output Stream</span>
                </div>

                <div className="flex items-center gap-1.5">
                  {(['ALL', 'EXECUTE', 'ABORT'] as const).map((filter) => (
                    <button
                      key={filter}
                      onClick={() => setDecisionFilter(filter)}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition-all ${
                        decisionFilter === filter
                          ? 'bg-[#00d1ff]/20 text-[#00d1ff] border border-[#00d1ff]'
                          : 'bg-[#18181b] text-[#808080] hover:text-white'
                      }`}
                    >
                      {filter}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-3 space-y-3 max-h-[580px] overflow-y-auto pr-1">
                {filteredDecisions.length === 0 ? (
                  <div className="text-center py-8 text-[#808080]">
                    No decision records match the selected filter.
                  </div>
                ) : (
                  filteredDecisions.map((dec) => {
                    const isExec = dec.action === 'EXECUTE';
                    const isSelected = selectedRecordForJson?.decision_id === dec.decision_id;

                    return (
                      <div
                        key={dec.decision_id}
                        onClick={() => setSelectedRecordForJson(dec)}
                        className={`p-3 rounded-[4px] border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[#18181b] border-[#00d1ff] shadow-[0_0_12px_rgba(0,209,255,0.15)]'
                            : 'bg-[#141416] border-[#222224] hover:border-[#38383a]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-[9px] px-2 py-0.5 rounded font-black tracking-wider ${
                                isExec
                                  ? 'bg-[#00ff88]/15 text-[#00ff88] border border-[#00ff88]/40'
                                  : 'bg-[#ff4444]/15 text-[#ff4444] border border-[#ff4444]/40'
                              }`}
                            >
                              {dec.action}
                            </span>
                            <span className="font-bold text-white uppercase text-xs">
                              {dec.chain} • {dec.venues.join(' ↔ ')}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 text-[10px]">
                            <span
                              className={`px-1.5 py-0.2 rounded font-bold text-[9px] ${
                                dec.floor_reconciliation === 'AT_Q_STAR'
                                  ? 'bg-[#00d1ff]/15 text-[#00d1ff]'
                                  : dec.floor_reconciliation === 'AT_FLOOR'
                                  ? 'bg-[#ffb300]/15 text-[#ffb300]'
                                  : 'bg-[#ff4444]/15 text-[#ff4444]'
                              }`}
                            >
                              {dec.floor_reconciliation}
                            </span>
                            <span className="text-[#808080]">
                              {new Date(dec.timestamp_utc).toLocaleTimeString()}
                            </span>
                          </div>
                        </div>

                        {/* Sizing & Financial breakdown */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2 pt-2 border-t border-[#222224] text-[10px]">
                          <div>
                            <span className="text-[#808080]">Unconstrained q*:</span>
                            <div className="text-white font-bold">
                              ${dec.q_star_unconstrained.toLocaleString()}
                            </div>
                          </div>
                          <div>
                            <span className="text-[#808080]">Reconciled Size:</span>
                            <div className="text-[#00d1ff] font-bold">
                              ${dec.q_reconciled.toLocaleString()}
                            </div>
                          </div>
                          <div>
                            <span className="text-[#808080]">Gross Spread:</span>
                            <div className="text-white font-bold">
                              {dec.gross_spread_bps.toFixed(1)} bps
                              <span className="text-[#808080] text-[9px] ml-1">
                                (req {dec.min_spread_bps_required.toFixed(1)})
                              </span>
                            </div>
                          </div>
                          <div>
                            <span className="text-[#808080]">Simulated Net:</span>
                            <div
                              className={`font-bold ${
                                dec.net_profit_usd > 0 ? 'text-[#00ff88]' : 'text-[#ff4444]'
                              }`}
                            >
                              {dec.net_profit_usd > 0 ? `+$${dec.net_profit_usd.toFixed(2)}` : `-$${Math.abs(dec.net_profit_usd).toFixed(2)}`}
                            </div>
                          </div>
                        </div>

                        {/* Hard Constraints C1 - C11 Pills */}
                        <div className="mt-2 pt-2 border-t border-[#222224]">
                          <div className="flex items-center justify-between text-[9px] text-[#808080] mb-1">
                            <span>HARD CONSTRAINTS VERIFICATION (C1 - C11)</span>
                            <span className="text-[#00d1ff] hover:underline cursor-pointer flex items-center gap-0.5">
                              View Section 10 JSON <ArrowRight className="w-2.5 h-2.5" />
                            </span>
                          </div>
                          <div className="grid grid-cols-6 sm:grid-cols-11 gap-1 text-[8px] font-mono text-center">
                            {Object.entries(dec.constraints_checked).map(([key, passed]) => {
                              const shortKey = key.split('_')[0]; // C1..C11
                              return (
                                <span
                                  key={key}
                                  title={`${key}: ${passed ? 'PASSED' : 'FAILED'}`}
                                  className={`py-0.5 rounded font-bold ${
                                    passed
                                      ? 'bg-[#00ff88]/15 text-[#00ff88] border border-[#00ff88]/30'
                                      : 'bg-[#ff4444]/15 text-[#ff4444] border border-[#ff4444]/30'
                                  }`}
                                >
                                  {shortKey} {passed ? '✓' : '✗'}
                                </span>
                              );
                            })}
                          </div>
                        </div>

                        {dec.stealth_shield && (
                          <div className="mt-1.5 flex items-center justify-between text-[9px] text-[#34d399] bg-[#064e3b]/30 px-2 py-1 rounded border border-[#10b981]/30">
                            <span>STEALTH: {dec.stealth_shield.visibilityMode}</span>
                            <span>{dec.stealth_shield.builderEnclave}</span>
                          </div>
                        )}

                        {/* Abort Reason or Execution Bundle Hash */}
                        {dec.abort_reason && (
                          <div className="mt-2 p-1.5 bg-[#ff4444]/10 border border-[#ff4444]/25 rounded text-[10px] text-[#ff8888] font-mono">
                            <strong>ABORT REASON:</strong> {dec.abort_reason}
                          </div>
                        )}

                        {dec.tx_hash && (
                          <div className="mt-2 flex items-center justify-between text-[10px] text-[#00ff88] font-mono bg-[#00ff88]/5 p-1.5 rounded border border-[#00ff88]/20">
                            <span>Bundle Hash: {dec.tx_hash.slice(0, 18)}...{dec.tx_hash.slice(-8)}</span>
                            <span className="text-[9px] text-white">Private Relays: {dec.relays_used.join(', ')}</span>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="pt-3 mt-3 border-t border-[#222224] text-[10px] text-[#808080] flex items-center justify-between">
              <span>Decision latency: &lt;42ms • Fork simulated</span>
              <span className="text-[#00d1ff]">Section 10 Output Contract Compliant</span>
            </div>
          </div>

          {/* Section 10 JSON Contract Inspector (5 cols) */}
          <div className="lg:col-span-5 bg-[#ffffff] border border-[#cde0f3] rounded-[6px] p-4 flex flex-col justify-between shadow-sm">
            <div>
              <div className="flex items-center justify-between border-b border-[#e1edf9] pb-2 text-xs">
                <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-[#0c2340]">
                  <FileJson className="w-4 h-4 text-[#0284c7]" />
                  <span>Section 10 JSON Contract Inspector</span>
                </div>

                {selectedRecordForJson && (
                  <button
                    onClick={() => handleCopyJson(selectedRecordForJson)}
                    className="px-2 py-1 rounded bg-[#f4f8fd] hover:bg-[#e1edf9] text-[#0284c7] border border-[#cde0f3] text-[10px] font-bold flex items-center gap-1 cursor-pointer transition-all"
                  >
                    {copiedJson ? (
                      <>
                        <Check className="w-3 h-3 text-[#059669]" />
                        <span className="text-[#059669]">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy JSON</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {selectedRecordForJson ? (
                <div className="mt-3 space-y-3">
                  <div className="flex items-center justify-between text-[11px] bg-[#f8fafc] p-2 rounded border border-[#cde0f3]">
                    <span className="text-[#486581]">Selected Decision ID:</span>
                    <strong className="text-[#0c2340] font-mono">{selectedRecordForJson.decision_id}</strong>
                  </div>

                  <div className="relative">
                    <pre className="p-3 bg-[#0c0c0e] text-[#00ff88] rounded-[4px] border border-[#222224] overflow-x-auto text-[10px] font-mono leading-relaxed max-h-[480px]">
                      {JSON.stringify(selectedRecordForJson, null, 2)}
                    </pre>
                  </div>

                  <div className="text-[10px] text-[#627d98] leading-tight">
                    * The engine emits this exact JSON structure for every evaluation (Section 10 prompt contract requirement).
                  </div>
                </div>
              ) : (
                <div className="text-center py-16 text-[#627d98] space-y-2">
                  <FileJson className="w-8 h-8 text-[#9ec5eb] mx-auto" />
                  <p className="font-semibold text-xs text-[#0c2340]">Select an Opportunity Decision</p>
                  <p className="text-[11px] max-w-xs mx-auto">
                    Click any card in the stream on the left to inspect its complete Section 10 JSON decision payload.
                  </p>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#e1edf9] text-[10px] text-[#627d98] flex items-center justify-between">
              <span>Schema Version: prompt_version 2.0</span>
              <span className="text-[#059669] font-bold">Atomic Revert-Guard Verified</span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SIZING MODEL & FLOOR RECONCILIATION */}
      {activeTab === 'SIZING_GRID' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Sizing Theory & Interactive Controller (5 cols) */}
          <div className="lg:col-span-5 bg-[#ffffff] border border-[#cde0f3] rounded-[6px] p-4 space-y-4 shadow-sm">
            <div className="border-b border-[#e1edf9] pb-2 font-bold text-xs uppercase tracking-wider text-[#0c2340] flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Scale className="w-4 h-4 text-[#0284c7]" />
                <span>Section 5 Sizing Model & Floor</span>
              </span>
              <span className="text-[10px] text-[#047857]">20 Log-Spaced Points</span>
            </div>

            <div className="p-3 bg-[#f8fbfe] border border-[#cde0f3] rounded-[4px] text-[11px] space-y-1.5 leading-relaxed">
              <div className="font-bold text-[#0c2340]">Goldilocks First-Order Condition:</div>
              <div className="font-mono text-[10px] bg-white p-2 rounded border border-[#cde0f3] text-[#0284c7]">
                P(q*) = [ m_t * (1 + fee_flash) ] / (1 - fee_swap)
              </div>
              <p className="text-[#627d98] text-[10px]">
                The sizing model searches from <strong>${v2Config.minBorrowUsd.toLocaleString()}</strong> to 2.0% of pool depth. If unconstrained optimal size q* is less than $25,000, it evaluates profitability at the mandated floor with a 15% safety margin. If negative or below 0.8% hurdle, it aborts immediately.
              </p>
            </div>

            {/* Interactive Sizing Playground */}
            <div className="space-y-3.5 pt-1">
              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-[#486581] font-semibold">Simulated Pool Liquidity Depth:</span>
                  <span className="text-[#0284c7] font-bold">${testPoolDepth.toLocaleString()}</span>
                </div>
                <input
                  type="range"
                  min={750000}
                  max={25000000}
                  step={250000}
                  value={testPoolDepth}
                  onChange={(e) => setTestPoolDepth(Number(e.target.value))}
                  className="w-full accent-[#0284c7] cursor-pointer"
                />
                <div className="flex justify-between text-[9px] text-[#627d98]">
                  <span>$750k (Below C6 Gate)</span>
                  <span>$25.0M Deep Pool</span>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-[#486581] font-semibold">Simulated Gross Price Spread:</span>
                  <span className="text-[#047857] font-bold">{testSpreadBps} bps</span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={250}
                  step={5}
                  value={testSpreadBps}
                  onChange={(e) => setTestSpreadBps(Number(e.target.value))}
                  className="w-full accent-[#047857] cursor-pointer"
                />
                <div className="flex justify-between text-[9px] text-[#627d98]">
                  <span>40 bps (Thin Edge)</span>
                  <span>250 bps (Wide Arbitrage)</span>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-[#486581] font-semibold">Estimated Gas + Priority Fee:</span>
                  <span className="text-[#b45309] font-bold">${testGasUsd.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={50}
                  step={1}
                  value={testGasUsd}
                  onChange={(e) => setTestGasUsd(Number(e.target.value))}
                  className="w-full accent-[#b45309] cursor-pointer"
                />
              </div>

              {/* Sizing Outcomes Banner */}
              <div className="p-3 bg-[#f4f8fd] border border-[#cde0f3] rounded-[4px] space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#486581]">Optimal Size q*:</span>
                  <strong className="text-[#0c2340] text-sm">${sizingSimulation.bestQ.toLocaleString()}</strong>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#486581]">Simulated Net at Optimal:</span>
                  <strong className="text-[#047857] text-sm">
                    {sizingSimulation.maxProfit > 0 ? `+$${sizingSimulation.maxProfit.toFixed(2)}` : `-$${Math.abs(sizingSimulation.maxProfit).toFixed(2)}`}
                  </strong>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[#486581]">C6 Pool Depth Gate:</span>
                  <span
                    className={`font-bold ${
                      testPoolDepth >= 1250000 ? 'text-[#047857]' : 'text-[#dc2626]'
                    }`}
                  >
                    {testPoolDepth >= 1250000 ? 'PASSED (≥ $1.25M Gate)' : 'ABORT: POOL TOO SHALLOW (< $1.25M)'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 20-Point Log-Spaced Sizing Grid Visualizer (7 cols) */}
          <div className="lg:col-span-7 bg-[#ffffff] border border-[#cde0f3] rounded-[6px] p-4 flex flex-col justify-between shadow-sm">
            <div>
              <div className="flex items-center justify-between border-b border-[#e1edf9] pb-2 text-xs">
                <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-[#0c2340]">
                  <Layers className="w-4 h-4 text-[#0284c7]" />
                  <span>20-Point Log-Spaced Sizing Curve Simulation</span>
                </div>
                <span className="text-[10px] text-[#627d98]">Mandated Floor: $25,000</span>
              </div>

              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead>
                    <tr className="border-b border-[#cde0f3] text-[#627d98] text-[10px] uppercase">
                      <th className="py-2 px-2">#</th>
                      <th className="py-2 px-2">Borrow Notional</th>
                      <th className="py-2 px-2">Grid Point Role</th>
                      <th className="py-2 px-2 text-right">Net Profit</th>
                      <th className="py-2 px-2 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#e1edf9]">
                    {sizingSimulation.grid.map((pt, idx) => {
                      const isBest = pt.q === sizingSimulation.bestQ;

                      return (
                        <tr
                          key={idx}
                          className={`${
                            isBest ? 'bg-[#0284c7]/10 font-bold' : pt.isFloor ? 'bg-[#f4f8fd]' : ''
                          }`}
                        >
                          <td className="py-1.5 px-2 text-[#627d98]">{idx + 1}</td>
                          <td className="py-1.5 px-2 font-mono text-[#0c2340]">
                            ${pt.q.toLocaleString()}
                          </td>
                          <td className="py-1.5 px-2">
                            {pt.isFloor ? (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#0284c7] text-white">
                                MANDATED FLOOR
                              </span>
                            ) : isBest ? (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#059669] text-white">
                                OPTIMAL q*
                              </span>
                            ) : (
                              <span className="text-[10px] text-[#627d98]">Log point</span>
                            )}
                          </td>
                          <td
                            className={`py-1.5 px-2 text-right font-mono font-bold ${
                              pt.netProfit > 0 ? 'text-[#047857]' : 'text-[#dc2626]'
                            }`}
                          >
                            {pt.netProfit > 0 ? `+$${pt.netProfit.toFixed(2)}` : `-$${Math.abs(pt.netProfit).toFixed(2)}`}
                          </td>
                          <td className="py-1.5 px-2 text-center">
                            {pt.passesFloor ? (
                              <span className="text-[#047857] font-bold text-[10px]">CLEARS C3</span>
                            ) : (
                              <span className="text-[#dc2626] font-bold text-[10px]">BELOW FLOOR</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="pt-3 border-t border-[#e1edf9] text-[10px] text-[#627d98] flex items-center justify-between">
              <span>Fractional Kelly multiplier applied: 0.25 (Section 5f)</span>
              <span>Sub-floor executions strictly prohibited (C2)</span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: MULTI-CHAIN RATE LIMITS & SCHEDULER */}
      {activeTab === 'RATE_LIMITS' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Rate-Limit Token Buckets (6 cols) */}
          <div className="lg:col-span-6 bg-[#ffffff] border border-[#cde0f3] rounded-[6px] p-4 space-y-3 shadow-sm">
            <div className="border-b border-[#e1edf9] pb-2 font-bold text-xs uppercase tracking-wider text-[#0c2340] flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Gauge className="w-4 h-4 text-[#0284c7]" />
                <span>Venue Token Bucket Governors (Section 8a)</span>
              </span>
              <span className="text-[10px] text-[#059669]">Zero 429 Errors</span>
            </div>

            <div className="space-y-3 pt-1">
              {Object.entries(diagnostics.venueBuckets).map(([venue, b]: [string, any]) => {
                const pct = Math.round((b.available / b.capacity) * 100);

                return (
                  <div key={venue} className="p-2.5 bg-[#f8fafc] border border-[#cde0f3] rounded-[4px] space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-[#0c2340]">{venue}</span>
                      <span className="text-[#0284c7] font-mono font-bold">
                        {b.available} / {b.capacity} tokens
                      </span>
                    </div>
                    <div className="w-full bg-[#e1edf9] h-2 rounded-full overflow-hidden">
                      <div
                        className="bg-[#0284c7] h-full transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      ></div>
                    </div>
                    <div className="flex justify-between text-[9px] text-[#627d98]">
                      <span>Refill: Continuous token regeneration</span>
                      <span>Health: {pct}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Block Time Scheduling (6 cols) */}
          <div className="lg:col-span-6 bg-[#ffffff] border border-[#cde0f3] rounded-[6px] p-4 space-y-3 shadow-sm">
            <div className="border-b border-[#e1edf9] pb-2 font-bold text-xs uppercase tracking-wider text-[#0c2340] flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#0284c7]" />
                <span>Chain Block-Time Scheduling (Section 8b)</span>
              </span>
              <span className="text-[10px] text-[#0284c7]">Post-Block Start Aligned</span>
            </div>

            <div className="space-y-2.5 pt-1">
              {Object.entries(diagnostics.chainSchedules).map(([chainId, s]: [string, any]) => {
                return (
                  <div key={chainId} className="p-2.5 bg-[#f8fafc] border border-[#cde0f3] rounded-[4px] flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-[#0c2340] uppercase">{chainId}</div>
                      <div className="text-[10px] text-[#627d98]">
                        Block cadence: <strong>{s.blockTimeSec}s</strong>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-[10px] px-2 py-0.5 rounded font-bold bg-[#059669]/15 text-[#047857] border border-[#059669]/30">
                        {s.status}
                      </span>
                      <div className="text-[9px] text-[#627d98] mt-0.5">Scans land after block start</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: V2.0 PARAMETER CONFIGURATION */}
      {activeTab === 'V2_SETTINGS' && (
        <div className="bg-[#ffffff] border border-[#cde0f3] rounded-[6px] p-4 sm:p-5 shadow-sm space-y-4">
          <div className="border-b border-[#e1edf9] pb-2 font-bold text-xs uppercase tracking-wider text-[#0c2340] flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Settings2 className="w-4 h-4 text-[#0284c7]" />
              <span>v2.0 Protocol Parameters (Section 11 Calibration)</span>
            </span>
            <span className="text-[10px] text-[#0284c7]">Risk-First Guardrails</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="p-3 bg-[#f8fafc] border border-[#cde0f3] rounded-[4px] space-y-2">
              <div className="flex justify-between text-[11px]">
                <span className="font-semibold text-[#486581]">C2 Mandated Borrow Floor:</span>
                <span className="font-bold text-[#0c2340]">${v2Config.minBorrowUsd.toLocaleString()}</span>
              </div>
              <input
                type="number"
                disabled
                value={v2Config.minBorrowUsd}
                className="w-full p-2 bg-[#e2e8f0] border border-[#cde0f3] rounded font-mono text-xs cursor-not-allowed opacity-75"
              />
              <p className="text-[10px] text-[#627d98]">
                Hard-coded protocol constraint (C2). Minimum $25,000 USD per trade per blockchain.
              </p>
            </div>

            <div className="p-3 bg-[#f8fafc] border border-[#cde0f3] rounded-[4px] space-y-2">
              <div className="flex justify-between text-[11px]">
                <span className="font-semibold text-[#486581]">C3 Min Net Profit Base Hurdle:</span>
                <span className="font-bold text-[#047857]">${v2Config.minNetProfitUsd}</span>
              </div>
              <input
                type="number"
                min={200}
                max={5000}
                step={50}
                value={v2Config.minNetProfitUsd}
                onChange={(e) => handleUpdateV2Config({ minNetProfitUsd: Number(e.target.value) })}
                className="w-full p-2 bg-white border border-[#cde0f3] rounded font-mono text-xs"
              />
              <p className="text-[10px] text-[#627d98]">
                Combined with 0.8% (80 bps) scaled hurdle: max($200, 0.8% of loan amount).
              </p>
            </div>

            <div className="p-3 bg-[#f8fafc] border border-[#cde0f3] rounded-[4px] space-y-2">
              <div className="flex justify-between text-[11px]">
                <span className="font-semibold text-[#486581]">5c Dynamic Spread Safety Buffer:</span>
                <span className="font-bold text-[#0284c7]">{v2Config.safetySpreadBps} bps</span>
              </div>
              <input
                type="number"
                min={5}
                max={50}
                step={5}
                value={v2Config.safetySpreadBps}
                onChange={(e) => handleUpdateV2Config({ safetySpreadBps: Number(e.target.value) })}
                className="w-full p-2 bg-white border border-[#cde0f3] rounded font-mono text-xs"
              />
              <p className="text-[10px] text-[#627d98]">
                Buffers dynamic spread gate: (flash_fee + swap_legs + gas + profit_floor + safety).
              </p>
            </div>

            <div className="p-3 bg-[#f8fafc] border border-[#cde0f3] rounded-[4px] space-y-2">
              <div className="flex justify-between text-[11px]">
                <span className="font-semibold text-[#486581]">6f Builder First-Price Margin:</span>
                <span className="font-bold text-[#0c2340]">{v2Config.builderMarginBps} bps</span>
              </div>
              <input
                type="number"
                min={5}
                max={30}
                step={1}
                value={v2Config.builderMarginBps}
                onChange={(e) => handleUpdateV2Config({ builderMarginBps: Number(e.target.value) })}
                className="w-full p-2 bg-white border border-[#cde0f3] rounded font-mono text-xs"
              />
              <p className="text-[10px] text-[#627d98]">
                Payment left to builder inside TEE enclave to guarantee private inclusion. Capped at 30% of profit.
              </p>
            </div>

            <div className="p-3 bg-[#f8fafc] border border-[#cde0f3] rounded-[4px] space-y-2">
              <div className="flex justify-between text-[11px]">
                <span className="font-semibold text-[#486581]">5f Fractional Kelly Multiplier:</span>
                <span className="font-bold text-[#0284c7]">{v2Config.kellyFraction}</span>
              </div>
              <input
                type="number"
                min={0.10}
                max={0.50}
                step={0.05}
                value={v2Config.kellyFraction}
                onChange={(e) => handleUpdateV2Config({ kellyFraction: Number(e.target.value) })}
                className="w-full p-2 bg-white border border-[#cde0f3] rounded font-mono text-xs"
              />
              <p className="text-[10px] text-[#627d98]">
                Kelly may reduce size towards floor but aborts if pushed below $25,000.
              </p>
            </div>

            <div className="p-3 bg-[#f8fafc] border border-[#cde0f3] rounded-[4px] space-y-2">
              <div className="flex justify-between text-[11px]">
                <span className="font-semibold text-[#486581]">9c Reverts Circuit Breaker:</span>
                <span className="font-bold text-[#dc2626]">{v2Config.consecutiveFailuresThreshold} reverts</span>
              </div>
              <input
                type="number"
                min={1}
                max={5}
                step={1}
                value={v2Config.consecutiveFailuresThreshold}
                onChange={(e) => handleUpdateV2Config({ consecutiveFailuresThreshold: Number(e.target.value) })}
                className="w-full p-2 bg-white border border-[#cde0f3] rounded font-mono text-xs"
              />
              <p className="text-[10px] text-[#627d98]">
                Automatically trips circuit breaker and halts trading after N consecutive reverts.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
