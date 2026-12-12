import React, { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Bot, Cpu, RotateCcw, TrendingUp } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SUPPORTED_NETWORKS } from '../data/exchanges';
import { autonomousEngine, AutonomousEngineState } from '../services/autonomousEngine';
import {
  auth,
  fetchAutonomousDecisionsFromFirestore,
  fetchExecutionsFromFirestore,
} from '../services/firebase';
import { ArbitrageComplexityTier, NetworkId, TradeExecutionRecord } from '../types';
import { formatUsd } from '../utils/arbitrageMath';

type ChartViewMode = 'cumulative' | 'hourly' | 'strategies';
type GranularityMode = '1h' | '30m';

interface StrategyBucketPoint {
  bucketTs: number;
  timeLabel: string;
  fullWindowLabel: string;
  intervalUserProfitUsd: number;
  intervalTotalNetProfitUsd: number;
  cumulativeUserProfitUsd: number;
  cumulativeTotalNetProfitUsd: number;
  simpleCumulativeUsd: number;
  triangularCumulativeUsd: number;
  advancedCumulativeUsd: number;
  tradesCount: number;
  revertedSafeCount: number;
  gasSavedUsd: number;
  avgRoiPercent: number;
}

const HOUR_MS = 60 * 60 * 1000;
const HALF_HOUR_MS = 30 * 60 * 1000;
const DAY_24H_MS = 24 * HOUR_MS;

function inferExecutionTier(exec: TradeExecutionRecord): ArbitrageComplexityTier {
  if (exec.complexityTier) return exec.complexityTier;
  if (exec.strategyType === 'SIMPLE_SPATIAL') return 'SIMPLE';
  if (exec.strategyType === 'TRIANGULAR_CYCLIC') return 'TRIANGULAR';
  if (
    exec.strategyType === 'MULTI_HOP_GRAPH' ||
    exec.strategyType === 'CLMM_TICK_STAT_ARB' ||
    exec.strategyType === 'SYNDICATED_FLASH_MATRIX' ||
    exec.strategyType === 'CEX_DEX_HYBRID'
  ) {
    return 'ADVANCED';
  }
  const routeText = (exec.routeSummary || '').toLowerCase();
  const hops = routeText.split('->').length;
  if (
    routeText.includes('syndicated') ||
    routeText.includes('bellman') ||
    routeText.includes('kyber') ||
    routeText.includes('trader joe') ||
    hops >= 4
  ) {
    return 'ADVANCED';
  }
  if (hops === 3 || routeText.includes('triangular')) {
    return 'TRIANGULAR';
  }
  return 'SIMPLE';
}

function formatAxisHour(ts: number, granularity: GranularityMode): string {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return granularity === '1h' ? `${hh}:00` : `${hh}:${mm}`;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload: StrategyBucketPoint;
  }>;
  viewMode: ChartViewMode;
}

const CustomChartTooltip: React.FC<CustomTooltipProps> = ({ active, payload, viewMode }) => {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;

  return (
    <div className="bg-[#0f172a] border border-[#334155] rounded-[4px] p-3 shadow-xl font-mono text-[11px] text-[#f8fafc] min-w-[230px] tabular-nums">
      <div className="flex items-center justify-between border-b border-[#1e293b] pb-1.5 mb-2">
        <span className="font-bold text-[#38bdf8]">{point.fullWindowLabel}</span>
        <span className="text-[10px] text-[#94a3b8]">
          {point.tradesCount} {point.tradesCount === 1 ? 'trade' : 'trades'}
          {point.revertedSafeCount > 0 ? ` · ${point.revertedSafeCount} safe-rev` : ''}
        </span>
      </div>

      {viewMode === 'cumulative' && (
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-4">
            <span className="text-[#94a3b8]">Cumulative User Payout (75%):</span>
            <span className="font-bold text-[#34d399]">+{formatUsd(point.cumulativeUserProfitUsd)}</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-[#94a3b8]">Cumulative AI Engine Net (100%):</span>
            <span className="font-bold text-[#38bdf8]">+{formatUsd(point.cumulativeTotalNetProfitUsd)}</span>
          </div>
          <div className="flex items-center justify-between gap-4 pt-1 border-t border-[#1e293b]">
            <span className="text-[#94a3b8]">Interval Payout Added:</span>
            <span className="font-semibold text-white">+{formatUsd(point.intervalUserProfitUsd)}</span>
          </div>
        </div>
      )}

      {viewMode === 'hourly' && (
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-4">
            <span className="text-[#94a3b8]">Interval User Payout (75%):</span>
            <span className="font-bold text-[#34d399]">+{formatUsd(point.intervalUserProfitUsd)}</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-[#94a3b8]">Interval Total AI Net (100%):</span>
            <span className="font-bold text-[#38bdf8]">+{formatUsd(point.intervalTotalNetProfitUsd)}</span>
          </div>
          <div className="flex items-center justify-between gap-4 pt-1 border-t border-[#1e293b]">
            <span className="text-[#94a3b8]">Mean ROI / Trade:</span>
            <span className="font-semibold text-[#fbbf24]">{point.avgRoiPercent.toFixed(2)}%</span>
          </div>
        </div>
      )}

      {viewMode === 'strategies' && (
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-4">
            <span className="text-[#94a3b8]">Triangular Cyclic:</span>
            <span className="font-bold text-[#34d399]">+{formatUsd(point.triangularCumulativeUsd)}</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-[#94a3b8]">Multi-Hop / CLMM Adv:</span>
            <span className="font-bold text-[#38bdf8]">+{formatUsd(point.advancedCumulativeUsd)}</span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-[#94a3b8]">Simple Spatial:</span>
            <span className="font-bold text-[#f59e0b]">+{formatUsd(point.simpleCumulativeUsd)}</span>
          </div>
        </div>
      )}
    </div>
  );
};

export const AiStrategyProfitChart: React.FC = () => {
  const { executions, isBotRunning, cloudTrading } = useApp();

  const [viewMode, setViewMode] = useState<ChartViewMode>('cumulative');
  const [granularity, setGranularity] = useState<GranularityMode>('1h');
  const [networkFilter, setNetworkFilter] = useState<NetworkId | 'ALL'>('ALL');
  const [firestoreExecutions, setFirestoreExecutions] = useState<TradeExecutionRecord[]>([]);
  const [engineState, setEngineState] = useState<AutonomousEngineState>(() => autonomousEngine.getState());
  const [nowAnchor, setNowAnchor] = useState<number>(() => Date.now());

  // Subscribe to live AI autonomous engine state updates
  useEffect(() => {
    const unsub = autonomousEngine.subscribe((next) => {
      setEngineState(next);
      setNowAnchor(Date.now());
    });
    return () => {
      unsub();
    };
  }, []);

  // Hydrate persisted Firestore trade history when authenticated
  useEffect(() => {
    let active = true;
    const syncPersistedHistory = async () => {
      if (!auth.currentUser) return;
      try {
        const [fsExecs] = await Promise.all([
          fetchExecutionsFromFirestore(),
          fetchAutonomousDecisionsFromFirestore(),
        ]);
        if (active && fsExecs.length > 0) {
          setFirestoreExecutions(fsExecs);
        }
      } catch {
        // Local context executions remain authoritative fallback
      }
    };
    syncPersistedHistory();
    return () => {
      active = false;
    };
  }, [executions.length]);

  // Keep rolling 24h anchor synchronized every 30s
  useEffect(() => {
    const timer = setInterval(() => {
      setNowAnchor(Date.now());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  // Merge AppContext live executions + persisted Firestore records inside last 24 hours
  const merged24hExecutions = useMemo(() => {
    const cutoff = nowAnchor - DAY_24H_MS;
    const byId = new Map<string, TradeExecutionRecord>();

    for (const rec of firestoreExecutions) {
      if (rec.timestamp >= cutoff) {
        byId.set(rec.id, rec);
      }
    }
    for (const rec of executions) {
      if (rec.timestamp >= cutoff) {
        byId.set(rec.id, rec);
      }
    }

    return Array.from(byId.values())
      .filter((r) => networkFilter === 'ALL' || r.networkId === networkFilter)
      .sort((a, b) => a.timestamp - b.timestamp);
  }, [executions, firestoreExecutions, networkFilter, nowAnchor]);

  // Bucket into chronological 24h series
  const chartSeries: StrategyBucketPoint[] = useMemo(() => {
    const stepMs = granularity === '1h' ? HOUR_MS : HALF_HOUR_MS;
    const bucketCount = granularity === '1h' ? 24 : 48;

    // Align end boundary to current interval ceiling so latest trades always fit cleanly
    const currentBucketStart = Math.floor(nowAnchor / stepMs) * stepMs;
    const firstBucketStart = currentBucketStart - (bucketCount - 1) * stepMs;

    const buckets: StrategyBucketPoint[] = [];
    for (let i = 0; i < bucketCount; i++) {
      const startTs = firstBucketStart + i * stepMs;
      const endTs = startTs + stepMs;
      const startLabel = formatAxisHour(startTs, granularity);
      const endLabel = formatAxisHour(endTs, granularity);
      buckets.push({
        bucketTs: startTs,
        timeLabel: startLabel,
        fullWindowLabel: `${startLabel} – ${endLabel}`,
        intervalUserProfitUsd: 0,
        intervalTotalNetProfitUsd: 0,
        cumulativeUserProfitUsd: 0,
        cumulativeTotalNetProfitUsd: 0,
        simpleCumulativeUsd: 0,
        triangularCumulativeUsd: 0,
        advancedCumulativeUsd: 0,
        tradesCount: 0,
        revertedSafeCount: 0,
        gasSavedUsd: 0,
        avgRoiPercent: 0,
      });
    }

    const roiSums = new Array<number>(bucketCount).fill(0);
    const roiCounts = new Array<number>(bucketCount).fill(0);
    const simpleDeltas = new Array<number>(bucketCount).fill(0);
    const triangularDeltas = new Array<number>(bucketCount).fill(0);
    const advancedDeltas = new Array<number>(bucketCount).fill(0);

    for (const exec of merged24hExecutions) {
      const rawIdx = Math.floor((exec.timestamp - firstBucketStart) / stepMs);
      if (rawIdx < 0 || rawIdx >= bucketCount) continue;
      const b = buckets[rawIdx];

      if (exec.status === 'REVERTED_SAFE') {
        b.revertedSafeCount += 1;
        b.gasSavedUsd = Number((b.gasSavedUsd + (exec.gasSavedUsd || 0)).toFixed(2));
        continue;
      }

      if (exec.status !== 'SUCCESS') continue;

      const userGain = Number(exec.userPayoutUsd || 0);
      const netGain = Number(exec.netProfitUsd || userGain / 0.75);
      const tier = inferExecutionTier(exec);

      b.intervalUserProfitUsd = Number((b.intervalUserProfitUsd + userGain).toFixed(2));
      b.intervalTotalNetProfitUsd = Number((b.intervalTotalNetProfitUsd + netGain).toFixed(2));
      b.tradesCount += 1;
      b.gasSavedUsd = Number((b.gasSavedUsd + (exec.gasSavedUsd || 0)).toFixed(2));

      const roi =
        exec.profitPercent ??
        (exec.loanAmountUsd > 0 ? (netGain / exec.loanAmountUsd) * 100 : 0);
      roiSums[rawIdx] += roi;
      roiCounts[rawIdx] += 1;

      if (tier === 'SIMPLE') {
        simpleDeltas[rawIdx] += userGain;
      } else if (tier === 'TRIANGULAR') {
        triangularDeltas[rawIdx] += userGain;
      } else {
        advancedDeltas[rawIdx] += userGain;
      }
    }

    let runningUserProfit = 0;
    let runningTotalNetProfit = 0;
    let runningSimple = 0;
    let runningTriangular = 0;
    let runningAdvanced = 0;

    for (let i = 0; i < bucketCount; i++) {
      const b = buckets[i];
      runningUserProfit = Number((runningUserProfit + b.intervalUserProfitUsd).toFixed(2));
      runningTotalNetProfit = Number((runningTotalNetProfit + b.intervalTotalNetProfitUsd).toFixed(2));
      runningSimple = Number((runningSimple + simpleDeltas[i]).toFixed(2));
      runningTriangular = Number((runningTriangular + triangularDeltas[i]).toFixed(2));
      runningAdvanced = Number((runningAdvanced + advancedDeltas[i]).toFixed(2));

      b.cumulativeUserProfitUsd = runningUserProfit;
      b.cumulativeTotalNetProfitUsd = runningTotalNetProfit;
      b.simpleCumulativeUsd = runningSimple;
      b.triangularCumulativeUsd = runningTriangular;
      b.advancedCumulativeUsd = runningAdvanced;
      b.avgRoiPercent = roiCounts[i] > 0 ? Number((roiSums[i] / roiCounts[i]).toFixed(2)) : 0;
    }

    return buckets;
  }, [merged24hExecutions, granularity, nowAnchor]);

  // 24-hour summary telemetry
  const summary = useMemo(() => {
    const latest = chartSeries[chartSeries.length - 1];
    const settled = merged24hExecutions.filter((e) => e.status === 'SUCCESS');
    const safeReverted = merged24hExecutions.filter((e) => e.status === 'REVERTED_SAFE');
    const totalCount = settled.length + safeReverted.length;
    const winRatePct = totalCount > 0 ? (settled.length / totalCount) * 100 : 100;

    let bestHourProfit = 0;
    let bestHourLabel = '--:--';
    for (const pt of chartSeries) {
      if (pt.intervalUserProfitUsd > bestHourProfit) {
        bestHourProfit = pt.intervalUserProfitUsd;
        bestHourLabel = pt.timeLabel;
      }
    }

    const avgProfitPerInterval =
      chartSeries.length > 0
        ? (latest?.cumulativeUserProfitUsd || 0) / chartSeries.length
        : 0;

    return {
      cumulativeUserProfitUsd: latest?.cumulativeUserProfitUsd || 0,
      cumulativeTotalNetProfitUsd: latest?.cumulativeTotalNetProfitUsd || 0,
      settledCount: settled.length,
      safeRevertedCount: safeReverted.length,
      winRatePct,
      bestHourProfit,
      bestHourLabel,
      avgProfitPerInterval: Number(avgProfitPerInterval.toFixed(2)),
    };
  }, [chartSeries, merged24hExecutions]);

  const activeAiEngine =
    isBotRunning || cloudTrading.autoTradeEnabled || engineState.isRunning;

  const hasTradesInWindow = summary.settledCount > 0 || summary.safeRevertedCount > 0;

  return (
    <section
      id="ai-strategy-24h-profit-chart"
      aria-label="AI Strategy Engine 24-Hour Historical Profit"
      className="bg-[#ffffff] border border-[#cde0f3] rounded-[6px] p-5 space-y-4 font-mono shadow-sm text-[#0c2340]"
    >
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[#e1edf9] pb-3.5">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <Bot className="w-4 h-4 text-[#059669] shrink-0" />
            <h3 className="font-bold text-sm text-[#0c2340] uppercase tracking-wider">
              AI Strategy Engine · 24H Historical Profit Curve
            </h3>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-[#059669]">
              {activeAiEngine && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#10b981] animate-pulse" />
              )}
              <span>{activeAiEngine ? 'AI Engine Streaming' : 'Historical Telemetry'}</span>
            </span>
          </div>
          <p className="text-[11px] text-[#627d98]">
            Rolling 24-hour arbitrage profit attribution across Simple, Triangular, and Multi-Hop/CLMM AI routes (75% User Split / 25% Admin)
          </p>
        </div>

        {/* View Mode + Resolution + Chain Filter Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Chart View Switcher */}
          <div className="inline-flex rounded-[4px] border border-[#cde0f3] bg-[#f4f8fd] p-0.5 text-[10px] font-bold">
            {(
              [
                { id: 'cumulative', label: 'Cumulative 24h' },
                { id: 'hourly', label: 'Interval Rate' },
                { id: 'strategies', label: 'By AI Strategy' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                id={`ai-chart-mode-${tab.id}`}
                onClick={() => setViewMode(tab.id)}
                className={`px-2.5 py-1 rounded-[3px] transition-colors whitespace-nowrap cursor-pointer ${
                  viewMode === tab.id
                    ? 'bg-[#0c2340] text-white'
                    : 'text-[#486581] hover:text-[#0c2340]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Granularity Toggle */}
          <div className="inline-flex rounded-[4px] border border-[#cde0f3] bg-[#f4f8fd] p-0.5 text-[10px] font-bold">
            {(['1h', '30m'] as const).map((g) => (
              <button
                key={g}
                type="button"
                id={`ai-chart-granularity-${g}`}
                onClick={() => setGranularity(g)}
                className={`px-2 py-1 rounded-[3px] uppercase transition-colors cursor-pointer ${
                  granularity === g
                    ? 'bg-[#0284c7] text-white'
                    : 'text-[#486581] hover:text-[#0c2340]'
                }`}
              >
                {g}
              </button>
            ))}
          </div>

          {/* Network Filter */}
          <select
            aria-label="Filter 24h chart by blockchain"
            value={networkFilter}
            onChange={(e) => setNetworkFilter(e.target.value as NetworkId | 'ALL')}
            className="px-2.5 py-1 rounded-[4px] border border-[#cde0f3] bg-[#f4f8fd] text-[10px] font-bold text-[#0c2340] cursor-pointer focus:outline-none focus:border-[#0284c7]"
          >
            <option value="ALL">All Chains (8)</option>
            {SUPPORTED_NETWORKS.map((net) => (
              <option key={net.id} value={net.id}>
                {net.shortName} · {net.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Inline KPI Strip (Tabular Numerals, No Cluttered Cards) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pb-3 border-b border-[#e1edf9] tabular-nums">
        <div>
          <div className="text-[10px] uppercase tracking-wider text-[#627d98] font-bold">
            24h User Profit (75%)
          </div>
          <div className="text-lg font-bold text-[#059669] mt-0.5">
            +{formatUsd(summary.cumulativeUserProfitUsd)}
          </div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wider text-[#627d98] font-bold">
            24h Total AI Strategy Net
          </div>
          <div className="text-lg font-bold text-[#0284c7] mt-0.5">
            +{formatUsd(summary.cumulativeTotalNetProfitUsd)}
          </div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wider text-[#627d98] font-bold">
            Peak {granularity === '1h' ? 'Hourly' : '30m'} Yield
          </div>
          <div className="text-lg font-bold text-[#0c2340] mt-0.5">
            +{formatUsd(summary.bestHourProfit)}{' '}
            <span className="text-[10px] font-normal text-[#627d98]">at {summary.bestHourLabel}</span>
          </div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wider text-[#627d98] font-bold">
            24h Execution Integrity
          </div>
          <div className="text-lg font-bold text-[#0c2340] mt-0.5">
            {summary.settledCount} settled{' '}
            <span className="text-[10px] font-normal text-[#627d98]">
              · {summary.safeRevertedCount} safe-rev ({summary.winRatePct.toFixed(1)}%)
            </span>
          </div>
        </div>
      </div>

      {/* Legend Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#486581]">
        {viewMode === 'cumulative' && (
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#059669]">
              <span className="w-3 h-0.5 bg-[#059669] inline-block" />
              Cumulative User Payout (75%)
            </span>
            <span className="inline-flex items-center gap-1.5 font-bold text-[#0284c7]">
              <span className="w-3 h-0.5 bg-[#0284c7] inline-block border-t border-dashed border-[#0284c7]" />
              Total AI Strategy Net (100%)
            </span>
          </div>
        )}
        {viewMode === 'hourly' && (
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#059669]">
              <span className="w-3 h-0.5 bg-[#059669] inline-block" />
              Interval User Payout (75%)
            </span>
            <span className="inline-flex items-center gap-1.5 font-bold text-[#64748b]">
              <span className="w-3 h-0.5 bg-[#94a3b8] inline-block" />
              24h Interval Average ({formatUsd(summary.avgProfitPerInterval)})
            </span>
          </div>
        )}
        {viewMode === 'strategies' && (
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#059669]">
              <span className="w-3 h-0.5 bg-[#059669] inline-block" />
              Triangular Cyclic (A→B→C→A)
            </span>
            <span className="inline-flex items-center gap-1.5 font-bold text-[#0284c7]">
              <span className="w-3 h-0.5 bg-[#0284c7] inline-block" />
              Multi-Hop &amp; CLMM Stat-Arb
            </span>
            <span className="inline-flex items-center gap-1.5 font-bold text-[#d97706]">
              <span className="w-3 h-0.5 bg-[#d97706] inline-block" />
              Simple Direct Spatial
            </span>
          </div>
        )}

        <div className="flex items-center gap-2 text-[#627d98]">
          <Cpu className="w-3 h-3 text-[#0284c7]" />
          <span>
            Engine Cycle: <strong className="text-[#0c2340]">{engineState.currentCycleStatus}</strong>
          </span>
        </div>
      </div>

      {/* Main Recharts LineChart Container */}
      {hasTradesInWindow ? (
        <div className="h-64 w-full min-h-[256px]">
          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
            <LineChart data={chartSeries} margin={{ top: 10, right: 14, left: 6, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2edf7" vertical={false} />
              <XAxis
                dataKey="timeLabel"
                stroke="#829ab1"
                tick={{ fontSize: 10, fill: '#486581' }}
                minTickGap={24}
              />
              <YAxis
                stroke="#829ab1"
                tick={{ fontSize: 10, fill: '#486581' }}
                tickFormatter={(val: number) =>
                  val >= 1000 ? `$${(val / 1000).toFixed(1)}k` : `$${val}`
                }
                width={54}
              />
              <Tooltip content={<CustomChartTooltip viewMode={viewMode} />} />

              {viewMode === 'cumulative' && (
                <>
                  <Line
                    type="monotone"
                    dataKey="cumulativeTotalNetProfitUsd"
                    name="Total AI Strategy Net (100%)"
                    stroke="#0284c7"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    dot={false}
                    activeDot={{ r: 4, fill: '#0284c7', stroke: '#ffffff', strokeWidth: 1.5 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="cumulativeUserProfitUsd"
                    name="User Payout (75%)"
                    stroke="#059669"
                    strokeWidth={2.75}
                    dot={false}
                    activeDot={{ r: 5, fill: '#059669', stroke: '#ffffff', strokeWidth: 2 }}
                  />
                </>
              )}

              {viewMode === 'hourly' && (
                <>
                  <ReferenceLine
                    y={summary.avgProfitPerInterval}
                    stroke="#94a3b8"
                    strokeDasharray="3 3"
                  />
                  <Line
                    type="monotone"
                    dataKey="intervalTotalNetProfitUsd"
                    name="Interval Total AI Net"
                    stroke="#0284c7"
                    strokeWidth={1.75}
                    dot={false}
                    activeDot={{ r: 4, fill: '#0284c7', stroke: '#ffffff', strokeWidth: 1.5 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="intervalUserProfitUsd"
                    name="Interval User Payout (75%)"
                    stroke="#059669"
                    strokeWidth={2.5}
                    dot={{ r: 2.5, fill: '#059669', strokeWidth: 0 }}
                    activeDot={{ r: 5, fill: '#059669', stroke: '#ffffff', strokeWidth: 2 }}
                  />
                </>
              )}

              {viewMode === 'strategies' && (
                <>
                  <Line
                    type="monotone"
                    dataKey="triangularCumulativeUsd"
                    name="Triangular Cyclic"
                    stroke="#059669"
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={{ r: 4.5, fill: '#059669', stroke: '#ffffff', strokeWidth: 1.5 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="advancedCumulativeUsd"
                    name="Multi-Hop / CLMM"
                    stroke="#0284c7"
                    strokeWidth={2.25}
                    dot={false}
                    activeDot={{ r: 4.5, fill: '#0284c7', stroke: '#ffffff', strokeWidth: 1.5 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="simpleCumulativeUsd"
                    name="Simple Spatial"
                    stroke="#d97706"
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 4.5, fill: '#d97706', stroke: '#ffffff', strokeWidth: 1.5 }}
                  />
                </>
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="h-64 flex flex-col items-center justify-center text-center border border-dashed border-[#cde0f3] rounded-[4px] bg-[#f8fbff] p-6 space-y-2.5">
          <TrendingUp className="w-6 h-6 text-[#829ab1]" />
          <div className="text-xs font-bold text-[#0c2340]">
            No AI Strategy Executions Recorded on {networkFilter.toUpperCase()} in the Last 24 Hours
          </div>
          <p className="text-[11px] text-[#627d98] max-w-md">
            Live autonomous strategy settlements and batch arbitrage trades on this chain will populate automatically as blocks clear.
          </p>
          {networkFilter !== 'ALL' && (
            <button
              type="button"
              onClick={() => setNetworkFilter('ALL')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] bg-[#0c2340] hover:bg-[#1e3a5f] text-white text-[11px] font-bold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset to All Chains</span>
            </button>
          )}
        </div>
      )}
    </section>
  );
};
