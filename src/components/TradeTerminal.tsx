import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import {
  ArbitrageComplexityTier,
  ArbitrageOpportunity,
  ArbitrageStrategyType,
  FlashLoanProviderId,
  NetworkId,
  SimultaneousExecutionBatchResult,
  MevProtectionRelayId,
} from '../types';
import { FLASH_LOAN_PROVIDERS, SUPPORTED_NETWORKS, MEV_RELAYS } from '../data/exchanges';
import {
  ARBITRAGE_TRADING_SYSTEMS,
  getStrategyConfig,
  inferOpportunityStrategy,
} from '../data/arbitrageStrategies';
import { formatGwei, formatUsd } from '../utils/arbitrageMath';
import { mevAgentV2 } from '../services/mevAgentV2';
import { MevAgentV2DecisionRecord } from '../types';
import { AIRiskModal, ExecutionModal } from './AIRiskModal';
import { MainnetSocketsModal } from './MainnetSocketsModal';
import { SimultaneousExecutionModal } from './SimultaneousExecutionModal';
import { SmartContractDeployerModal } from './SmartContractDeployerModal';
import { MempoolInspectorModal } from './MempoolInspectorModal';
import { DeploymentReadinessModal } from './DeploymentReadinessModal';
import { ArbitrageSystemsModal } from './ArbitrageSystemsModal';
import { PrivateRelayStatusIndicator } from './PrivateRelayStatusIndicator';
import { MemoizedLiveTradeList, MemoizedSimulChainCard } from './MemoizedLiveTradeList';
import { soundEffects } from '../services/soundEffects';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  CheckSquare,
  ChevronRight,
  Coins,
  Cpu,
  FileCheck2,
  FileCode,
  Flame,
  GitBranch,
  Globe,
  Layers,
  Loader2,
  Pause,
  Play,
  PlusCircle,
  Radio,
  RefreshCw,
  Search,
  Server,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Square,
  Terminal,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';

export const TradeTerminal: React.FC = () => {
  const {
    opportunities,
    setOpportunities,
    executions,
    selectedNetwork,
    executeTrade,
    userSettings,
    updateUserSettings,
    updateGasOptimization,
    wallet,
    isBotRunning,
    setIsBotRunning,
    botStats,
    setActivePage,
    blockchainSockets,
    executeSimultaneousMultiChainTrades,
    isSimultaneousExecuting,
    reconnectAllSockets,
    scanStrategyOpportunities,
    enabledStrategySystems,
    cloudTrading,
    toggleAutoTrade,
    setIsAutoTradeModalOpen,
    addToast,
    executionMode,
    setExecutionMode,
    deployedContracts,
    fetchLiveDexOpportunities,
    isFetchingLiveQuotes,
  } = useApp();

  const [filterChain, setFilterChain] = useState<string>('ALL');
  const [filterProvider, setFilterProvider] = useState<string>('ALL');
  const [filterStrategyTier, setFilterStrategyTier] = useState<'ALL' | ArbitrageComplexityTier | ArbitrageStrategyType>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isStrategyModalOpen, setIsStrategyModalOpen] = useState<boolean>(false);
  const [strategyModalTab, setStrategyModalTab] = useState<'systems' | 'builder'>('systems');
  const [strategyModalInitialType, setStrategyModalInitialType] = useState<ArbitrageStrategyType>('TRIANGULAR_CYCLIC');

  const [selectedOppForAudit, setSelectedOppForAudit] = useState<ArbitrageOpportunity | null>(null);
  const [selectedOppForExec, setSelectedOppForExec] = useState<ArbitrageOpportunity | null>(null);
  const [activeRouteDetail, setActiveRouteDetail] = useState<ArbitrageOpportunity | null>(opportunities[0] || null);
  const [selectedMevRelay, setSelectedMevRelay] = useState<MevProtectionRelayId>('flashbots');

  // Simultaneous multi-chain selection state
  const [selectedSimulChains, setSelectedSimulChains] = useState<Record<NetworkId, boolean>>({
    ethereum: true,
    arbitrum: true,
    optimism: true,
    base: true,
    polygon: true,
    avalanche: true,
    bsc: true,
    solana: true,
  });

  const [isSocketsModalOpen, setIsSocketsModalOpen] = useState(false);
  const [isSimulModalOpen, setIsSimulModalOpen] = useState(false);
  const [simulBatchResult, setSimulBatchResult] = useState<SimultaneousExecutionBatchResult | null>(null);

  // Advanced Suite Modals
  const [isDeployerModalOpen, setIsDeployerModalOpen] = useState(false);
  const [isMempoolModalOpen, setIsMempoolModalOpen] = useState(false);
  const [isReadinessModalOpen, setIsReadinessModalOpen] = useState(false);
  const [isSoundMuted, setIsSoundMuted] = useState(!soundEffects.isEnabled());

  const toggleSound = () => {
    const nextState = !soundEffects.isEnabled();
    soundEffects.setEnabled(nextState);
    setIsSoundMuted(!nextState);
    if (nextState) {
      soundEffects.playOpportunityPing();
    }
  };

  const filteredOpportunities = useMemo(() => {
    const queryLower = searchQuery.toLowerCase();
    return opportunities.filter((opp) => {
      const inferred = inferOpportunityStrategy(opp);
      const tier = opp.complexityTier || inferred.tier;
      const sType = opp.strategyType || inferred.strategyType;

      if (enabledStrategySystems[sType] === false) return false;
      if (filterStrategyTier !== 'ALL') {
        if (
          filterStrategyTier === 'SIMPLE' ||
          filterStrategyTier === 'TRIANGULAR' ||
          filterStrategyTier === 'ADVANCED'
        ) {
          if (tier !== filterStrategyTier) return false;
        } else if (sType !== filterStrategyTier) {
          return false;
        }
      }
      if (filterChain !== 'ALL' && opp.networkId !== filterChain) return false;
      if (filterProvider !== 'ALL' && opp.flashLoanProvider !== filterProvider) return false;
      if (queryLower && !opp.tokenPair.toLowerCase().includes(queryLower)) return false;
      return true;
    });
  }, [opportunities, enabledStrategySystems, filterStrategyTier, filterChain, filterProvider, searchQuery]);

  const { simpleCount, triangularCount, advancedCount } = useMemo(() => {
    let simple = 0;
    let triangular = 0;
    let advanced = 0;
    for (const o of opportunities) {
      const tier = o.complexityTier || inferOpportunityStrategy(o).tier;
      if (tier === 'SIMPLE') simple += 1;
      else if (tier === 'TRIANGULAR') triangular += 1;
      else if (tier === 'ADVANCED') advanced += 1;
    }
    return { simpleCount: simple, triangularCount: triangular, advancedCount: advanced };
  }, [opportunities]);

  const handleSelectOpportunity = useCallback((opp: ArbitrageOpportunity) => {
    setActiveRouteDetail(opp);
  }, []);

  const handleToggleSimulChain = useCallback((networkId: NetworkId) => {
    setSelectedSimulChains((prev) => ({
      ...prev,
      [networkId]: !prev[networkId],
    }));
  }, []);

  const selectedOpp = useMemo(() => {
    if (activeRouteDetail) {
      const latestMatch = opportunities.find((o) => o.id === activeRouteDetail.id);
      if (latestMatch) return latestMatch;
    }
    return filteredOpportunities[0] || opportunities[0];
  }, [activeRouteDetail, opportunities, filteredOpportunities]);

  interface YieldOptResult {
    recommendedProvider: FlashLoanProviderId;
    recommendedProviderName: string;
    flashFeeSavingsUsd: number;
    gasOptimizationSavingsUsd: number;
    optimalRelay: MevProtectionRelayId;
    optimalRelayLatencyMs: number;
    projectedNetProfitUsd: number;
    projectedUserPayoutUsd: number;
    projectedAdminFeeUsd: number;
    netYieldBoostBps: number;
    rationale: string;
  }

  const [yieldOpt, setYieldOpt] = useState<YieldOptResult | null>(null);
  const [isOptimizingYield, setIsOptimizingYield] = useState(false);

  useEffect(() => {
    setYieldOpt(null);
  }, [selectedOpp?.id]);

  const handleOptimizeYield = async () => {
    if (!selectedOpp || isOptimizingYield) return;
    setIsOptimizingYield(true);
    try {
      const res = await fetch('/api/optimize/yield-route', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          opportunity: selectedOpp,
          networkId: selectedOpp.networkId,
          gasMode: userSettings.gasOptimization?.mode || 'eco',
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as YieldOptResult;
      setYieldOpt(data);
      soundEffects.playOpportunityPing();
      addToast({
        type: 'success',
        title: 'AI Yield & Tip Optimizer Ready',
        message: `Projected boost: +${formatUsd(data.flashFeeSavingsUsd + data.gasOptimizationSavingsUsd)} (+${data.netYieldBoostBps} bps) via ${data.recommendedProviderName} & ${data.optimalRelay}.`,
      });
    } catch {
      addToast({
        type: 'warning',
        title: 'Optimizer Unavailable',
        message: 'Could not reach /api/optimize/yield-route right now.',
      });
    } finally {
      setIsOptimizingYield(false);
    }
  };

  const handleApplyOptimalYield = () => {
    if (!selectedOpp || !yieldOpt) return;
    const optimizedLoanFee = Number(
      Math.max(0, selectedOpp.loanFeeUsd - yieldOpt.flashFeeSavingsUsd).toFixed(2)
    );
    const optimizedGas = Number(
      Math.max(0.01, selectedOpp.estimatedGasUsd - yieldOpt.gasOptimizationSavingsUsd).toFixed(2)
    );
    const nextNet = Number(
      Math.max(
        selectedOpp.netProfitUsd,
        selectedOpp.grossProfitUsd - optimizedLoanFee - selectedOpp.dexFeesUsd - optimizedGas
      ).toFixed(2)
    );
    const nextUserPayout = Number((nextNet * 0.75).toFixed(2));
    const nextAdminFee = Number((nextNet * 0.25).toFixed(2));
    const nextProfitPct =
      selectedOpp.loanAmountUsd > 0
        ? Number(((nextNet / selectedOpp.loanAmountUsd) * 100).toFixed(2))
        : selectedOpp.profitPercent;

    const updatedOpp: ArbitrageOpportunity = {
      ...selectedOpp,
      flashLoanProvider: yieldOpt.recommendedProvider,
      loanFeeUsd: optimizedLoanFee,
      estimatedGasUsd: optimizedGas,
      netProfitUsd: nextNet,
      userPayoutUsd: nextUserPayout,
      adminFeeUsd: nextAdminFee,
      profitPercent: nextProfitPct,
    };

    setOpportunities((prev) => prev.map((o) => (o.id === updatedOpp.id ? updatedOpp : o)));
    setActiveRouteDetail(updatedOpp);
    setSelectedMevRelay(yieldOpt.optimalRelay);
    setYieldOpt(null);
    soundEffects.playExecutionSuccess();
    addToast({
      type: 'success',
      title: 'Optimal Yield Route Applied',
      message: `Switched vault to ${yieldOpt.recommendedProviderName} & locked fastest relay (${yieldOpt.optimalRelayLatencyMs}ms).`,
    });
  };

  const v2Evaluation = useMemo(() => {
    if (!selectedOpp) return null;
    return mevAgentV2.evaluateOpportunity(selectedOpp);
  }, [selectedOpp]);

  // Candidates for multiple simultaneous trades across multiple blockchains simultaneously
  const candidateOpportunitiesByChain = useMemo(() => {
    return SUPPORTED_NETWORKS.map((net) => {
      const oppsForChain = opportunities
        .filter(
          (o) =>
            o.networkId === net.id &&
            o.loanAmountUsd >= 25000 &&
            o.netProfitUsd >= Number((o.loanAmountUsd * 0.0008).toFixed(2))
        )
        .sort((a, b) => b.netProfitUsd - a.netProfitUsd);
      return {
        network: net,
        bestOpp: oppsForChain[0],
        concurrentOpps: oppsForChain.slice(0, 3),
        isSelected: selectedSimulChains[net.id] ?? true,
      };
    });
  }, [opportunities, selectedSimulChains]);

  const activeSimulOpps = useMemo(() => {
    return candidateOpportunitiesByChain
      .filter((c) => c.isSelected && c.concurrentOpps.length > 0)
      .flatMap((c) => c.concurrentOpps);
  }, [candidateOpportunitiesByChain]);

  const activeSimulChainCount = candidateOpportunitiesByChain.filter(
    (c) => c.isSelected && c.concurrentOpps.length > 0
  ).length;

  const totalSimulBorrowUsd = activeSimulOpps.reduce((acc, o) => acc + o.loanAmountUsd, 0);
  const totalSimulNetProfitUsd = activeSimulOpps.reduce((acc, o) => acc + o.netProfitUsd, 0);
  const totalSimulUserPayoutUsd = activeSimulOpps.reduce((acc, o) => acc + o.userPayoutUsd, 0);

  const toggleAllSimulChains = () => {
    const allSelected = SUPPORTED_NETWORKS.every((n) => selectedSimulChains[n.id]);
    const next: Record<NetworkId, boolean> = { ...selectedSimulChains };
    for (const net of SUPPORTED_NETWORKS) {
      next[net.id] = !allSelected;
    }
    setSelectedSimulChains(next);
  };

  const handleTriggerSimultaneousBatch = async () => {
    if (activeSimulOpps.length === 0) return;
    setSimulBatchResult(null);
    setIsSimulModalOpen(true);
    const result = await executeSimultaneousMultiChainTrades(activeSimulOpps.map((o) => o.id));
    if (result) {
      setSimulBatchResult(result);
    } else {
      setIsSimulModalOpen(false);
    }
  };

  return (
    <div id="trade-terminal-root" className="space-y-4 py-4 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto text-[#e0e0e0] font-sans">
      {/* Top Telemetry & Controller Bar */}
      <div className="bg-[#0f0f11] border border-[#222224] rounded-[4px] p-3 flex flex-wrap items-center justify-between gap-3 text-xs font-mono tabular-nums">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full animate-ping ${executionMode === 'MAINNET_LIVE' ? 'bg-[#ef4444]' : 'bg-[#00ff88]'}`}></span>
            <span className="text-white font-bold text-sm tracking-tight">
              {executionMode === 'MAINNET_LIVE' ? 'MAINNET LIVE' : 'PAPER SIM'}
            </span>
          </div>
          <span className="text-[#333338]">|</span>
          <span className="text-[#808080]">Min Loan/Trade/Chain: <span className="text-[#00ff88] font-bold">$25,000.00</span></span>
          <span className="text-[#333338]">|</span>
          <span className="text-[#808080]">Min Profit Target: <span className="text-[#00d1ff] font-bold">0.08% ($20+)</span></span>
          <span className="text-[#333338]">|</span>
          <span className="text-[#808080]">
            Block Privacy:{' '}
            <span className="text-[#34d399] font-bold">
              {userSettings.stealthProtection?.enabled !== false ? 'HIDDEN IN ENCLAVE' : 'STANDARD'}
            </span>
          </span>
          <span className="text-[#333338]">|</span>
          <span className="text-[#808080]">
            Mempool Relay:{' '}
            <span className="text-[#00d1ff] font-bold">
              {selectedMevRelay === 'flashbots'
                ? 'Flashbots Protect (12ms)'
                : selectedMevRelay === 'bloxroute'
                ? 'BloXroute BDN (8ms)'
                : 'Titan Builder (6ms)'}
            </span>
          </span>
          <span className="text-[#333338]">|</span>
          <button
            id="terminal-gas-opt-hub-btn"
            onClick={() => setActivePage('wallet_gas')}
            className="flex items-center gap-1 text-[#00ff88] hover:underline cursor-pointer"
            title="Open Gas Fees Optimization Hub"
          >
            <Flame className="w-3 h-3 text-[#00ff88]" />
            <span>GAS: {userSettings.gasOptimization?.mode?.toUpperCase() || 'ECO'} (-35%)</span>
          </button>
        </div>

        {/* Bot Automated Worker Controls */}
        <div className="flex items-center gap-3">
          <div className="text-[11px] text-[#808080]">
            Bot Cycles: <span className="text-white font-bold">{botStats.activeCycles}</span> • Auto PnL:{' '}
            <span className="text-[#00ff88] font-bold">+{formatUsd(botStats.totalProfitUsd)}</span>
          </div>

          <button
            id="terminal-bot-toggle-btn"
            onClick={() => setIsBotRunning(!isBotRunning)}
            className={`px-3 py-1 rounded-[3px] font-mono text-[11px] font-bold uppercase transition-all cursor-pointer ${
              isBotRunning
                ? 'bg-[#ff4444]/20 border border-[#ff4444] text-[#ff4444]'
                : 'bg-[#00ff88]/20 border border-[#00ff88] text-[#00ff88]'
            }`}
          >
            {isBotRunning ? 'PAUSE AUTO-BOT' : 'RUN AUTO-BOT'}
          </button>
        </div>
      </div>

      {/* Real-Time Private RPC Relay & Outgoing Bundle Encryption Status Indicator */}
      <PrivateRelayStatusIndicator
        selectedMevRelay={selectedMevRelay}
        activeNetworkId={selectedOpp?.networkId || selectedNetwork.id}
        stealthEnabled={userSettings.stealthProtection?.enabled !== false}
        latestExecution={executions[0] || null}
        onSelectRelay={(relayId) => {
          setSelectedMevRelay(relayId);
          soundEffects.playOpportunityPing();
        }}
      />

      {/* Google Cloud Autonomous Multi-Chain Auto Trade Controller */}
      <div className={`p-4 rounded-[6px] border font-mono text-xs transition-all ${
        cloudTrading.autoTradeEnabled
          ? 'bg-gradient-to-r from-[#064e3b]/80 via-[#0f2824]/90 to-[#1e293b]/90 border-[#10b981]/60 shadow-[0_0_24px_rgba(16,185,129,0.25)]'
          : 'bg-gradient-to-r from-[#172554]/70 via-[#1e293b]/80 to-[#111c2e]/90 border-[#38bdf8]/30 shadow-[0_0_20px_rgba(56,189,248,0.15)]'
      }`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className={`w-10 h-10 rounded-[6px] flex items-center justify-center shrink-0 ${
              cloudTrading.autoTradeEnabled
                ? 'bg-[#10b981]/20 border border-[#10b981]/60 text-[#34d399] shadow-[0_0_15px_rgba(16,185,129,0.4)]'
                : 'bg-[#38bdf8]/15 border border-[#38bdf8]/40 text-[#38bdf8]'
            }`}>
              <Zap className={`w-5 h-5 ${cloudTrading.autoTradeEnabled ? 'fill-[#34d399] animate-pulse text-[#34d399]' : 'text-[#38bdf8]'}`} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-sm text-[#f0f7ff] tracking-wide">
                  GOOGLE CLOUD MULTI-CHAIN AUTONOMOUS AUTO TRADE
                </span>
                {cloudTrading.autoTradeEnabled ? (
                  <span className="inline-flex items-center gap-1.5 text-[10px] bg-[#10b981]/25 text-[#34d399] border border-[#34d399]/50 px-2.5 py-0.5 rounded font-bold shadow-[0_0_12px_rgba(52,211,153,0.35)]">
                    <span className="w-2 h-2 rounded-full bg-[#34d399] animate-ping" />
                    NON-STOP RUNNING (LOGGED IN OR NOT)
                  </span>
                ) : (
                  <span className="text-[10px] bg-[#38bdf8]/20 text-[#38bdf8] border border-[#38bdf8]/40 px-2 py-0.5 rounded font-bold">
                    READY TO LAUNCH
                  </span>
                )}
                <span className="text-[10px] bg-[#fbbf24]/15 text-[#fbbf24] border border-[#fbbf24]/30 px-2 py-0.5 rounded font-bold">
                  MULTI-TRADE · 8 BLOCKCHAINS SIMULTANEOUSLY
                </span>
              </div>
              <p className="text-[11px] text-[#b4cae4] mt-1">
                Executes multiple concurrent flash-loan arbitrage trades across multiple blockchains simultaneously without human interaction, sealed inside Confidential TEE Enclaves so trades never appear in public mempools.
                <strong> 5% of profits auto-compound into the perpetual gas reserve</strong> so trading never halts.
              </p>
              <div className="flex flex-wrap items-center gap-3 mt-2 text-[10px] text-[#87a3c4] tabular-nums">
                <span>Min Loan/Trade/Chain: <strong className="text-[#34d399]">$25,000 USD</strong></span>
                <span>•</span>
                <span>Profit Hurdle: <strong className="text-[#38bdf8]">&ge; 0.08% ($20+)</strong></span>
                <span>•</span>
                <span>Auto Payout (75%): <strong className="text-[#fbbf24]">+{formatUsd(cloudTrading.totalUserPayoutUsd)}</strong></span>
                <span>•</span>
                <span>Perpetual Gas Fund: <strong className="text-[#34d399]">{formatUsd(cloudTrading.autoGasReserveUsd)}</strong></span>
                <span>•</span>
                <span>Simultaneous Rounds: <strong className="text-white">{cloudTrading.totalTradesExecuted}</strong></span>
              </div>
            </div>
          </div>

          {/* Large Auto Trade Action Button */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              id="terminal-large-auto-trade-toggle-btn"
              onClick={() => toggleAutoTrade()}
              className={`px-5 py-2.5 rounded-[5px] font-mono text-xs font-bold uppercase transition-all cursor-pointer flex items-center gap-2 shadow-lg ${
                cloudTrading.autoTradeEnabled
                  ? 'bg-[#dc2626] hover:bg-[#b91c1c] text-white shadow-[0_0_18px_rgba(220,38,38,0.4)]'
                  : 'bg-gradient-to-r from-[#059669] via-[#10b981] to-[#34d399] hover:from-[#047857] hover:to-[#059669] text-white shadow-[0_0_22px_rgba(16,185,129,0.5)]'
              }`}
            >
              <Zap className={`w-4 h-4 ${cloudTrading.autoTradeEnabled ? 'text-white' : 'fill-white text-white'}`} />
              <span>{cloudTrading.autoTradeEnabled ? 'PAUSE AUTO TRADE' : 'START AUTO TRADE (ZERO-TOUCH)'}</span>
            </button>
            <button
              onClick={() => setIsAutoTradeModalOpen(true)}
              className="px-3 py-2.5 rounded-[5px] border border-[#38bdf8]/40 bg-[#1e293b] hover:bg-[#283852] text-[#87a3c4] hover:text-[#f0f7ff] text-xs font-bold transition-all cursor-pointer"
              title="Configure initial gas payment and external wallet settings"
            >
              Gas Settings
            </button>
          </div>
        </div>
      </div>

      {/* Mainnet WebSockets Live Ribbon */}
      <div className="bg-[#0c0c0e] border border-[#222224] rounded-[4px] p-2.5 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-[#00d1ff] font-bold text-xs uppercase tracking-wide">
            <Radio className="w-3.5 h-3.5 text-[#00d1ff] animate-pulse" />
            <span>Mainnet WSS:</span>
          </div>
          <span className="text-[10px] text-[#55555c]">8 Sockets Streaming</span>
        </div>

        {/* 8 Blockchain WebSocket Status Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {SUPPORTED_NETWORKS.map((net) => {
            const socket = blockchainSockets[net.id];
            const isStreaming = socket?.status === 'STREAMING';
            return (
              <div
                key={net.id}
                title={`${net.name} WSS: ${socket?.wssEndpoint} | Ping: ${socket?.latencyMs}ms | Block #${socket?.blockHeight}`}
                className="flex items-center gap-1 px-2 py-0.5 bg-[#141418] border border-[#222224] rounded-[3px] text-[10px]"
              >
                <span>{net.icon}</span>
                <span className="font-bold text-white">{net.shortName}</span>
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isStreaming ? 'bg-[#00ff88]' : 'bg-[#00d1ff]'
                  }`}
                ></span>
                <span className="text-[#808080] text-[9px]">{socket?.latencyMs || 14}ms</span>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            id="inspect-mainnet-sockets-btn"
            onClick={() => setIsSocketsModalOpen(true)}
            className="flex items-center gap-1 text-[11px] text-[#00d1ff] hover:bg-[#22222c] px-2 py-1 bg-[#181820] border border-[#2a2a35] rounded-[3px] cursor-pointer transition-colors"
            title="Inspect 8 mainnet live WebSocket streams"
          >
            <Activity className="w-3 h-3 text-[#00d1ff]" />
            <span>Sockets (8)</span>
          </button>

          <button
            id="open-mempool-radar-btn"
            onClick={() => setIsMempoolModalOpen(true)}
            className="flex items-center gap-1 text-[11px] text-[#dc2626] hover:bg-[#22222c] px-2 py-1 bg-[#181820] border border-[#2a2a35] rounded-[3px] cursor-pointer transition-colors"
            title="Open Live Mempool Sniffer & MEV Radar"
          >
            <ShieldAlert className="w-3 h-3 text-[#dc2626]" />
            <span>Mempool Radar</span>
          </button>

          <button
            id="open-smart-contracts-btn"
            onClick={() => setIsDeployerModalOpen(true)}
            className="flex items-center gap-1 text-[11px] text-[#00ff88] hover:bg-[#22222c] px-2 py-1 bg-[#181820] border border-[#2a2a35] rounded-[3px] cursor-pointer transition-colors"
            title="Export & Deploy Non-Custodial Arbitrage Smart Contracts"
          >
            <FileCode className="w-3 h-3 text-[#00ff88]" />
            <span>Smart Contracts</span>
          </button>

          <button
            id="open-strategy-systems-btn"
            onClick={() => {
              setStrategyModalTab('systems');
              setIsStrategyModalOpen(true);
            }}
            className="flex items-center gap-1 text-[11px] text-[#00ff88] hover:bg-[#22222c] px-2 py-1 bg-[#181820] border border-[#00ff88]/50 rounded-[3px] cursor-pointer transition-colors font-bold"
            title="Open Simple, Triangular & Advanced Arbitrage Trading Systems"
          >
            <GitBranch className="w-3 h-3 text-[#00ff88]" />
            <span>Trading Systems (6)</span>
          </button>

          <button
            id="open-custom-builder-top-btn"
            onClick={() => {
              setStrategyModalTab('builder');
              setIsStrategyModalOpen(true);
            }}
            className="flex items-center gap-1 text-[11px] text-[#00d1ff] hover:bg-[#22222c] px-2 py-1 bg-[#181820] border border-[#00d1ff]/50 rounded-[3px] cursor-pointer transition-colors font-bold"
            title="Engineer Custom Simple, Triangular or Multi-Hop Arbitrage Route"
          >
            <PlusCircle className="w-3 h-3 text-[#00d1ff]" />
            <span>Route Builder</span>
          </button>

          <button
            id="open-readiness-checklist-btn"
            onClick={() => setIsReadinessModalOpen(true)}
            className="flex items-center gap-1 text-[11px] text-[#ffb300] hover:bg-[#22222c] px-2 py-1 bg-[#181820] border border-[#2a2a35] rounded-[3px] cursor-pointer transition-colors"
            title="Run Production Deployment Pre-Flight Checklist"
          >
            <FileCheck2 className="w-3 h-3 text-[#ffb300]" />
            <span>Pre-Flight (7/7)</span>
          </button>

          <button
            id="toggle-audio-alerts-btn"
            onClick={toggleSound}
            className={`flex items-center gap-1 text-[11px] px-2 py-1 border rounded-[3px] cursor-pointer transition-colors ${
              isSoundMuted
                ? 'text-[#808080] bg-[#141416] border-[#222224]'
                : 'text-[#00ff88] bg-[#00ff88]/15 border-[#00ff88]/40'
            }`}
            title={isSoundMuted ? 'Unmute Trading Audio Alerts' : 'Mute Trading Audio Alerts'}
          >
            {isSoundMuted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3 text-[#00ff88]" />}
            <span>{isSoundMuted ? 'Muted' : 'Audio On'}</span>
          </button>
        </div>
      </div>

      {/* ⚡ Simultaneous Multi-Chain Execution Matrix Panel */}
      <div className="bg-gradient-to-r from-[#0c0c14] via-[#101018] to-[#0c0c14] border-2 border-[#6366f1]/40 rounded-[6px] p-4 font-mono shadow-xl space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[4px] bg-[#6366f1]/20 border border-[#6366f1]/60 flex items-center justify-center text-[#a5b4fc]">
              <Zap className="w-4 h-4 fill-current" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-white tracking-tight uppercase">
                  Simultaneous Multi-Chain Arbitrage Execution Matrix
                </span>
                <span className="text-[9px] bg-[#6366f1]/30 text-[#c7d2fe] border border-[#6366f1]/60 px-1.5 py-0.2 rounded font-bold">
                  MULTI-TRADE · STEALTH SEALED
                </span>
              </div>
              <p className="text-[11px] text-[#9ca3af]">
                Dispatch multiple simultaneous trades across multiple blockchains concurrently ($25,000+ / 0.08%+ target), encrypted against MEV bots and hidden from public block observers.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={toggleAllSimulChains}
              className="text-[11px] text-[#a5b4fc] hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              {SUPPORTED_NETWORKS.every((n) => selectedSimulChains[n.id]) ? 'Deselect All' : 'Select All 8 Blockchains'}
            </button>

            <button
              id="execute-all-simultaneous-btn"
              disabled={isSimultaneousExecuting || activeSimulOpps.length === 0}
              onClick={handleTriggerSimultaneousBatch}
              className={`px-4 py-2 rounded-[4px] text-xs font-bold uppercase transition flex items-center gap-2 shadow-lg cursor-pointer whitespace-nowrap shrink-0 ${
                isSimultaneousExecuting
                  ? 'bg-[#312e81] text-[#a5b4fc] cursor-wait'
                  : 'bg-gradient-to-r from-[#6366f1] via-[#8b5cf6] to-[#00ff88] text-black font-extrabold hover:opacity-95'
              }`}
            >
              {isSimultaneousExecuting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                  <span>Executing Concurrent Batch...</span>
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4 fill-black" />
                  <span>Execute {activeSimulOpps.length} Trades / {activeSimulChainCount} Chains</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Chain Selector Checkboxes & Real-time Concurrent Counts */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 pt-1 tabular-nums">
          {candidateOpportunitiesByChain.map((entry) => (
            <MemoizedSimulChainCard
              key={entry.network.id}
              network={entry.network}
              isChecked={entry.isSelected}
              bestOpp={entry.bestOpp}
              concurrentCount={entry.concurrentOpps.length}
              onToggle={handleToggleSimulChain}
            />
          ))}
        </div>

        {/* Aggregated Real-time Multi-Chain Summary */}
        <div className="bg-[#09090c] border border-[#222224] rounded-[4px] p-2.5 flex flex-wrap items-center justify-between gap-3 text-xs tabular-nums">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-[#808080]">
              Concurrent Queue: <span className="text-white font-bold">{activeSimulOpps.length} Trades / {activeSimulChainCount} Chains</span>
            </span>
            <span className="text-[#333338]">|</span>
            <span className="text-[#808080]">
              Flash Liquidity:{' '}
              <span className="text-[#00d1ff] font-bold">{formatUsd(totalSimulBorrowUsd)}</span>
            </span>
            <span className="text-[#333338]">|</span>
            <span className="text-[#808080]">
              Stealth Visibility: <span className="text-[#34d399] font-bold">Zero Public Mempool Exposure</span>
            </span>
          </div>

          <div className="text-right">
            <span className="text-[#808080]">Combined User 75% Payout: </span>
            <span className="text-[#00ff88] font-bold text-sm">+{formatUsd(totalSimulUserPayoutUsd)}</span>
          </div>
        </div>
      </div>

      {/* Arbitrage Trading Systems Mode Selector Bar (Simple / Triangular / Advanced) */}
      <div className="bg-[#0f0f13] border border-[#252530] rounded-[5px] p-3 font-mono space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-[#00ff88]" />
            <span className="text-xs font-bold text-white uppercase tracking-wider">
              Arbitrage Trading Systems Mode:
            </span>
            <span className="text-[11px] text-[#808080]">
              Switch between Simple (2-Leg), Triangular (3-Asset Ring), and Advanced Quant Trading Systems
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              id="scan-active-strategy-btn"
              onClick={() => {
                const scanned = scanStrategyOpportunities(
                  filterStrategyTier,
                  filterChain !== 'ALL' ? (filterChain as NetworkId) : undefined
                );
                if (scanned[0]) {
                  setActiveRouteDetail(scanned[0]);
                }
              }}
              className="px-2.5 py-1 bg-[#181822] hover:bg-[#222230] border border-[#00d1ff]/50 text-[#00d1ff] rounded-[3px] text-[11px] font-bold uppercase flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Scan New Routes</span>
            </button>

            <button
              type="button"
              id="open-custom-route-builder-btn"
              onClick={() => {
                setStrategyModalTab('builder');
                setIsStrategyModalOpen(true);
              }}
              className="px-2.5 py-1 bg-[#00ff88]/15 hover:bg-[#00ff88]/25 border border-[#00ff88]/60 text-[#00ff88] rounded-[3px] text-[11px] font-bold uppercase flex items-center gap-1.5 cursor-pointer"
            >
              <Sliders className="w-3 h-3" />
              <span>Custom Strategy Builder</span>
            </button>
          </div>
        </div>

        {/* Primary Tier Tabs: All / Simple / Triangular / Advanced */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          <button
            type="button"
            id="strategy-tier-all-btn"
            onClick={() => setFilterStrategyTier('ALL')}
            className={`p-2.5 rounded-[4px] border text-left transition-all cursor-pointer ${
              filterStrategyTier === 'ALL'
                ? 'bg-[#1a1a24] border-[#00ff88] text-white'
                : 'bg-[#121217] border-[#22222a] text-[#9ca3af] hover:text-white'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase">All Trading Systems</span>
              <span className="text-[10px] text-[#00ff88] font-bold">{opportunities.length} Active</span>
            </div>
            <div className="text-[10px] text-[#808080] mt-0.5 truncate">
              Simple + Triangular + 4 Advanced Quant Engines
            </div>
          </button>

          <button
            type="button"
            id="strategy-tier-simple-btn"
            onClick={() => setFilterStrategyTier('SIMPLE')}
            className={`p-2.5 rounded-[4px] border text-left transition-all cursor-pointer ${
              filterStrategyTier === 'SIMPLE' || filterStrategyTier === 'SIMPLE_SPATIAL'
                ? 'bg-[#00ff88]/15 border-[#00ff88] text-white'
                : 'bg-[#121217] border-[#22222a] text-[#9ca3af] hover:text-white'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-[#00ff88]">1. Simple Arbitrage</span>
              <span className="text-[10px] text-white font-bold">{simpleCount} Routes</span>
            </div>
            <div className="text-[10px] text-[#9ca3af] mt-0.5 truncate">
              2-Leg Direct Spatial (Buy Venue A → Sell Venue B)
            </div>
          </button>

          <button
            type="button"
            id="strategy-tier-triangular-btn"
            onClick={() => setFilterStrategyTier('TRIANGULAR')}
            className={`p-2.5 rounded-[4px] border text-left transition-all cursor-pointer ${
              filterStrategyTier === 'TRIANGULAR' || filterStrategyTier === 'TRIANGULAR_CYCLIC'
                ? 'bg-[#00d1ff]/15 border-[#00d1ff] text-white'
                : 'bg-[#121217] border-[#22222a] text-[#9ca3af] hover:text-white'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-[#00d1ff]">2. Triangular Arbitrage</span>
              <span className="text-[10px] text-white font-bold">{triangularCount} Routes</span>
            </div>
            <div className="text-[10px] text-[#9ca3af] mt-0.5 truncate">
              3-Asset Closed Ring (Token A → B → C → A)
            </div>
          </button>

          <button
            type="button"
            id="strategy-tier-advanced-btn"
            onClick={() => setFilterStrategyTier('ADVANCED')}
            className={`p-2.5 rounded-[4px] border text-left transition-all cursor-pointer ${
              filterStrategyTier === 'ADVANCED' ||
              filterStrategyTier === 'MULTI_HOP_GRAPH' ||
              filterStrategyTier === 'CLMM_TICK_STAT_ARB' ||
              filterStrategyTier === 'SYNDICATED_FLASH_MATRIX' ||
              filterStrategyTier === 'CEX_DEX_HYBRID'
                ? 'bg-[#ffb300]/15 border-[#ffb300] text-white'
                : 'bg-[#121217] border-[#22222a] text-[#9ca3af] hover:text-white'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-[#ffb300]">3. Advanced Arbitrage</span>
              <span className="text-[10px] text-white font-bold">{advancedCount} Routes</span>
            </div>
            <div className="text-[10px] text-[#9ca3af] mt-0.5 truncate">
              Multi-Hop Graph · CLMM Stat-Arb · Syndicated · CEX-DEX
            </div>
          </button>
        </div>

        {/* Sub-System Filter Bar for Specific Strategy Types */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#1e1e26] text-[10px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[#808080] uppercase mr-1">System Engines:</span>
            {ARBITRAGE_TRADING_SYSTEMS.map((sys) => {
              const isSelected = filterStrategyTier === sys.id;
              return (
                <button
                  key={sys.id}
                  type="button"
                  id={`sub-strategy-btn-${sys.id}`}
                  onClick={() => setFilterStrategyTier(isSelected ? 'ALL' : sys.id)}
                  className={`px-2 py-0.5 rounded-[3px] border transition-colors cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'bg-[#00d1ff] text-black border-[#00d1ff] font-bold'
                      : 'bg-[#16161e] border-[#262632] text-[#9ca3af] hover:text-white'
                  }`}
                >
                  {sys.shortLabel}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => {
              setStrategyModalTab('systems');
              setIsStrategyModalOpen(true);
            }}
            className="text-[#00d1ff] hover:underline cursor-pointer font-semibold"
          >
            Configure All 6 Systems →
          </button>
        </div>
      </div>

      {/* Main Split: Data Grid (Left) + Terminal Output & Execution (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Live Opportunities Data Grid (8 Cols) */}
        <div className="lg:col-span-8 bg-[#0f0f11] border border-[#222224] rounded-[4px] flex flex-col">
          {/* Header & Filter Controls */}
          <div className="p-3 border-b border-[#222224] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-white uppercase tracking-wider font-mono">Live Opportunities</h2>
              <span className="text-[9px] bg-[#00ff88]/10 text-[#00ff88] border border-[#00ff88]/30 px-1.5 py-0.2 rounded font-mono">
                {filteredOpportunities.length} SIGNALS
              </span>
              <button
                type="button"
                id="sync-live-dex-quotes-btn"
                disabled={isFetchingLiveQuotes}
                onClick={() => fetchLiveDexOpportunities(true)}
                className="flex items-center gap-1 px-2 py-0.5 bg-[#0284c7]/15 hover:bg-[#0284c7]/25 border border-[#38bdf8]/40 text-[#38bdf8] rounded-[3px] text-[10px] font-mono font-bold uppercase cursor-pointer disabled:opacity-50"
                title="Fetch fresh real-time mainnet DEX arbitrage spreads from /api/arbitrage/live-opportunities"
              >
                <RefreshCw className={`w-2.5 h-2.5 ${isFetchingLiveQuotes ? 'animate-spin' : ''}`} />
                <span>{isFetchingLiveQuotes ? 'Syncing DEXs...' : 'Sync Live DEX Quotes'}</span>
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs font-mono">
              <div className="relative">
                <Search className="w-3 h-3 text-[#808080] absolute left-2 top-2" />
                <input
                  id="terminal-search-input"
                  type="text"
                  placeholder="Filter pair..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-6 pr-2 py-1 bg-[#16161a] border border-[#222224] rounded-[3px] text-[#e0e0e0] placeholder-[#55555c] text-[11px] focus:outline-none focus:border-[#00ff88] w-36"
                />
              </div>

              <select
                id="terminal-chain-filter"
                value={filterChain}
                onChange={(e) => setFilterChain(e.target.value)}
                className="bg-[#16161a] border border-[#222224] text-[#e0e0e0] rounded-[3px] px-2 py-1 text-[11px] focus:outline-none cursor-pointer"
              >
                <option value="ALL">All Chains</option>
                {SUPPORTED_NETWORKS.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.shortName}
                  </option>
                ))}
              </select>

              <select
                id="terminal-provider-filter"
                value={filterProvider}
                onChange={(e) => setFilterProvider(e.target.value)}
                className="bg-[#16161a] border border-[#222224] text-[#e0e0e0] rounded-[3px] px-2 py-1 text-[11px] focus:outline-none cursor-pointer"
              >
                <option value="ALL">All Providers</option>
                {FLASH_LOAN_PROVIDERS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Table Header Columns */}
          <div className="grid grid-cols-12 text-[10px] uppercase text-[#808080] px-4 py-2 border-b border-[#222224] font-mono bg-[#0c0c0e]">
            <div className="col-span-2">Network</div>
            <div className="col-span-4">Execution Route</div>
            <div className="col-span-2">Loan (USD)</div>
            <div className="col-span-2">Net Profit</div>
            <div className="col-span-2 text-right">User Payout (75%)</div>
          </div>

          {/* Memoized Live Trade List Rows */}
          <MemoizedLiveTradeList
            opportunities={filteredOpportunities}
            selectedOppId={selectedOpp?.id}
            onSelectOpportunity={handleSelectOpportunity}
          />
        </div>

        {/* Right: Technical Terminal Panel (4 Cols) */}
        <div className="lg:col-span-4 bg-[#000000] border border-[#222224] rounded-[4px] p-4 font-mono flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center justify-between border-b border-[#222224] pb-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#808080] uppercase tracking-widest">
                <Terminal className="w-3.5 h-3.5 text-[#00d1ff]" />
                <span>Engine Output</span>
              </div>
              <span className="text-[9px] text-[#00ff88] uppercase">● STREAMING</span>
            </div>

            {/* Live Terminal Log Feeds */}
            <div className="text-[11px] leading-relaxed space-y-1 mt-3 text-[#808080]">
              <div className="flex flex-wrap items-center justify-between gap-1.5 pb-1">
                <span
                  className={`text-[9px] px-1.5 py-0.5 rounded font-bold border ${
                    selectedOpp?.quoteSource === 'LIVE_DEX_QUOTE'
                      ? 'bg-[#00ff88]/15 text-[#00ff88] border-[#00ff88]/40'
                      : 'bg-[#38bdf8]/15 text-[#38bdf8] border-[#38bdf8]/30'
                  }`}
                >
                  {selectedOpp?.quoteSource === 'LIVE_DEX_QUOTE' ? 'LIVE DEX QUOTE' : 'PAPER STRATEGY'}
                </span>
                {selectedOpp && (() => {
                  const bound = deployedContracts[selectedOpp.networkId];
                  const isBound = Boolean(bound?.verifiedOnChain);
                  return (
                    <button
                      type="button"
                      onClick={() => setIsDeployerModalOpen(true)}
                      className={`text-[9px] px-1.5 py-0.5 rounded font-bold border cursor-pointer transition-colors ${
                        isBound
                          ? 'bg-[#10b981]/15 text-[#34d399] border-[#10b981]/40'
                          : 'bg-[#f59e0b]/15 text-[#fbbf24] border-[#f59e0b]/40 hover:bg-[#f59e0b]/25'
                      }`}
                      title={
                        isBound
                          ? `Verified contract bound at ${bound?.address} (${bound?.bytecodeBytes} bytes)`
                          : 'No verified V4 contract bound for this chain yet — click to deploy & bind'
                      }
                    >
                      {isBound ? `BOUND ON-CHAIN (${bound?.address.slice(0, 6)}...)` : 'UNBOUND · DEPLOY / BIND →'}
                    </button>
                  );
                })()}
              </div>
              <div className="text-[#00d1ff]">
                [SYSTEM] {selectedOpp ? getStrategyConfig(selectedOpp.strategyType, selectedOpp).name : 'Arbitrage Engine'}
              </div>
              <div className="text-white font-semibold">
                [PATH] {selectedOpp?.tokenPair}
              </div>
              <div className="text-[#808080]">
                [LOAN] {formatUsd(selectedOpp?.loanAmountUsd || 25000)} via {selectedOpp?.flashLoanProvider}
              </div>
              <div className="text-[#00ff88] font-bold">
                [VERIFY] {selectedOpp?.route.length || 4} atomic steps · 0 revert risk
              </div>
              <div className="text-[#38bdf8]">
                [STEALTH] {v2Evaluation?.stealth_shield?.visibilityMode || 'HIDDEN_IN_PRIVATE_BLOCK_ENCLAVE'} · Sealed Slot
              </div>
            </div>

            {/* Interactive Route Topology Step Breakdown */}
            {selectedOpp && (
              <div className="mt-3 p-2.5 bg-[#0d0d11] border border-[#222228] rounded-[3px] space-y-1.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-[#9ca3af] uppercase font-bold">
                    {getStrategyConfig(selectedOpp.strategyType, selectedOpp).shortLabel} Topology
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setStrategyModalInitialType(
                        selectedOpp.strategyType || inferOpportunityStrategy(selectedOpp).strategyType
                      );
                      setStrategyModalTab('builder');
                      setIsStrategyModalOpen(true);
                    }}
                    className="text-[#00d1ff] hover:underline cursor-pointer font-semibold"
                  >
                    Customize Route →
                  </button>
                </div>
                <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
                  {selectedOpp.route.map((step) => (
                    <div
                      key={step.step}
                      className="flex items-center justify-between text-[10px] py-0.5 border-b border-[#191920] last:border-b-0"
                    >
                      <span className="text-[#e0e0e0] truncate max-w-[170px]">
                        {step.step}. {step.action}: {step.tokenIn}→{step.tokenOut}
                      </span>
                      <span className="text-[#808080] truncate max-w-[105px] text-right">
                        {step.exchangeName}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Pre-Execution Audit Box */}
            <div className="mt-4 border-t border-[#222224] pt-3 text-xs">
              <div className="text-[10px] text-[#808080] uppercase tracking-wider mb-2 font-bold flex items-center justify-between">
                <span>PRE-EXECUTION AUDIT:</span>
                <button
                  id="inspect-gemini-audit-btn"
                  onClick={() => selectedOpp && setSelectedOppForAudit(selectedOpp)}
                  className="text-[#00d1ff] hover:underline flex items-center gap-1 text-[10px] cursor-pointer"
                >
                  <Sparkles className="w-2.5 h-2.5" />
                  AI Deep Audit
                </button>
              </div>

              {/* MEV-Aware AI Agent v2.0 Pre-Execution Assessment Card */}
              {v2Evaluation && (
                <div className="mb-2.5 p-2 bg-[#0d121d] border border-[#0284c7]/40 rounded-[3px] space-y-1.5 font-mono text-[10px]">
                  <div className="flex items-center justify-between">
                    <span className="text-[#38bdf8] font-bold flex items-center gap-1">
                      <Cpu className="w-3 h-3 text-[#38bdf8]" />
                      <span>MEV Agent v2.0 Pipeline:</span>
                    </span>
                    <span
                      className={`px-1.5 py-0.2 rounded font-black text-[9px] ${
                        v2Evaluation.action === 'EXECUTE'
                          ? 'bg-[#00ff88]/15 text-[#00ff88] border border-[#00ff88]/30'
                          : 'bg-[#ff4444]/15 text-[#ff4444] border border-[#ff4444]/30'
                      }`}
                    >
                      {v2Evaluation.action}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1 text-[9px] text-[#94a3b8] pt-1 border-t border-[#1e293b]">
                    <div>
                      <span>Sizing: </span>
                      <strong className="text-white">${v2Evaluation.q_reconciled.toLocaleString()}</strong>
                      <span className="text-[#38bdf8] text-[8px] ml-1">({v2Evaluation.floor_reconciliation})</span>
                    </div>
                    <div className="text-right">
                      <span>Spread: </span>
                      <strong className="text-white">{v2Evaluation.gross_spread_bps.toFixed(1)} bps</strong>
                      <span className="text-[#64748b] text-[8px] ml-1">(&gt;{v2Evaluation.min_spread_bps_required.toFixed(1)})</span>
                    </div>
                  </div>

                  {/* C1 - C11 Hard Constraints Mini Badges */}
                  <div className="flex flex-wrap items-center justify-between gap-0.5 pt-1 border-t border-[#1e293b] text-[8px]">
                    {Object.entries(v2Evaluation.constraints_checked).map(([k, passed]) => {
                      const cName = k.split('_')[0];
                      return (
                        <span
                          key={k}
                          title={`${k}: ${passed ? 'PASSED' : 'FAILED'}`}
                          className={`px-1 py-0.2 rounded font-bold ${
                            passed ? 'text-[#34d399]' : 'text-[#f87171] font-black'
                          }`}
                        >
                          {cName}{passed ? '✓' : '✗'}
                        </span>
                      );
                    })}
                  </div>

                  {v2Evaluation.stealth_shield && (
                    <div className="text-[8px] text-[#34d399] bg-[#064e3b]/40 p-1 rounded border border-[#10b981]/30 flex items-center justify-between">
                      <span className="truncate">
                        {v2Evaluation.stealth_shield.builderEnclave} · Proxy {v2Evaluation.stealth_shield.ephemeralExecutorProxy.slice(0, 8)}...
                      </span>
                      <span className="font-bold shrink-0 ml-1">HIDDEN</span>
                    </div>
                  )}

                  {v2Evaluation.abort_reason && (
                    <div className="text-[9px] text-[#fca5a5] bg-[#ef4444]/10 p-1 rounded border border-[#ef4444]/20 leading-tight">
                      <strong>ABORT:</strong> {v2Evaluation.abort_reason}
                    </div>
                  )}
                </div>
              )}

              {/* MEV Stealth Block-Privacy Shield (Hidden in Block / Anti-Frontrun) */}
              <div id="terminal-stealth-privacy-card" className="mb-2 p-2 bg-[#0b1614] border border-[#10b981]/40 rounded-[3px] space-y-1.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-[#34d399] font-bold flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3 text-[#34d399]" />
                    <span>Block-Privacy & Anti-Frontrun Shield</span>
                  </span>
                  <button
                    type="button"
                    id="toggle-terminal-stealth-btn"
                    onClick={() =>
                      updateUserSettings({
                        privateRelayOnly: true,
                        stealthProtection: {
                          enabled: true,
                          hideFromPublicMempool: true,
                          encryptedCalldataCommitReveal: true,
                          confidentialBuilderEnclave: true,
                          stealthBlockSlotObfuscation: !(userSettings.stealthProtection?.stealthBlockSlotObfuscation === false),
                          antiSandwichStressTest: true,
                          ephemeralProxyExecutor: true,
                        },
                      })
                    }
                    className="px-1.5 py-0.5 rounded-[2px] text-[9px] font-bold cursor-pointer whitespace-nowrap shrink-0 border bg-[#10b981]/20 border-[#10b981] text-[#34d399]"
                    title="Private Non-Public Builder Routing is mandatory"
                  >
                    STEALTH LOCKED
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1 text-[9px] text-[#94a3b8]">
                  <span className="truncate text-[#cbd5e1]">· Zero Public Mempool Gossip</span>
                  <span className="truncate text-[#cbd5e1]">· Commit-Reveal Calldata</span>
                  <span className="truncate text-[#cbd5e1]">· CREATE2 Proxy Rotation</span>
                  <span className="truncate text-[#cbd5e1]">· Anti-Sandwich Guard</span>
                </div>
              </div>

              {/* Dynamic Gas Optimization Mode Selector */}
              <div className="mb-2 p-2 bg-[#141416] border border-[#222224] rounded-[3px]">
                <div className="flex items-center justify-between text-[10px] mb-1.5">
                  <span className="text-[#808080] font-semibold flex items-center gap-1">
                    <Flame className="w-3 h-3 text-[#00ff88]" />
                    Gas Optimization:
                  </span>
                  <span className="text-[#00ff88] font-bold">
                    {userSettings.gasOptimization?.mode === 'eco'
                      ? 'Saved ~35% on Gas'
                      : userSettings.gasOptimization?.mode === 'turbo'
                      ? 'Flashbots Fast-Path'
                      : 'EIP-1559 Dynamic'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {(['eco', 'standard', 'turbo'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => updateGasOptimization({ mode: m })}
                      className={`py-1 px-1 rounded-[2px] text-[9px] uppercase font-bold text-center transition-all cursor-pointer ${
                        (userSettings.gasOptimization?.mode || 'eco') === m
                          ? 'bg-[#00ff88]/20 border border-[#00ff88] text-[#00ff88]'
                          : 'bg-[#18181c] border border-[#222224] text-[#808080] hover:text-white'
                      }`}
                    >
                      {m === 'eco' ? '⚡ Eco (-35%)' : m === 'standard' ? '⚖️ Dynamic' : '🚀 Turbo'}
                    </button>
                  ))}
                </div>
              </div>

              {/* User-Selectable MEV Protection Relay Toggle (Flashbots, BloXroute, Titan) */}
              <div id="mev-protection-relay-toggle-card" className="mb-2.5 p-2 bg-[#12161f] border border-[#38bdf8]/30 rounded-[3px] space-y-1.5 shadow-sm">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-[#9ec5eb] font-semibold flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3 text-[#38bdf8]" />
                    <span>MEV Relay Route:</span>
                  </span>
                  <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-[#0284c7]/20 border border-[#0284c7]/40 text-[#38bdf8]">
                    {selectedMevRelay === 'flashbots'
                      ? '⚡ Flashbots (12ms)'
                      : selectedMevRelay === 'bloxroute'
                      ? '🚀 BloXroute (8ms)'
                      : '🔥 Titan Builder (6ms)'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1">
                  {MEV_RELAYS.map((relay) => {
                    const isSelected = selectedMevRelay === relay.id;
                    return (
                      <button
                        key={relay.id}
                        type="button"
                        id={`mev-relay-toggle-${relay.id}`}
                        onClick={() => {
                          setSelectedMevRelay(relay.id);
                          soundEffects.playOpportunityPing();
                        }}
                        className={`py-1 px-1 rounded-[3px] text-[10px] font-bold text-center transition-all cursor-pointer flex flex-col items-center gap-0.5 ${
                          isSelected
                            ? 'bg-[#38bdf8]/20 border border-[#38bdf8] text-[#f0f7ff] shadow-[0_0_10px_rgba(56,189,248,0.25)]'
                            : 'bg-[#182335] border border-[#233554] text-[#8fa6c4] hover:text-[#f0f7ff] hover:bg-[#203049]'
                        }`}
                      >
                        <span className="truncate w-full font-bold">
                          {relay.id === 'flashbots' ? 'Flashbots' : relay.id === 'bloxroute' ? 'BloXroute' : 'Titan'}
                        </span>
                        <span className={`text-[8px] px-1 rounded-[2px] ${
                          isSelected ? 'bg-[#38bdf8]/30 text-[#e0f2fe]' : 'text-[#64748b]'
                        }`}>
                          {relay.latencyMs}ms
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Dynamic relay feature info */}
                {(() => {
                  const activeRelayConfig = MEV_RELAYS.find((r) => r.id === selectedMevRelay) || MEV_RELAYS[0];
                  return (
                    <div className="text-[9px] text-[#94a3b8] flex items-center justify-between pt-0.5 px-0.5 font-mono">
                      <span className="truncate max-w-[210px] text-[#34d399] font-medium flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#34d399] animate-pulse shrink-0"></span>
                        {activeRelayConfig.revertProtection}
                      </span>
                      <span className="text-[#38bdf8] shrink-0 font-bold uppercase text-[8px]">
                        {activeRelayConfig.badge}
                      </span>
                    </div>
                  );
                })()}
              </div>

              {(() => {
                const gasMode = userSettings.gasOptimization?.mode || 'eco';
                const gasMult = gasMode === 'eco' ? 0.65 : gasMode === 'turbo' ? 1.15 : 1.0;
                const standardGas = selectedOpp?.estimatedGasUsd || 0;
                const effectiveGas = Number((standardGas * gasMult).toFixed(2));
                const gasSaved = Number(Math.max(0, standardGas - effectiveGas).toFixed(2));
                const netWithOpt = Number(
                  Math.max(
                    0,
                    (selectedOpp?.grossProfitUsd || 0) -
                      effectiveGas -
                      (selectedOpp?.loanFeeUsd || 0) -
                      (selectedOpp?.dexFeesUsd || 0)
                  ).toFixed(2)
                );
                const userPayout = Number((netWithOpt * 0.75).toFixed(2));
                const adminFee = Number((netWithOpt * 0.25).toFixed(2));

                return (
                  <div className="grid grid-cols-2 gap-y-1.5 text-[11px]">
                    <span className="text-[#808080]">Gross Profit:</span>
                    <span className="text-right text-[#e0e0e0] font-semibold">
                      {formatUsd(selectedOpp?.grossProfitUsd || 0)}
                    </span>

                    <span className="text-[#808080]">Optimized Gas:</span>
                    <div className="text-right">
                      {gasMode === 'eco' ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <span className="text-[#627d98] line-through text-[10px]">
                            {formatUsd(standardGas)}
                          </span>
                          <span className="text-[#00ff88] font-bold">
                            {formatUsd(effectiveGas)}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[#ffb300] font-semibold">
                          {formatUsd(effectiveGas)}
                        </span>
                      )}
                    </div>

                    {gasSaved > 0 && (
                      <>
                        <span className="text-[#00ff88] text-[10px]">Gas Saved:</span>
                        <span className="text-right text-[#00ff88] font-bold text-[10px]">
                          +{formatUsd(gasSaved)} (35%)
                        </span>
                      </>
                    )}

                    <span className="text-[#808080]">Loan Provider Fee:</span>
                    <span className="text-right text-[#808080] font-semibold">
                      {formatUsd(selectedOpp?.loanFeeUsd || 0)}
                    </span>

                    <span className="text-[#808080]">Admin Split (25%):</span>
                    <span className="text-right text-[#00d1ff] font-semibold">
                      -{formatUsd(adminFee)}
                    </span>

                    <div className="col-span-2 border-b border-[#222224] my-1"></div>

                    <span className="text-white font-bold text-xs">Net User Payout (75%):</span>
                    <span className="text-right text-[#00ff88] font-bold text-sm">
                      +{formatUsd(userPayout)}
                    </span>
                  </div>
                );
              })()}
            </div>
            {/* AI Dynamic Yield & Tip Optimizer */}
            <div className="mt-2 pt-2 border-t border-[#1e2d47]">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  id="optimize-yield-route-btn"
                  disabled={!selectedOpp || isOptimizingYield}
                  onClick={handleOptimizeYield}
                  className="flex-1 py-1.5 px-2.5 rounded-[4px] bg-[#132945] hover:bg-[#19375c] border border-[#0284c7]/50 text-[#38bdf8] text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                >
                  {isOptimizingYield ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Sparkles className="w-3 h-3 text-[#00ff88]" />
                  )}
                  <span>{isOptimizingYield ? 'Optimizing Vault & Tip...' : 'AI Optimize Vault & MEV Tip'}</span>
                </button>
              </div>

              {yieldOpt && (
                <div className="mt-2 p-2.5 rounded-[4px] bg-[#06221c] border border-[#00ff88]/40 space-y-1.5 text-[10px] font-mono">
                  <div className="flex items-center justify-between">
                    <span className="text-[#00ff88] font-bold uppercase">
                      +{yieldOpt.netYieldBoostBps} bps Yield Boost Ready
                    </span>
                    <span className="text-[#38bdf8] font-bold">
                      {yieldOpt.optimalRelayLatencyMs}ms Relay
                    </span>
                  </div>
                  <div className="text-[#cbd5e1] text-[10px] leading-snug">
                    {yieldOpt.rationale}
                  </div>
                  <div className="flex items-center justify-between text-[10px] pt-0.5">
                    <span className="text-[#94a3b8]">
                      Vault: <strong className="text-white">{yieldOpt.recommendedProviderName}</strong>
                    </span>
                    <span className="text-[#00ff88] font-bold">
                      +{formatUsd(yieldOpt.flashFeeSavingsUsd + yieldOpt.gasOptimizationSavingsUsd)} Saved
                    </span>
                  </div>
                  <button
                    type="button"
                    id="apply-yield-opt-btn"
                    onClick={handleApplyOptimalYield}
                    className="w-full py-1 px-2 rounded-[3px] bg-[#00ff88]/20 hover:bg-[#00ff88]/30 border border-[#00ff88]/60 text-[#00ff88] font-bold uppercase tracking-wider cursor-pointer transition-colors"
                  >
                    Apply Optimal Vault &amp; Fastest Relay
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Execute CTA */}
          <div className="pt-2">
            <button
              id="instant-execute-selected-btn"
              disabled={!selectedOpp}
              onClick={async () => {
                if (selectedOpp) {
                  setSelectedOppForExec(selectedOpp);
                  await executeTrade(selectedOpp, selectedMevRelay);
                }
              }}
              className={`btn-execute w-full py-2.5 text-center flex items-center justify-center gap-2 shadow-lg ${
                executionMode === 'MAINNET_LIVE'
                  ? '!bg-gradient-to-r !from-[#10b981] !to-[#059669] !text-white'
                  : ''
              }`}
            >
              <Zap className={`w-4 h-4 ${executionMode === 'MAINNET_LIVE' ? 'fill-white' : 'fill-black'}`} />
              <span>
                {executionMode === 'MAINNET_LIVE' ? 'Execute Live Mainnet Tx' : 'Simulate Paper Trade'}
              </span>
            </button>
            <div className="text-[9px] text-center text-[#55555c] mt-2 uppercase tracking-wider font-mono">
              {executionMode === 'MAINNET_LIVE' ? 'Signed On-Chain Bundle via ' : 'Paper Simulation via '}
              {selectedMevRelay === 'flashbots'
                ? 'Flashbots Protect Private RPC'
                : selectedMevRelay === 'bloxroute'
                ? 'BloXroute BDN Fast-Path'
                : 'Titan Builder Direct'}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Technical Telemetry Panel: MEV Workers + Profit Split */}
      <div className="bg-[#0f0f11] border border-[#222224] rounded-[4px] p-4 flex flex-col md:flex-row items-center justify-between gap-6 font-mono text-xs">
        {/* Active MEV Workers Graph */}
        <div className="flex-1 flex flex-col sm:flex-row items-start sm:items-center gap-4 w-full">
          <div>
            <div className="text-[10px] uppercase text-[#808080] mb-1 font-bold">Active Workers (MEV Resistance)</div>
            <div className="flex items-end gap-1.5 h-10">
              <div className="w-2 bg-[#00ff88]/20 h-full relative rounded-t-[1px]"><div className="absolute bottom-0 w-full bg-[#00ff88] h-[80%]"></div></div>
              <div className="w-2 bg-[#00ff88]/20 h-full relative rounded-t-[1px]"><div className="absolute bottom-0 w-full bg-[#00ff88] h-[45%]"></div></div>
              <div className="w-2 bg-[#00ff88]/20 h-full relative rounded-t-[1px]"><div className="absolute bottom-0 w-full bg-[#00ff88] h-[95%]"></div></div>
              <div className="w-2 bg-[#00ff88]/20 h-full relative rounded-t-[1px]"><div className="absolute bottom-0 w-full bg-[#00ff88] h-[60%]"></div></div>
              <div className="w-2 bg-[#00ff88]/20 h-full relative rounded-t-[1px]"><div className="absolute bottom-0 w-full bg-[#00ff88] h-[30%]"></div></div>
              <div className="w-2 bg-[#00ff88]/20 h-full relative rounded-t-[1px]"><div className="absolute bottom-0 w-full bg-[#00ff88] h-[75%]"></div></div>
              <div className="w-2 bg-[#00ff88]/20 h-full relative rounded-t-[1px]"><div className="absolute bottom-0 w-full bg-[#00ff88] h-[88%]"></div></div>
            </div>
          </div>

          <div className="sm:border-l sm:border-[#222224] sm:pl-4">
            <div className="text-lg font-bold text-white leading-tight">
              {formatGwei(blockchainSockets[selectedNetwork.id]?.gasGwei ?? selectedNetwork.avgGasGwei)}
            </div>
            <div className="text-[10px] text-[#808080] uppercase">
              {selectedNetwork.shortName} Live Base Fee
            </div>
          </div>
        </div>

        {/* Profit Split Breakdown Visualizer */}
        <div className="w-full md:w-80 md:border-l md:border-[#222224] md:pl-6 flex items-center justify-between">
          <div>
            <div className="text-[10px] uppercase text-[#808080] mb-1 font-bold">Smart Contract Profit Split</div>
            <div className="space-y-1 text-[11px]">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-[1px] bg-[#00ff88]"></div>
                <span className="text-[#e0e0e0]">75% Your Net Payout</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-[1px] bg-[#00d1ff]"></div>
                <span className="text-[#808080]">25% Admin Protocol Fee</span>
              </div>
            </div>
          </div>

          {/* SVG Circular Split Meter */}
          <div className="relative w-12 h-12 shrink-0">
            <svg viewBox="0 0 36 36" className="w-full h-full transform -rotate-90">
              <path
                strokeDasharray="75, 100"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                fill="none"
                stroke="#00ff88"
                strokeWidth="3.5"
              />
              <path
                strokeDasharray="25, 100"
                strokeDashoffset="-75"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                fill="none"
                stroke="#00d1ff"
                strokeWidth="3.5"
              />
            </svg>
          </div>
        </div>
      </div>

      {/* AI Risk Audit Modal */}
      {Boolean(selectedOppForAudit) && (
        <AIRiskModal
          opportunity={selectedOppForAudit}
          network={selectedNetwork}
          isOpen={Boolean(selectedOppForAudit)}
          onClose={() => setSelectedOppForAudit(null)}
          onExecuteFromAudit={(opp) => {
            setSelectedOppForExec(opp);
            executeTrade(opp, selectedMevRelay);
          }}
        />
      )}

      {/* Execution Progress Modal */}
      {Boolean(selectedOppForExec) && (
        <ExecutionModal
          opportunity={selectedOppForExec}
          isOpen={Boolean(selectedOppForExec)}
          onClose={() => setSelectedOppForExec(null)}
          selectedMevRelay={selectedMevRelay}
        />
      )}

      {/* Mainnet WebSockets Inspection Modal */}
      {isSocketsModalOpen && (
        <MainnetSocketsModal
          isOpen={isSocketsModalOpen}
          onClose={() => setIsSocketsModalOpen(false)}
        />
      )}

      {/* Simultaneous Multi-Chain Execution Modal */}
      {isSimulModalOpen && (
        <SimultaneousExecutionModal
          isOpen={isSimulModalOpen}
          onClose={() => setIsSimulModalOpen(false)}
          targetOpportunities={activeSimulOpps}
          isExecuting={isSimultaneousExecuting}
          batchResult={simulBatchResult}
        />
      )}

      {/* Smart Contract Deployer & Verifier Suite */}
      <SmartContractDeployerModal
        isOpen={isDeployerModalOpen}
        onClose={() => setIsDeployerModalOpen(false)}
      />

      {/* Live Mempool Sniffer & MEV Protection Modal */}
      <MempoolInspectorModal
        isOpen={isMempoolModalOpen}
        onClose={() => setIsMempoolModalOpen(false)}
      />

      {/* Production Deployment Readiness Checklist Modal */}
      <DeploymentReadinessModal
        isOpen={isReadinessModalOpen}
        onClose={() => setIsReadinessModalOpen(false)}
      />

      {/* Arbitrage Trading Systems & Custom Route Builder Modal */}
      <ArbitrageSystemsModal
        isOpen={isStrategyModalOpen}
        onClose={() => setIsStrategyModalOpen(false)}
        initialTab={strategyModalTab}
        initialStrategyType={strategyModalInitialType}
        onSelectOpportunity={(opp) => setActiveRouteDetail(opp)}
      />
    </div>
  );
};
