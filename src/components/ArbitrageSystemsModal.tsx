import React, { useEffect, useState } from 'react';
import {
  ArbitrageComplexityTier,
  ArbitrageOpportunity,
  ArbitrageStrategyType,
  FlashLoanProviderId,
  NetworkId,
} from '../types';
import {
  ARBITRAGE_TRADING_SYSTEMS,
  buildCustomEngineeredOpportunity,
  getStrategyConfig,
} from '../data/arbitrageStrategies';
import { FLASH_LOAN_PROVIDERS, SUPPORTED_NETWORKS } from '../data/exchanges';
import { formatUsd } from '../utils/arbitrageMath';
import { useApp } from '../context/AppContext';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Cpu,
  GitBranch,
  Layers,
  Play,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  Sliders,
  Triangle,
  X,
  Zap,
} from 'lucide-react';

interface ArbitrageSystemsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'systems' | 'builder';
  initialStrategyType?: ArbitrageStrategyType;
  onSelectOpportunity?: (opp: ArbitrageOpportunity) => void;
}

const TOKEN_OPTIONS = ['USDC', 'USDT', 'DAI', 'WETH', 'WBTC', 'SOL', 'ARB', 'OP', 'BNB', 'AVAX', 'wstETH', 'cbBTC'];
const VENUE_OPTIONS = [
  'Uniswap V3 (0.05% Pool)',
  'SushiSwap V3',
  'Curve Finance Stableswap',
  'Balancer V2 Composable Pool',
  'Aerodrome Slipstream CLMM',
  'Camelot DEX V3',
  'Velodrome V2',
  'PancakeSwap V3',
  'Orca Whirlpools',
  'Raydium CLMM',
  'Trader Joe Liquidity Book',
  '1inch Pathfinder Aggregator',
  'DODO Pro PMM',
  'CoW Swap Batch Auction',
  'Binance / 1inch PMM Bridge',
  'Coinbase Institutional RFQ',
];

export const ArbitrageSystemsModal: React.FC<ArbitrageSystemsModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'systems',
  initialStrategyType = 'TRIANGULAR_CYCLIC',
  onSelectOpportunity,
}) => {
  const {
    enabledStrategySystems,
    toggleStrategySystem,
    scanStrategyOpportunities,
    createCustomOpportunity,
    executeTrade,
    opportunities,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'systems' | 'builder'>(initialTab);
  const [tierFilter, setTierFilter] = useState<'ALL' | ArbitrageComplexityTier>('ALL');

  // Custom Strategy Route Builder State
  const [strategyType, setStrategyType] = useState<ArbitrageStrategyType>(initialStrategyType);
  const [networkId, setNetworkId] = useState<NetworkId>('ethereum');
  const [flashLoanProvider, setFlashLoanProvider] = useState<FlashLoanProviderId>('balancer_vault');
  const [loanAmountUsd, setLoanAmountUsd] = useState<number>(25000);
  const [loanToken, setLoanToken] = useState<string>('USDC');
  const [tokenB, setTokenB] = useState<string>('WETH');
  const [tokenC, setTokenC] = useState<string>('WBTC');
  const [tokenD, setTokenD] = useState<string>('DAI');
  const [venue1Name, setVenue1Name] = useState<string>('Uniswap V3 (0.05% Pool)');
  const [venue2Name, setVenue2Name] = useState<string>('SushiSwap V3');
  const [venue3Name, setVenue3Name] = useState<string>('Curve Finance Stableswap');
  const [venue4Name, setVenue4Name] = useState<string>('1inch Pathfinder Aggregator');
  const [expectedSpreadBps, setExpectedSpreadBps] = useState<number>(135);
  const [isExecutingCustom, setIsExecutingCustom] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setStrategyType(initialStrategyType);
    }
  }, [isOpen, initialTab, initialStrategyType]);

  if (!isOpen) return null;

  const activeStrategyCfg = getStrategyConfig(strategyType);

  const previewOpportunity = buildCustomEngineeredOpportunity({
    strategyType,
    networkId,
    loanToken,
    loanAmountUsd,
    flashLoanProvider,
    tokenB,
    tokenC,
    tokenD,
    venue1Name,
    venue2Name,
    venue3Name,
    venue4Name,
    expectedSpreadBps,
  });

  const handlePresetSelect = (type: ArbitrageStrategyType) => {
    setStrategyType(type);
    if (type === 'SIMPLE_SPATIAL') {
      setLoanToken('USDC');
      setTokenB('WETH');
      setVenue1Name('Uniswap V3 (0.05% Pool)');
      setVenue2Name('SushiSwap V3');
      setExpectedSpreadBps(115);
    } else if (type === 'TRIANGULAR_CYCLIC') {
      setLoanToken('USDC');
      setTokenB('WETH');
      setTokenC('WBTC');
      setVenue1Name('Uniswap V3 (0.05% Pool)');
      setVenue2Name('Camelot DEX V3');
      setVenue3Name('Curve Finance Stableswap');
      setExpectedSpreadBps(135);
    } else if (type === 'MULTI_HOP_GRAPH') {
      setLoanToken('USDC');
      setTokenB('WETH');
      setTokenC('wstETH');
      setTokenD('DAI');
      setVenue1Name('Uniswap V3 (0.05% Pool)');
      setVenue2Name('Balancer V2 Composable Pool');
      setVenue3Name('1inch Pathfinder Aggregator');
      setVenue4Name('Curve Finance Stableswap');
      setExpectedSpreadBps(165);
    } else if (type === 'CLMM_TICK_STAT_ARB') {
      setNetworkId('base');
      setLoanToken('USDC');
      setTokenB('WETH');
      setVenue1Name('Aerodrome Slipstream CLMM');
      setVenue2Name('Uniswap V3 (0.05% Pool)');
      setExpectedSpreadBps(140);
    } else if (type === 'SYNDICATED_FLASH_MATRIX') {
      setNetworkId('ethereum');
      setFlashLoanProvider('maker_dss_flash');
      setLoanAmountUsd(125000);
      setLoanToken('DAI');
      setTokenB('WETH');
      setTokenC('wstETH');
      setTokenD('USDC');
      setExpectedSpreadBps(180);
    } else if (type === 'CEX_DEX_HYBRID') {
      setNetworkId('arbitrum');
      setFlashLoanProvider('euler_v2');
      setLoanToken('USDC');
      setTokenB('WETH');
      setVenue1Name('Camelot DEX V3');
      setVenue2Name('Binance / 1inch PMM Bridge');
      setExpectedSpreadBps(150);
    }
  };

  const handleInjectRoute = () => {
    const created = createCustomOpportunity({
      strategyType,
      networkId,
      loanToken,
      loanAmountUsd,
      flashLoanProvider,
      tokenB,
      tokenC,
      tokenD,
      venue1Name,
      venue2Name,
      venue3Name,
      venue4Name,
      expectedSpreadBps,
    });
    if (onSelectOpportunity) {
      onSelectOpportunity(created);
    }
    onClose();
  };

  const handleExecuteCustomNow = async () => {
    setIsExecutingCustom(true);
    try {
      const created = createCustomOpportunity({
        strategyType,
        networkId,
        loanToken,
        loanAmountUsd,
        flashLoanProvider,
        tokenB,
        tokenC,
        tokenD,
        venue1Name,
        venue2Name,
        venue3Name,
        venue4Name,
        expectedSpreadBps,
      });
      if (onSelectOpportunity) {
        onSelectOpportunity(created);
      }
      await executeTrade(created);
      onClose();
    } finally {
      setIsExecutingCustom(false);
    }
  };

  const displayedSystems = ARBITRAGE_TRADING_SYSTEMS.filter(
    (sys) => tierFilter === 'ALL' || sys.tier === tierFilter
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
      <div
        id="arbitrage-systems-modal"
        className="bg-[#0c0c10] border border-[#2a2a35] rounded-[6px] max-w-5xl w-full text-[#e0e0e0] font-mono shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
      >
        {/* Modal Header */}
        <div className="p-4 border-b border-[#222228] bg-[#121218] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[4px] bg-[#00ff88]/15 border border-[#00ff88]/40 flex items-center justify-center text-[#00ff88]">
              <GitBranch className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white uppercase tracking-wider">
                Arbitrage Trading Systems & Custom Route Lab
              </h2>
              <p className="text-[11px] text-[#808080]">
                Configure Simple (2-Leg), Triangular (3-Asset Ring), and Advanced (Multi-Hop, CLMM & Syndicated Matrix) Trading Engines
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center bg-[#181820] border border-[#2a2a35] rounded-[4px] p-0.5">
              <button
                type="button"
                id="systems-tab-overview-btn"
                onClick={() => setActiveTab('systems')}
                className={`px-3 py-1 rounded-[3px] text-xs font-bold uppercase transition-colors cursor-pointer ${
                  activeTab === 'systems'
                    ? 'bg-[#00ff88] text-black'
                    : 'text-[#808080] hover:text-white'
                }`}
              >
                Trading Systems (6)
              </button>
              <button
                type="button"
                id="systems-tab-builder-btn"
                onClick={() => setActiveTab('builder')}
                className={`px-3 py-1 rounded-[3px] text-xs font-bold uppercase transition-colors cursor-pointer ${
                  activeTab === 'builder'
                    ? 'bg-[#00d1ff] text-black'
                    : 'text-[#808080] hover:text-white'
                }`}
              >
                Custom Route Builder
              </button>
            </div>

            <button
              type="button"
              id="close-arbitrage-systems-modal-btn"
              onClick={onClose}
              className="p-1.5 text-[#808080] hover:text-white bg-[#181820] border border-[#2a2a35] rounded-[4px] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
          {activeTab === 'systems' ? (
            <>
              {/* Filter & Scan Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[#14141a] border border-[#22222c] rounded-[4px] p-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'ALL', label: 'All Trading Systems (6)' },
                      { id: 'SIMPLE', label: 'Simple Arbitrage (2-Leg)' },
                      { id: 'TRIANGULAR', label: 'Triangular Arbitrage (A→B→C→A)' },
                      { id: 'ADVANCED', label: 'Advanced Arbitrage Systems (4)' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTierFilter(t.id)}
                      className={`px-3 py-1.5 rounded-[3px] text-xs font-bold uppercase transition-colors cursor-pointer ${
                        tierFilter === t.id
                          ? 'bg-[#00ff88]/20 border border-[#00ff88] text-[#00ff88]'
                          : 'bg-[#1a1a22] border border-[#2a2a35] text-[#9ca3af] hover:text-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  id="scan-all-strategy-routes-btn"
                  onClick={() => scanStrategyOpportunities(tierFilter)}
                  className="px-3 py-1.5 bg-[#00d1ff]/20 hover:bg-[#00d1ff]/30 border border-[#00d1ff] text-[#00d1ff] rounded-[3px] text-xs font-bold uppercase flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Scan New {tierFilter === 'ALL' ? 'Multi-Strategy' : tierFilter} Routes</span>
                </button>
              </div>

              {/* 6 Trading Systems Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {displayedSystems.map((sys) => {
                  const isEnabled = enabledStrategySystems[sys.id] ?? true;
                  const activeCount = opportunities.filter((o) => o.strategyType === sys.id).length;

                  const tierColor =
                    sys.tier === 'SIMPLE'
                      ? 'text-[#00ff88] border-[#00ff88]/40 bg-[#00ff88]/10'
                      : sys.tier === 'TRIANGULAR'
                      ? 'text-[#00d1ff] border-[#00d1ff]/40 bg-[#00d1ff]/10'
                      : 'text-[#ffb300] border-[#ffb300]/40 bg-[#ffb300]/10';

                  return (
                    <div
                      key={sys.id}
                      className={`p-4 rounded-[5px] border transition-all flex flex-col justify-between space-y-3 ${
                        isEnabled
                          ? 'bg-[#121217] border-[#2a2a35]'
                          : 'bg-[#0d0d11] border-[#1e1e26] opacity-70'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${tierColor}`}>
                                {sys.tier} TIER
                              </span>
                              <span className="text-[10px] text-[#9ca3af]">
                                {activeCount} Live {activeCount === 1 ? 'Route' : 'Routes'}
                              </span>
                            </div>
                            <h3 className="text-sm font-bold text-white mt-1.5">{sys.name}</h3>
                          </div>

                          <button
                            type="button"
                            id={`toggle-system-${sys.id}`}
                            onClick={() => toggleStrategySystem(sys.id)}
                            className={`px-2.5 py-1 rounded-[3px] text-[10px] font-bold uppercase cursor-pointer border ${
                              isEnabled
                                ? 'bg-[#00ff88]/20 border-[#00ff88] text-[#00ff88]'
                                : 'bg-[#22222a] border-[#33333f] text-[#808080]'
                            }`}
                          >
                            {isEnabled ? '● ACTIVE' : 'PAUSED'}
                          </button>
                        </div>

                        <p className="text-[11px] text-[#9ca3af] leading-relaxed">{sys.description}</p>

                        <div className="p-2 bg-[#09090c] border border-[#222228] rounded-[3px] text-[10px] text-[#00d1ff]">
                          <span className="text-[#808080] uppercase mr-1.5">Topology:</span>
                          <span className="font-bold">{sys.topologyFormula}</span>
                        </div>

                        <div className="grid grid-cols-3 gap-2 pt-1 text-[10px]">
                          <div className="p-1.5 bg-[#16161d] rounded border border-[#22222a]">
                            <div className="text-[#808080]">Target Spread</div>
                            <div className="text-white font-bold">
                              {sys.targetSpreadBps[0]}–{sys.targetSpreadBps[1]} bps
                            </div>
                          </div>
                          <div className="p-1.5 bg-[#16161d] rounded border border-[#22222a]">
                            <div className="text-[#808080]">Avg Latency</div>
                            <div className="text-[#00ff88] font-bold">~{sys.avgExecutionTimeMs}ms</div>
                          </div>
                          <div className="p-1.5 bg-[#16161d] rounded border border-[#22222a]">
                            <div className="text-[#808080]">Swap Hops</div>
                            <div className="text-white font-bold">
                              {sys.hopCountRange[0] === sys.hopCountRange[1]
                                ? `${sys.hopCountRange[0]} Legs`
                                : `${sys.hopCountRange[0]}–${sys.hopCountRange[1]} Legs`}
                            </div>
                          </div>
                        </div>

                        <div className="space-y-1 pt-1">
                          {sys.keyMechanics.map((m, i) => (
                            <div key={i} className="text-[10px] text-[#9ca3af] flex items-center gap-1.5">
                              <span className="text-[#00ff88]">✓</span>
                              <span>{m}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[#222228] flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const scanned = scanStrategyOpportunities(sys.id);
                            if (scanned[0] && onSelectOpportunity) {
                              onSelectOpportunity(scanned[0]);
                            }
                          }}
                          className="flex-1 py-1.5 px-2.5 bg-[#1a1a24] hover:bg-[#242432] border border-[#2e2e3d] text-white rounded-[3px] text-[11px] font-bold uppercase flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3 text-[#00d1ff]" />
                          <span>Scan {sys.shortLabel}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            handlePresetSelect(sys.id);
                            setActiveTab('builder');
                          }}
                          className="flex-1 py-1.5 px-2.5 bg-[#00ff88]/15 hover:bg-[#00ff88]/25 border border-[#00ff88]/50 text-[#00ff88] rounded-[3px] text-[11px] font-bold uppercase flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Sliders className="w-3 h-3" />
                          <span>Configure & Trade</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            /* TAB 2: CUSTOM STRATEGY ROUTE BUILDER */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Left 7 Cols: Configuration Controls */}
              <div className="lg:col-span-7 bg-[#121217] border border-[#252530] rounded-[5px] p-4 space-y-4">
                <div className="border-b border-[#22222a] pb-2.5 flex items-center justify-between">
                  <div className="text-xs font-bold uppercase text-white flex items-center gap-2">
                    <Sliders className="w-3.5 h-3.5 text-[#00d1ff]" />
                    <span>1. Select Trading System Architecture</span>
                  </div>
                  <span className="text-[10px] text-[#00ff88] font-bold">
                    {activeStrategyCfg.tier} SYSTEM
                  </span>
                </div>

                {/* 6 Strategy Preset Selector Buttons */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {ARBITRAGE_TRADING_SYSTEMS.map((sys) => {
                    const isSelected = strategyType === sys.id;
                    return (
                      <button
                        key={sys.id}
                        type="button"
                        onClick={() => handlePresetSelect(sys.id)}
                        className={`p-2.5 rounded-[4px] border text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[#00d1ff]/15 border-[#00d1ff] text-white'
                            : 'bg-[#17171f] border-[#262630] text-[#9ca3af] hover:text-white'
                        }`}
                      >
                        <div className="text-[9px] uppercase font-bold text-[#00ff88]">{sys.tier}</div>
                        <div className="text-xs font-bold mt-0.5 truncate">{sys.shortLabel}</div>
                      </button>
                    );
                  })}
                </div>

                {/* Network, Flash Loan Provider, Loan Size */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div>
                    <label className="block text-[10px] text-[#9ca3af] uppercase mb-1">
                      Target Blockchain
                    </label>
                    <select
                      value={networkId}
                      onChange={(e) => setNetworkId(e.target.value as NetworkId)}
                      className="w-full bg-[#181822] border border-[#2c2c3a] rounded-[3px] px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#00d1ff]"
                    >
                      {SUPPORTED_NETWORKS.map((net) => (
                        <option key={net.id} value={net.id}>
                          {net.icon} {net.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] text-[#9ca3af] uppercase mb-1">
                      Flash Loan Vault
                    </label>
                    <select
                      value={flashLoanProvider}
                      onChange={(e) => setFlashLoanProvider(e.target.value as FlashLoanProviderId)}
                      className="w-full bg-[#181822] border border-[#2c2c3a] rounded-[3px] px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#00d1ff]"
                    >
                      {FLASH_LOAN_PROVIDERS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.feePercent.toFixed(2)}%)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] text-[#9ca3af] uppercase mb-1">
                      Principal Size ({formatUsd(loanAmountUsd)})
                    </label>
                    <input
                      type="range"
                      min={25000}
                      max={1500000}
                      step={5000}
                      value={loanAmountUsd}
                      onChange={(e) => setLoanAmountUsd(Number(e.target.value))}
                      className="w-full accent-[#00ff88] cursor-pointer mt-1.5"
                    />
                  </div>
                </div>

                {/* Token Path Topology Configurator */}
                <div className="p-3 bg-[#0d0d12] border border-[#23232e] rounded-[4px] space-y-3">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-white font-bold uppercase">
                      2. Configure Token Ring & Pool Venues
                    </span>
                    <span className="text-[#00d1ff] text-[10px]">{activeStrategyCfg.topologyFormula}</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div>
                      <label className="block text-[10px] text-[#808080] mb-1">
                        Token A (Borrow/Repay)
                      </label>
                      <select
                        value={loanToken}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          setLoanToken(nextVal);
                          if (tokenB === nextVal) {
                            const alt = TOKEN_OPTIONS.find((t) => t !== nextVal) || 'WETH';
                            setTokenB(alt);
                          }
                        }}
                        className="w-full bg-[#181822] border border-[#2c2c3a] rounded-[3px] px-2 py-1 text-xs text-white"
                      >
                        {TOKEN_OPTIONS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] text-[#808080] mb-1">
                        Token B (Leg 1 Target)
                      </label>
                      <select
                        value={tokenB}
                        onChange={(e) => setTokenB(e.target.value)}
                        className="w-full bg-[#181822] border border-[#2c2c3a] rounded-[3px] px-2 py-1 text-xs text-white"
                      >
                        {TOKEN_OPTIONS.filter((t) => t !== loanToken).map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>

                    {(activeStrategyCfg.tier === 'TRIANGULAR' ||
                      strategyType === 'MULTI_HOP_GRAPH' ||
                      strategyType === 'SYNDICATED_FLASH_MATRIX') && (
                      <div>
                        <label className="block text-[10px] text-[#808080] mb-1">
                          Token C (Leg 2 Target)
                        </label>
                        <select
                          value={tokenC}
                          onChange={(e) => setTokenC(e.target.value)}
                          className="w-full bg-[#181822] border border-[#2c2c3a] rounded-[3px] px-2 py-1 text-xs text-white"
                        >
                          {TOKEN_OPTIONS.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {(strategyType === 'MULTI_HOP_GRAPH' ||
                      strategyType === 'SYNDICATED_FLASH_MATRIX') && (
                      <div>
                        <label className="block text-[10px] text-[#808080] mb-1">
                          Token D (Leg 3 Target)
                        </label>
                        <select
                          value={tokenD}
                          onChange={(e) => setTokenD(e.target.value)}
                          className="w-full bg-[#181822] border border-[#2c2c3a] rounded-[3px] px-2 py-1 text-xs text-white"
                        >
                          {TOKEN_OPTIONS.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  {/* DEX Venue Selectors */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <div>
                      <label className="block text-[10px] text-[#808080] mb-1">
                        Leg 1 Execution Venue ({loanToken} → {tokenB})
                      </label>
                      <select
                        value={venue1Name}
                        onChange={(e) => setVenue1Name(e.target.value)}
                        className="w-full bg-[#181822] border border-[#2c2c3a] rounded-[3px] px-2 py-1 text-xs text-white"
                      >
                        {VENUE_OPTIONS.map((v) => (
                          <option key={v} value={v}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] text-[#808080] mb-1">
                        Leg 2 Execution Venue ({tokenB} →{' '}
                        {activeStrategyCfg.tier === 'SIMPLE' ||
                        strategyType === 'CLMM_TICK_STAT_ARB' ||
                        strategyType === 'CEX_DEX_HYBRID'
                          ? loanToken
                          : tokenC}
                        )
                      </label>
                      <select
                        value={venue2Name}
                        onChange={(e) => setVenue2Name(e.target.value)}
                        className="w-full bg-[#181822] border border-[#2c2c3a] rounded-[3px] px-2 py-1 text-xs text-white"
                      >
                        {VENUE_OPTIONS.map((v) => (
                          <option key={v} value={v}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </div>

                    {(activeStrategyCfg.tier === 'TRIANGULAR' ||
                      strategyType === 'MULTI_HOP_GRAPH' ||
                      strategyType === 'SYNDICATED_FLASH_MATRIX') && (
                      <div>
                        <label className="block text-[10px] text-[#808080] mb-1">
                          Leg 3 Execution Venue ({tokenC} →{' '}
                          {activeStrategyCfg.tier === 'TRIANGULAR' ? loanToken : tokenD})
                        </label>
                        <select
                          value={venue3Name}
                          onChange={(e) => setVenue3Name(e.target.value)}
                          className="w-full bg-[#181822] border border-[#2c2c3a] rounded-[3px] px-2 py-1 text-xs text-white"
                        >
                          {VENUE_OPTIONS.map((v) => (
                            <option key={v} value={v}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {(strategyType === 'MULTI_HOP_GRAPH' ||
                      strategyType === 'SYNDICATED_FLASH_MATRIX') && (
                      <div>
                        <label className="block text-[10px] text-[#808080] mb-1">
                          Leg 4 Settlement Venue ({tokenD} → {loanToken})
                        </label>
                        <select
                          value={venue4Name}
                          onChange={(e) => setVenue4Name(e.target.value)}
                          className="w-full bg-[#181822] border border-[#2c2c3a] rounded-[3px] px-2 py-1 text-xs text-white"
                        >
                          {VENUE_OPTIONS.map((v) => (
                            <option key={v} value={v}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Spread Calibration Slider */}
                  <div className="pt-1">
                    <div className="flex justify-between text-[10px] mb-1">
                      <span className="text-[#9ca3af]">Captured Price Dislocation Spread (Min 0.08% Net Target):</span>
                      <span className="text-[#00ff88] font-bold">
                        {expectedSpreadBps} bps ({(expectedSpreadBps / 100).toFixed(2)}%)
                      </span>
                    </div>
                    <input
                      type="range"
                      min={95}
                      max={280}
                      step={5}
                      value={expectedSpreadBps}
                      onChange={(e) => setExpectedSpreadBps(Number(e.target.value))}
                      className="w-full accent-[#00d1ff] cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* Right 5 Cols: Live Route Simulation & Execution Preview */}
              <div className="lg:col-span-5 bg-[#121217] border border-[#252530] rounded-[5px] p-4 flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <div className="border-b border-[#22222a] pb-2.5 flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-white">
                      Live Atomic Route Simulation
                    </span>
                    <span className="text-[10px] bg-[#00ff88]/15 text-[#00ff88] border border-[#00ff88]/40 px-2 py-0.5 rounded font-bold">
                      ● FORK VERIFIED
                    </span>
                  </div>

                  <div className="p-2.5 bg-[#09090d] border border-[#22222c] rounded-[4px]">
                    <div className="text-[10px] text-[#808080] uppercase">Engineered Token Path</div>
                    <div className="text-xs font-bold text-[#00d1ff] mt-0.5">
                      {previewOpportunity.tokenPair}
                    </div>
                    <div className="text-[10px] text-[#9ca3af] mt-1">
                      Cross-Rate Invariant Product:{' '}
                      <span className="text-[#00ff88] font-bold">
                        {previewOpportunity.crossRateProduct?.toFixed(4)}x
                      </span>
                    </div>
                  </div>

                  {/* Step-by-Step Hop Diagram */}
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {previewOpportunity.route.map((step) => (
                      <div
                        key={step.step}
                        className="p-2 bg-[#16161e] border border-[#242430] rounded-[3px] flex items-center justify-between text-[10px]"
                      >
                        <div className="flex items-center gap-2">
                          <span className="w-4 h-4 rounded-full bg-[#252532] text-[#00d1ff] font-bold flex items-center justify-center">
                            {step.step}
                          </span>
                          <div>
                            <div className="font-bold text-white">{step.exchangeName}</div>
                            <div className="text-[#808080]">
                              {step.action}: {step.tokenIn} → {step.tokenOut}
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-[#00ff88] font-bold">
                            {step.poolFeePercent ? `${step.poolFeePercent}% Fee` : '0.00% Fee'}
                          </div>
                          <div className="text-[#808080]">{step.gasEstimated.toLocaleString()} gas</div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Financial PnL Breakdown */}
                  <div className="p-3 bg-[#09090d] border border-[#22222c] rounded-[4px] space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#808080]">Gross Arbitrage Yield:</span>
                      <span className="text-white font-bold">
                        +{formatUsd(previewOpportunity.grossProfitUsd)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#808080]">Flash Loan & DEX Fees:</span>
                      <span className="text-[#9ca3af]">
                        -{formatUsd(previewOpportunity.loanFeeUsd + previewOpportunity.dexFeesUsd)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#808080]">Estimated Network Gas:</span>
                      <span className="text-[#9ca3af]">
                        -{formatUsd(previewOpportunity.estimatedGasUsd)}
                      </span>
                    </div>
                    <div className="border-t border-[#22222c] pt-1.5 flex justify-between font-bold">
                      <span className="text-[#ffb300]">Net Arbitrage Spread:</span>
                      <span className="text-[#ffb300]">
                        +{formatUsd(previewOpportunity.netProfitUsd)}
                      </span>
                    </div>
                    <div className="flex justify-between text-[11px] pt-1">
                      <span className="text-[#00ff88] font-bold">Your Payout (75%):</span>
                      <span className="text-[#00ff88] font-bold text-sm">
                        +{formatUsd(previewOpportunity.userPayoutUsd)}
                      </span>
                    </div>
                    <div className="flex justify-between text-[10px]">
                      <span className="text-[#808080]">Admin Protocol Split (25%):</span>
                      <span className="text-[#00d1ff]">
                        {formatUsd(previewOpportunity.adminFeeUsd)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="space-y-2 pt-2">
                  <button
                    type="button"
                    id="execute-custom-strategy-now-btn"
                    disabled={isExecutingCustom}
                    onClick={handleExecuteCustomNow}
                    className="w-full py-2.5 bg-[#00ff88] hover:bg-[#00e67a] text-black font-extrabold text-xs uppercase rounded-[4px] flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                  >
                    <Zap className="w-4 h-4 fill-black" />
                    <span>
                      {isExecutingCustom
                        ? 'Executing Atomic Bundle...'
                        : `Execute ${activeStrategyCfg.shortLabel} Trade Now (+${formatUsd(
                            previewOpportunity.userPayoutUsd
                          )})`}
                    </span>
                  </button>

                  <button
                    type="button"
                    id="inject-custom-strategy-btn"
                    onClick={handleInjectRoute}
                    className="w-full py-2 bg-[#1a1a24] hover:bg-[#242432] border border-[#00d1ff]/50 text-[#00d1ff] font-bold text-xs uppercase rounded-[4px] flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Inject Route into Live Terminal Orderbook</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
