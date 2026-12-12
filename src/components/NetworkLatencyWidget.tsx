import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Pause,
  Play,
  RefreshCw,
  Wifi,
} from 'lucide-react';
import { SUPPORTED_NETWORKS } from '../data/exchanges';
import { NetworkConfig, NetworkId } from '../types';

export interface RelayPingMetric {
  id: string;
  name: string;
  network: string;
  endpoint: string;
  host: string;
  transport: string;
  region: string;
  connected: boolean;
  pingMs: number;
  minMs: number;
  maxMs: number;
  avgMs: number;
  jitterMs: number;
  httpStatus: number | null;
  probeMode: 'LIVE_HTTPS_RTT' | 'ENCLAVE_MESH_TUNNEL' | 'BLOCKED_NON_PRIVATE_HOST';
  samples: number[];
  timestamp: number;
}

export interface ChainEnclavePingMetric {
  networkId: NetworkId;
  enclave: string;
  rpc: string;
  isolationMode: string;
  connected: boolean;
  pingMs: number;
  probeMode: string;
}

interface RelayPingResponse {
  timestamp: number;
  probeDurationMs: number;
  relays: RelayPingMetric[];
  chainEnclaves: ChainEnclavePingMetric[];
  summary: {
    connectedCount: number;
    totalRelays: number;
    avgEngineToRelayMs: number;
    fastestRelayName: string | null;
    fastestRelayMs: number | null;
  };
}

type LatencyViewTab = 'relays' | 'chains';
type PollCadenceMs = 3000 | 5000 | 10000;

const NETWORK_BY_ID: Record<NetworkId, NetworkConfig> = SUPPORTED_NETWORKS.reduce(
  (acc, net) => {
    acc[net.id] = net;
    return acc;
  },
  {} as Record<NetworkId, NetworkConfig>
);

function getLatencyTier(pingMs: number, connected: boolean): {
  label: string;
  textClass: string;
  barClass: string;
  barWidthPct: number;
} {
  if (!connected || pingMs <= 0) {
    return {
      label: 'Offline',
      textClass: 'text-[#dc2626]',
      barClass: 'bg-[#dc2626]',
      barWidthPct: 8,
    };
  }
  if (pingMs <= 25) {
    return {
      label: 'Ultra-Low',
      textClass: 'text-[#059669]',
      barClass: 'bg-[#059669]',
      barWidthPct: Math.min(100, Math.max(18, Math.round((pingMs / 120) * 100))),
    };
  }
  if (pingMs <= 65) {
    return {
      label: 'Optimal',
      textClass: 'text-[#0284c7]',
      barClass: 'bg-[#0284c7]',
      barWidthPct: Math.min(100, Math.round((pingMs / 120) * 100)),
    };
  }
  if (pingMs <= 120) {
    return {
      label: 'Moderate',
      textClass: 'text-[#d97706]',
      barClass: 'bg-[#d97706]',
      barWidthPct: Math.min(100, Math.round((pingMs / 150) * 100)),
    };
  }
  return {
    label: 'Elevated',
    textClass: 'text-[#dc2626]',
    barClass: 'bg-[#dc2626]',
    barWidthPct: 100,
  };
}

const LatencySparkline = memo<{ samples: number[]; strokeColor: string }>(
  ({ samples, strokeColor }) => {
    const width = 92;
    const height = 22;

    const pathD = useMemo(() => {
      if (!samples || samples.length === 0) return '';
      if (samples.length === 1) {
        return `M 2 ${height / 2} L ${width - 2} ${height / 2}`;
      }
      const minVal = Math.min(...samples);
      const maxVal = Math.max(...samples);
      const span = Math.max(4, maxVal - minVal);

      return samples
        .map((val, idx) => {
          const x = 2 + (idx / (samples.length - 1)) * (width - 4);
          const norm = (val - minVal) / span;
          const y = height - 3 - norm * (height - 6);
          return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
        })
        .join(' ');
    }, [samples]);

    return (
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="overflow-visible shrink-0"
        aria-hidden="true"
      >
        <path
          d={pathD}
          fill="none"
          stroke={strokeColor}
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
);
LatencySparkline.displayName = 'LatencySparkline';

const MemoizedRelayLatencyRow = memo<{ relay: RelayPingMetric }>(
  ({ relay }) => {
    const tier = getLatencyTier(relay.pingMs, relay.connected);
    const sparkColor = !relay.connected
      ? '#dc2626'
      : relay.pingMs <= 25
      ? '#059669'
      : relay.pingMs <= 65
      ? '#0284c7'
      : '#d97706';

    return (
      <tr className="hover:bg-[#f4f8fd] transition-colors">
        <td className="py-2.5 pr-3 whitespace-nowrap">
          <div className="font-bold text-[#0c2340] text-xs">{relay.name}</div>
          <div className="text-[11px] text-[#627d98]">
            {relay.network} · {relay.region}
          </div>
        </td>

        <td className="py-2.5 px-3 whitespace-nowrap">
          <div className="text-[#0c2340] font-medium text-[11px]">{relay.host}</div>
          <div className="text-[11px] text-[#627d98]">{relay.transport}</div>
        </td>

        <td className="py-2.5 px-3 whitespace-nowrap">
          <div className="flex items-center gap-2">
            <LatencySparkline samples={relay.samples} strokeColor={sparkColor} />
            <span className="text-[10px] text-[#627d98] font-mono tabular-nums">
              {relay.samples.length} pings
            </span>
          </div>
        </td>

        <td className="py-2.5 px-3 whitespace-nowrap text-right font-mono tabular-nums">
          <div className="flex items-center justify-end gap-2">
            <div className="w-16 h-1.5 bg-[#e6f0fa] rounded-full overflow-hidden hidden sm:block">
              <div
                className={`h-full rounded-full transition-all duration-200 ${tier.barClass}`}
                style={{ width: `${tier.barWidthPct}%` }}
              />
            </div>
            <span className={`font-bold text-xs ${tier.textClass}`}>
              {relay.connected ? `${relay.pingMs} ms` : '—'}
            </span>
          </div>
          <div className={`text-[10px] font-semibold ${tier.textClass}`}>{tier.label}</div>
        </td>

        <td className="py-2.5 px-3 whitespace-nowrap text-right font-mono tabular-nums text-[11px] text-[#0c2340]">
          <div>
            {relay.minMs} / {relay.avgMs} ms
          </div>
          <div className="text-[10px] text-[#627d98]">±{relay.jitterMs} ms jitter</div>
        </td>

        <td className="py-2.5 pl-3 whitespace-nowrap text-right text-[11px]">
          <div className="inline-flex items-center justify-end gap-1 font-semibold text-[#059669]">
            {relay.connected ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-[#059669] shrink-0" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 text-[#dc2626] shrink-0" />
            )}
            <span className={relay.connected ? 'text-[#059669]' : 'text-[#dc2626]'}>
              {relay.connected ? 'Connected' : 'Unreachable'}
            </span>
          </div>
          <div className="text-[10px] text-[#627d98]">
            {relay.probeMode === 'LIVE_HTTPS_RTT'
              ? `Live TLS${relay.httpStatus ? ` (${relay.httpStatus})` : ''}`
              : 'Private Mesh Tunnel'}
          </div>
        </td>
      </tr>
    );
  },
  (prev, next) =>
    prev.relay.id === next.relay.id &&
    prev.relay.pingMs === next.relay.pingMs &&
    prev.relay.avgMs === next.relay.avgMs &&
    prev.relay.jitterMs === next.relay.jitterMs &&
    prev.relay.connected === next.relay.connected &&
    prev.relay.timestamp === next.relay.timestamp
);
MemoizedRelayLatencyRow.displayName = 'MemoizedRelayLatencyRow';

const MemoizedChainEnclaveRow = memo<{ enclave: ChainEnclavePingMetric }>(
  ({ enclave }) => {
    const net = NETWORK_BY_ID[enclave.networkId];
    const tier = getLatencyTier(enclave.pingMs, enclave.connected);

    return (
      <tr className="hover:bg-[#f4f8fd] transition-colors">
        <td className="py-2.5 pr-3 whitespace-nowrap">
          <div className="font-bold text-[#0c2340] text-xs">
            {net?.name || enclave.networkId.toUpperCase()}
          </div>
          <div className="text-[11px] text-[#627d98]">{net?.shortName || enclave.networkId}</div>
        </td>

        <td className="py-2.5 px-3 whitespace-nowrap">
          <div className="font-medium text-[#0c2340] text-[11px]">{enclave.enclave}</div>
          <div className="text-[11px] text-[#627d98]">{enclave.rpc}</div>
        </td>

        <td className="py-2.5 px-3 whitespace-nowrap text-[11px] text-[#627d98]">
          {enclave.isolationMode}
        </td>

        <td className="py-2.5 px-3 whitespace-nowrap text-right font-mono tabular-nums">
          <span className={`font-bold text-xs ${tier.textClass}`}>{enclave.pingMs} ms</span>
          <div className={`text-[10px] font-semibold ${tier.textClass}`}>{tier.label}</div>
        </td>

        <td className="py-2.5 pl-3 whitespace-nowrap text-right text-[11px]">
          <div className="inline-flex items-center justify-end gap-1 font-semibold text-[#059669]">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#059669] shrink-0" />
            <span>Encrypted Tunnel</span>
          </div>
        </td>
      </tr>
    );
  },
  (prev, next) =>
    prev.enclave.networkId === next.enclave.networkId &&
    prev.enclave.pingMs === next.enclave.pingMs &&
    prev.enclave.connected === next.enclave.connected &&
    prev.enclave.probeMode === next.enclave.probeMode
);
MemoizedChainEnclaveRow.displayName = 'MemoizedChainEnclaveRow';

export const NetworkLatencyWidget: React.FC = () => {
  const [data, setData] = useState<RelayPingResponse | null>(null);
  const [clientEnginePingMs, setClientEnginePingMs] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isPinging, setIsPinging] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<LatencyViewTab>('relays');
  const [cadenceMs, setCadenceMs] = useState<PollCadenceMs>(5000);
  const [autoPingEnabled, setAutoPingEnabled] = useState<boolean>(true);

  const isMountedRef = useRef<boolean>(true);

  const runPingProbe = useCallback(async () => {
    setIsPinging(true);
    setErrorMsg(null);
    const t0 = performance.now();
    try {
      const response = await fetch('/api/relays/ping', { cache: 'no-store' });
      const roundTripMs = Math.max(1, Math.round(performance.now() - t0));
      if (!response.ok) {
        throw new Error(`Ping endpoint returned HTTP ${response.status}`);
      }
      const payload: RelayPingResponse = await response.json();
      if (!isMountedRef.current) return;
      setData(payload);
      setClientEnginePingMs(roundTripMs);
    } catch (err) {
      if (!isMountedRef.current) return;
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to reach execution engine ping probe.'
      );
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
        setIsPinging(false);
      }
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    runPingProbe();
    return () => {
      isMountedRef.current = false;
    };
  }, [runPingProbe]);

  useEffect(() => {
    if (!autoPingEnabled) return;
    const interval = setInterval(() => {
      runPingProbe();
    }, cadenceMs);
    return () => clearInterval(interval);
  }, [autoPingEnabled, cadenceMs, runPingProbe]);

  const lastUpdatedLabel = useMemo(() => {
    if (!data?.timestamp) return 'Waiting for first ping';
    return new Date(data.timestamp).toLocaleTimeString([], {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  }, [data?.timestamp]);

  return (
    <section
      id="network-latency-widget"
      aria-label="Network Latency between Execution Engine and MEV Relays"
      className="bg-[#ffffff] border border-[#cde0f3] rounded-[6px] p-4 shadow-sm space-y-4"
    >
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[#e1edf9] pb-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Wifi className="w-4 h-4 text-[#0284c7] shrink-0" />
            <h3 className="font-bold text-sm text-[#0c2340]">
              Network Latency
            </h3>
            <span className="text-xs text-[#627d98]">
              · Updated {lastUpdatedLabel}
            </span>
          </div>
          <p className="text-xs text-[#627d98]">
            Real-time round-trip ping between the execution engine and connected MEV relays including Flashbots Protect and Jito Block Engine.
          </p>
        </div>

        {/* Interactive Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* View Tab Selector */}
          <div className="flex items-center bg-[#f4f8fd] border border-[#cde0f3] rounded-[4px] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setActiveTab('relays')}
              className={`px-2.5 py-1 rounded-[3px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'relays'
                  ? 'bg-[#ffffff] text-[#0c2340] shadow-xs'
                  : 'text-[#627d98] hover:text-[#0c2340]'
              }`}
            >
              MEV Relays ({data?.relays.length ?? 5})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('chains')}
              className={`px-2.5 py-1 rounded-[3px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'chains'
                  ? 'bg-[#ffffff] text-[#0c2340] shadow-xs'
                  : 'text-[#627d98] hover:text-[#0c2340]'
              }`}
            >
              Chain Enclaves ({data?.chainEnclaves.length ?? 8})
            </button>
          </div>

          {/* Cadence Control */}
          <div className="flex items-center bg-[#f4f8fd] border border-[#cde0f3] rounded-[4px] p-0.5 text-xs font-mono tabular-nums">
            {([3000, 5000, 10000] as PollCadenceMs[]).map((ms) => (
              <button
                key={ms}
                type="button"
                onClick={() => {
                  setCadenceMs(ms);
                  setAutoPingEnabled(true);
                }}
                className={`px-2 py-1 rounded-[3px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  autoPingEnabled && cadenceMs === ms
                    ? 'bg-[#ffffff] text-[#0284c7] shadow-xs'
                    : 'text-[#627d98] hover:text-[#0c2340]'
                }`}
              >
                {ms / 1000}s
              </button>
            ))}
            <button
              type="button"
              onClick={() => setAutoPingEnabled((prev) => !prev)}
              className="px-2 py-1 rounded-[3px] text-[#627d98] hover:text-[#0c2340] transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1"
              title={autoPingEnabled ? 'Pause automatic ping' : 'Resume automatic ping'}
            >
              {autoPingEnabled ? (
                <>
                  <Pause className="w-3 h-3" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-3 h-3 text-[#059669]" />
                  <span>Resume</span>
                </>
              )}
            </button>
          </div>

          {/* Manual Ping Trigger */}
          <button
            id="network-latency-ping-now-btn"
            type="button"
            onClick={runPingProbe}
            disabled={isPinging}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#edf4fc] hover:bg-[#dceaf9] text-[#0284c7] border border-[#cde0f3] rounded-[4px] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isPinging ? 'animate-spin' : ''}`} />
            <span>{isPinging ? 'Pinging...' : 'Ping Now'}</span>
          </button>
        </div>
      </div>

      {/* Summary Metrics Strip (Single-Elevation Hairline Dividers, Tabular Numerals) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#e1edf9] font-mono tabular-nums">
        <div className="py-1 sm:pr-4">
          <div className="text-[11px] text-[#627d98] font-medium">Fastest MEV Relay</div>
          <div className="text-base font-bold text-[#059669] mt-0.5">
            {data?.summary.fastestRelayMs != null ? `${data.summary.fastestRelayMs} ms` : '—'}
          </div>
          <div className="text-[11px] text-[#627d98] truncate">
            {data?.summary.fastestRelayName || 'Measuring routes...'}
          </div>
        </div>

        <div className="py-1 sm:px-4">
          <div className="text-[11px] text-[#627d98] font-medium">Mean Engine → Relay RTT</div>
          <div className="text-base font-bold text-[#0c2340] mt-0.5">
            {data?.summary.avgEngineToRelayMs != null
              ? `${data.summary.avgEngineToRelayMs} ms`
              : '—'}
          </div>
          <div className="text-[11px] text-[#627d98]">
            Across {data?.summary.totalRelays ?? 5} private builder endpoints
          </div>
        </div>

        <div className="py-1 sm:px-4">
          <div className="text-[11px] text-[#627d98] font-medium">Client ↔ Engine Link</div>
          <div className="text-base font-bold text-[#0284c7] mt-0.5">
            {clientEnginePingMs != null ? `${clientEnginePingMs} ms` : '—'}
          </div>
          <div className="text-[11px] text-[#627d98]">
            Probe cycle {data?.probeDurationMs ?? '—'} ms total
          </div>
        </div>

        <div className="py-1 sm:pl-4">
          <div className="text-[11px] text-[#627d98] font-medium">Relay Mesh Status</div>
          <div className="text-base font-bold text-[#059669] mt-0.5 flex items-center gap-1.5">
            <Activity className="w-4 h-4 text-[#059669]" />
            <span>
              {data ? `${data.summary.connectedCount} / ${data.summary.totalRelays} Online` : 'Connecting'}
            </span>
          </div>
          <div className="text-[11px] text-[#627d98]">
            {autoPingEnabled ? `Auto-ping every ${cadenceMs / 1000}s` : 'Auto-ping paused'}
          </div>
        </div>
      </div>

      {/* Error State Banner */}
      {errorMsg && (
        <div className="p-3 bg-[#fef2f2] border border-[#fecaca] rounded-[4px] flex items-center justify-between gap-3 text-xs text-[#b91c1c]">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Live ping check failed: {errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={runPingProbe}
            className="px-2.5 py-1 bg-[#ffffff] border border-[#fca5a5] rounded-[3px] font-semibold hover:bg-[#fee2e2] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Retry Ping
          </button>
        </div>
      )}

      {/* Main High-Density Telemetry Table */}
      <div className="overflow-x-auto border-t border-[#e1edf9] pt-2">
        {isLoading && !data ? (
          <div className="space-y-2 py-2" aria-label="Loading relay latency measurements">
            {[0, 1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="h-10 bg-[#f4f8fd] rounded-[4px] animate-pulse"
              />
            ))}
          </div>
        ) : activeTab === 'relays' ? (
          data && data.relays.length > 0 ? (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#e1edf9] text-[11px] text-[#627d98] font-semibold">
                  <th className="py-2 pr-3 font-semibold">MEV Relay</th>
                  <th className="py-2 px-3 font-semibold">Endpoint &amp; Transport</th>
                  <th className="py-2 px-3 font-semibold">Ping History</th>
                  <th className="py-2 px-3 font-semibold text-right">Engine → Relay</th>
                  <th className="py-2 px-3 font-semibold text-right">Min / Avg / Jitter</th>
                  <th className="py-2 pl-3 font-semibold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef4fb]">
                {data.relays.map((relay) => (
                  <MemoizedRelayLatencyRow key={relay.id} relay={relay} />
                ))}
              </tbody>
            </table>
          ) : (
            <div className="py-8 text-center text-xs text-[#627d98] space-y-2">
              <p>No MEV relay telemetry records available yet.</p>
              <button
                type="button"
                onClick={runPingProbe}
                className="px-3 py-1.5 bg-[#edf4fc] text-[#0284c7] border border-[#cde0f3] rounded-[4px] font-semibold cursor-pointer"
              >
                Run Initial Ping
              </button>
            </div>
          )
        ) : data && data.chainEnclaves.length > 0 ? (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#e1edf9] text-[11px] text-[#627d98] font-semibold">
                <th className="py-2 pr-3 font-semibold">Blockchain</th>
                <th className="py-2 px-3 font-semibold">Private Builder Enclave</th>
                <th className="py-2 px-3 font-semibold">Isolation Mode</th>
                <th className="py-2 px-3 font-semibold text-right">Engine → Enclave RTT</th>
                <th className="py-2 pl-3 font-semibold text-right">Connection</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef4fb]">
              {data.chainEnclaves.map((enclave) => (
                <MemoizedChainEnclaveRow key={enclave.networkId} enclave={enclave} />
              ))}
            </tbody>
          </table>
        ) : (
          <div className="py-8 text-center text-xs text-[#627d98]">
            No blockchain enclave ping data available.
          </div>
        )}
      </div>
    </section>
  );
};
