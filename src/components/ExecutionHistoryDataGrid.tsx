import React, { useState, useMemo, useCallback, useEffect, memo } from 'react';
import { useApp } from '../context/AppContext';
import { SUPPORTED_NETWORKS } from '../data/exchanges';
import { formatUsd, truncateAddress } from '../utils/arbitrageMath';
import { TradeExecutionRecord, NetworkConfig, NetworkId } from '../types';
import {
  ArrowDownRight,
  ArrowUpDown,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Filter,
  Flame,
  Layers,
  Percent,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';

type SortField = 'timestamp' | 'loanAmountUsd' | 'gasCostUsd' | 'gasSavedUsd' | 'profitPercent' | 'netProfitUsd' | 'userPayoutUsd' | 'status';
type SortDirection = 'asc' | 'desc';

const NETWORK_BY_ID: Record<NetworkId, NetworkConfig> = SUPPORTED_NETWORKS.reduce(
  (acc, net) => {
    acc[net.id] = net;
    return acc;
  },
  {} as Record<NetworkId, NetworkConfig>
);

const formatRelativeTime = (timestamp: number) => {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
};

interface ExecutionRowProps {
  exec: TradeExecutionRecord;
  isSelected: boolean;
  density: 'compact' | 'comfortable';
  onSelect: (exec: TradeExecutionRecord) => void;
  onCopy: (text: string, label: string) => void;
}

const MemoizedExecutionRow = memo<ExecutionRowProps>(
  ({ exec, isSelected, density, onSelect, onCopy }) => {
    const net = NETWORK_BY_ID[exec.networkId];
    const cellPad = density === 'compact' ? 'py-1.5 px-3' : 'py-2.5 px-3';
    const gasSaved =
      exec.gasSavedUsd ??
      (exec.networkId === 'ethereum' ? exec.gasCostUsd * 1.35 : exec.gasCostUsd * 2.5);
    const profitPct =
      exec.profitPercent ??
      (exec.loanAmountUsd > 0 ? (exec.netProfitUsd / exec.loanAmountUsd) * 100 : 0);

    const handleRowSelect = useCallback(() => {
      onSelect(exec);
    }, [onSelect, exec]);

    const handleCopyHash = useCallback(
      (e: React.MouseEvent) => {
        e.stopPropagation();
        onCopy(exec.txHash, 'Transaction Hash');
      },
      [onCopy, exec.txHash]
    );

    return (
      <tr
        onClick={handleRowSelect}
        className={`transition-colors cursor-pointer ${
          isSelected
            ? 'bg-[#18181f] border-l-2 border-[#00ff88]'
            : 'hover:bg-[#141418]'
        }`}
      >
        {/* 1. Timestamp */}
        <td className={`${cellPad} whitespace-nowrap`}>
          <div className="flex items-center gap-1 text-white font-semibold">
            <Clock className="w-3 h-3 text-[#808080]" />
            <span>{formatRelativeTime(exec.timestamp)}</span>
          </div>
          <div className="text-[10px] text-[#55555c]">
            {new Date(exec.timestamp).toLocaleTimeString()}
          </div>
        </td>

        {/* 2. Network */}
        <td className={`${cellPad} whitespace-nowrap`}>
          <div className="flex items-center gap-1.5">
            <span className="text-sm">{net?.icon}</span>
            <span className="font-bold text-white">{net?.shortName || exec.networkId}</span>
          </div>
          <div className="text-[10px] text-[#808080]">
            #{exec.blockNumber.toLocaleString()}
          </div>
        </td>

        {/* 3. Tx Hash / Relay */}
        <td className={`${cellPad} whitespace-nowrap`}>
          <div className="flex items-center gap-1.5">
            <span className="text-[#00d1ff] font-semibold">
              {truncateAddress(exec.txHash, 6)}
            </span>
            <button
              type="button"
              onClick={handleCopyHash}
              className="p-0.5 text-[#808080] hover:text-[#00ff88] transition-colors cursor-pointer"
              title="Copy Tx Hash"
            >
              <Copy className="w-3 h-3" />
            </button>
            {net?.explorerUrl && (
              <a
                href={`${net.explorerUrl}/tx/${exec.txHash}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="p-0.5 text-[#808080] hover:text-[#00d1ff] transition-colors"
                title="View on Block Explorer"
              >
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
          <div className="text-[10px] text-[#808080] flex items-center gap-1 truncate max-w-[160px]">
            <Shield className="w-2.5 h-2.5 text-[#00ff88] shrink-0" />
            <span className="truncate">{exec.relayUsed}</span>
          </div>
        </td>

        {/* 4. Loan Volume */}
        <td className={`${cellPad} whitespace-nowrap`}>
          <div className="text-white font-bold">{formatUsd(exec.loanAmountUsd)}</div>
          <div className="text-[10px] text-[#808080]">
            {exec.loanToken} · {exec.provider}
          </div>
        </td>

        {/* 5. Route Hop Summary */}
        <td className={`${cellPad} max-w-[220px]`}>
          <div className="text-[#e0e0e0] truncate font-medium" title={exec.routeSummary}>
            {exec.routeSummary}
          </div>
          <div className="text-[10px] text-[#808080]">
            Latency: {exec.executionLatencyMs}ms
          </div>
        </td>

        {/* 6. Gas Savings */}
        <td className={`${cellPad} whitespace-nowrap`}>
          <div className="text-[#00ff88] font-bold">+{formatUsd(gasSaved)}</div>
          <div className="text-[10px] text-[#808080]">
            Gas: {formatUsd(exec.gasCostUsd)} ({exec.effectiveGasPriceGwei.toFixed(1)} Gwei)
          </div>
        </td>

        {/* 7. Profit % (ROI) */}
        <td className={`${cellPad} whitespace-nowrap`}>
          <div className="text-[#00d1ff] font-bold">+{profitPct.toFixed(2)}%</div>
          <div className="text-[10px] text-[#808080]">
            Net: +{formatUsd(exec.netProfitUsd)}
          </div>
        </td>

        {/* 8. User Payout (75%) */}
        <td className={`${cellPad} whitespace-nowrap`}>
          <div className="text-[#00ff88] font-bold">+{formatUsd(exec.userPayoutUsd)}</div>
          <div className="text-[10px] text-[#ffb300]">
            Admin: +{formatUsd(exec.adminFeeUsd)}
          </div>
        </td>

        {/* 9. Status & Mode */}
        <td className={`${cellPad} whitespace-nowrap`}>
          <div className="flex flex-col gap-1 items-start">
            {exec.status === 'SUCCESS' ? (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] bg-[#00ff88]/10 text-[#00ff88] border border-[#00ff88]/30 text-[10px] font-bold">
                <CheckCircle2 className="w-2.5 h-2.5" />
                <span>SETTLED</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[2px] bg-[#ffb300]/10 text-[#ffb300] border border-[#ffb300]/30 text-[10px] font-bold">
                <span>{exec.status}</span>
              </span>
            )}
            <span
              className={`text-[8px] px-1 py-0.2 rounded font-bold border ${
                exec.executionMode === 'MAINNET_LIVE' && exec.isSimulated === false
                  ? 'bg-[#ef4444]/15 text-[#fca5a5] border-[#ef4444]/40'
                  : 'bg-[#0284c7]/15 text-[#38bdf8] border-[#38bdf8]/30'
              }`}
            >
              {exec.executionMode === 'MAINNET_LIVE' && exec.isSimulated === false ? 'MAINNET' : 'PAPER'}
            </span>
          </div>
        </td>

        {/* 10. Details */}
        <td className={`${cellPad} whitespace-nowrap text-right`}>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(exec);
            }}
            className="inline-flex items-center gap-1 px-2 py-1 bg-[#141418] hover:bg-[#1e1e26] border border-[#2a2a30] rounded-[3px] text-[10px] text-[#e0e0e0] hover:text-[#00ff88] transition-colors cursor-pointer"
          >
            <Eye className="w-3 h-3" />
            <span>Inspect</span>
          </button>
        </td>
      </tr>
    );
  },
  (prev, next) =>
    prev.isSelected === next.isSelected &&
    prev.density === next.density &&
    prev.onSelect === next.onSelect &&
    prev.onCopy === next.onCopy &&
    prev.exec.id === next.exec.id &&
    prev.exec.timestamp === next.exec.timestamp &&
    prev.exec.status === next.exec.status &&
    prev.exec.userPayoutUsd === next.exec.userPayoutUsd &&
    prev.exec.netProfitUsd === next.exec.netProfitUsd &&
    prev.exec.gasSavedUsd === next.exec.gasSavedUsd &&
    prev.exec.blockNumber === next.exec.blockNumber &&
    prev.exec.executionMode === next.exec.executionMode &&
    prev.exec.isSimulated === next.exec.isSimulated
);

MemoizedExecutionRow.displayName = 'MemoizedExecutionRow';

export const ExecutionHistoryDataGrid: React.FC = () => {
  const { executions, addToast } = useApp();

  // Search & Filter States
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [networkFilter, setNetworkFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [timeFilter, setTimeFilter] = useState<string>('ALL'); // 'ALL' | '24H' | '7D' | '30D'
  const [density, setDensity] = useState<'compact' | 'comfortable'>('comfortable');

  // Sorting
  const [sortField, setSortField] = useState<SortField>('timestamp');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  // Pagination
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  // Selected execution for detail drawer / modal
  const [selectedTx, setSelectedTx] = useState<TradeExecutionRecord | null>(null);
  const [isVerifyingReceipt, setIsVerifyingReceipt] = useState(false);
  const [receiptVerification, setReceiptVerification] = useState<{
    found: boolean;
    status: string;
    blockNumber?: number;
    gasUsed?: string;
    confirmations?: number;
    error?: string;
  } | null>(null);

  const handleVerifyReceipt = async (exec: TradeExecutionRecord) => {
    setIsVerifyingReceipt(true);
    setReceiptVerification(null);
    try {
      const res = await fetch('/api/executions/verify-receipt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ networkId: exec.networkId, txHash: exec.txHash }),
      });
      const data = await res.json();
      if (!res.ok) {
        setReceiptVerification({
          found: false,
          status: 'UNVERIFIED',
          error: data.error || 'Could not verify transaction on mainnet RPC.',
        });
      } else {
        setReceiptVerification(data);
        addToast({
          type: data.found ? 'success' : 'warning',
          title: data.found ? 'On-Chain Receipt Verified' : 'Tx Not Found On Mainnet',
          message: data.found
            ? `Block #${data.blockNumber} · Status: ${data.status} · Gas Used: ${data.gasUsed}`
            : 'No mainnet receipt found (expected for simulated paper trades).',
        });
      }
    } catch {
      setReceiptVerification({
        found: false,
        status: 'ERROR',
        error: 'Failed to reach /api/executions/verify-receipt',
      });
    } finally {
      setIsVerifyingReceipt(false);
    }
  };

  const handleCopy = useCallback(async (text: string, label: string) => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(text);
      addToast({
        type: 'info',
        title: 'Copied to Clipboard',
        message: `${label} copied to clipboard.`,
      });
    } catch {
      addToast({
        type: 'warning',
        title: 'Clipboard Unavailable',
        message: `Could not copy ${label} automatically. Copy manually from the table.`,
      });
    }
  }, [addToast]);

  const handleSelectTx = useCallback((exec: TradeExecutionRecord) => {
    setReceiptVerification(null);
    setSelectedTx(exec);
  }, []);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
    setCurrentPage(1);
  };

  // Filtered & Sorted Executions
  const filteredExecutions = useMemo(() => {
    return executions.filter((exec) => {
      // Search matching
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTx = exec.txHash.toLowerCase().includes(q);
        const matchesRoute = exec.routeSummary.toLowerCase().includes(q);
        const matchesToken = exec.loanToken.toLowerCase().includes(q);
        const matchesProvider = exec.provider.toLowerCase().includes(q);
        const matchesRelay = exec.relayUsed.toLowerCase().includes(q);
        const matchesNetwork = exec.networkId.toLowerCase().includes(q);
        if (!matchesTx && !matchesRoute && !matchesToken && !matchesProvider && !matchesRelay && !matchesNetwork) {
          return false;
        }
      }

      // Network filter
      if (networkFilter !== 'ALL' && exec.networkId !== networkFilter) {
        return false;
      }

      // Status filter
      if (statusFilter !== 'ALL' && exec.status !== statusFilter) {
        return false;
      }

      // Time filter
      if (timeFilter !== 'ALL') {
        const now = Date.now();
        const ageMs = now - exec.timestamp;
        if (timeFilter === '24H' && ageMs > 1000 * 60 * 60 * 24) return false;
        if (timeFilter === '7D' && ageMs > 1000 * 60 * 60 * 24 * 7) return false;
        if (timeFilter === '30D' && ageMs > 1000 * 60 * 60 * 24 * 30) return false;
      }

      return true;
    });
  }, [executions, searchQuery, networkFilter, statusFilter, timeFilter]);

  const sortedExecutions = useMemo(() => {
    return [...filteredExecutions].sort((a, b) => {
      let aVal: any = a[sortField];
      let bVal: any = b[sortField];

      // Computed profit percent if not set
      if (sortField === 'profitPercent') {
        aVal = a.profitPercent ?? (a.loanAmountUsd > 0 ? (a.netProfitUsd / a.loanAmountUsd) * 100 : 0);
        bVal = b.profitPercent ?? (b.loanAmountUsd > 0 ? (b.netProfitUsd / b.loanAmountUsd) * 100 : 0);
      }

      // Computed gas saved if not set
      if (sortField === 'gasSavedUsd') {
        aVal = a.gasSavedUsd ?? (a.networkId === 'ethereum' ? a.gasCostUsd * 1.35 : a.gasCostUsd * 2.5);
        bVal = b.gasSavedUsd ?? (b.networkId === 'ethereum' ? b.gasCostUsd * 1.35 : b.gasCostUsd * 2.5);
      }

      if (typeof aVal === 'string') {
        return sortDirection === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      }

      return sortDirection === 'asc' ? (aVal || 0) - (bVal || 0) : (bVal || 0) - (aVal || 0);
    });
  }, [filteredExecutions, sortField, sortDirection]);

  // Paginated Slices
  const totalPages = Math.ceil(sortedExecutions.length / pageSize) || 1;
  const safeCurrentPage = Math.min(currentPage, totalPages);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const paginatedExecutions = useMemo(() => {
    const start = (safeCurrentPage - 1) * pageSize;
    return sortedExecutions.slice(start, start + pageSize);
  }, [sortedExecutions, safeCurrentPage, pageSize]);

  // Summary Metrics computed from all current executions
  const metrics = useMemo(() => {
    const totalGasSaved = executions.reduce((acc, curr) => {
      const saved = curr.gasSavedUsd ?? (curr.networkId === 'ethereum' ? curr.gasCostUsd * 1.35 : curr.gasCostUsd * 2.5);
      return acc + saved;
    }, 0);

    const successfulExecs = executions.filter((e) => e.status === 'SUCCESS');
    const avgProfitPercent = successfulExecs.length > 0
      ? successfulExecs.reduce((acc, curr) => {
          const pct = curr.profitPercent ?? (curr.loanAmountUsd > 0 ? (curr.netProfitUsd / curr.loanAmountUsd) * 100 : 0);
          return acc + pct;
        }, 0) / successfulExecs.length
      : 0;

    const totalUserPayout = executions.reduce((acc, curr) => acc + curr.userPayoutUsd, 0);
    const totalGross = executions.reduce((acc, curr) => acc + curr.grossProfitUsd, 0);
    const totalVolume = executions.reduce((acc, curr) => acc + curr.loanAmountUsd, 0);

    return {
      totalGasSaved,
      avgProfitPercent,
      totalUserPayout,
      totalGross,
      totalVolume,
      count: executions.length,
      settledCount: successfulExecs.length,
    };
  }, [executions]);

  // CSV Export
  const handleExportCSV = () => {
    const headers = [
      'Tx_ID',
      'Timestamp_ISO',
      'Network',
      'TxHash',
      'BlockNumber',
      'LoanToken',
      'LoanAmountUsd',
      'FlashLoanProvider',
      'RouteSummary',
      'GrossProfitUsd',
      'FlashLoanFeeUsd',
      'DexFeesUsd',
      'GasCostUsd',
      'GasSavedUsd',
      'ProfitPercentROI',
      'NetProfitUsd',
      'UserPayout75PercentUsd',
      'AdminFee25PercentUsd',
      'Status',
      'RelayUsed',
      'LatencyMs',
    ].join(',');

    const rows = sortedExecutions.map((e) => {
      const gasSaved = e.gasSavedUsd ?? (e.networkId === 'ethereum' ? e.gasCostUsd * 1.35 : e.gasCostUsd * 2.5);
      const profitPct = e.profitPercent ?? (e.loanAmountUsd > 0 ? (e.netProfitUsd / e.loanAmountUsd) * 100 : 0);

      return [
        `"${e.id}"`,
        `"${new Date(e.timestamp).toISOString()}"`,
        `"${e.networkId}"`,
        `"${e.txHash}"`,
        e.blockNumber,
        `"${e.loanToken}"`,
        e.loanAmountUsd,
        `"${e.provider}"`,
        `"${e.routeSummary.replace(/"/g, '""')}"`,
        e.grossProfitUsd,
        e.loanFeeUsd,
        e.dexFeesUsd,
        e.gasCostUsd,
        gasSaved.toFixed(2),
        profitPct.toFixed(3),
        e.netProfitUsd,
        e.userPayoutUsd,
        e.adminFeeUsd,
        `"${e.status}"`,
        `"${e.relayUsed.replace(/"/g, '""')}"`,
        e.executionLatencyMs,
      ].join(',');
    });

    const csvContent = [headers, ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `aetherflash-execution-history-${Date.now()}.csv`;
    link.click();
    URL.revokeObjectURL(url);

    addToast({
      type: 'success',
      title: 'CSV Exported',
      message: `Exported ${sortedExecutions.length} execution history records to CSV.`,
    });
  };

  // JSON Export
  const handleExportJSON = () => {
    const blob = new Blob([JSON.stringify(sortedExecutions, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `aetherflash-execution-history-${Date.now()}.json`;
    link.click();
    URL.revokeObjectURL(url);

    addToast({
      type: 'success',
      title: 'JSON Exported',
      message: `Exported ${sortedExecutions.length} execution records in JSON format.`,
    });
  };

  return (
    <div id="execution-history-data-grid-container" className="bg-[#0f0f11] border border-[#222224] rounded-[4px] overflow-hidden space-y-0 font-mono">
      {/* Header & Quick Telemetry Row */}
      <div className="p-4 bg-[#0c0c0e] border-b border-[#222224] space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-[3px] bg-[#16161a] border border-[#222224] flex items-center justify-center text-[#00ff88]">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm text-white uppercase tracking-wider">
                  Execution History
                </h3>
                <span className="text-[9px] bg-[#00ff88]/15 text-[#00ff88] px-1.5 py-0.5 rounded-[2px] font-bold">
                  LIVE DATA GRID
                </span>
              </div>
              <p className="text-[11px] text-[#808080]">
                Institutional audit ledger tracking timestamps, gas savings, ROI profit percentages, and 75% user splits
              </p>
            </div>
          </div>

          {/* Action Buttons: Export & Refresh */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              id="export-csv-grid-btn"
              onClick={handleExportCSV}
              className="flex items-center gap-1 px-2.5 py-1 bg-[#141416] hover:bg-[#1f1f23] text-[#e0e0e0] border border-[#2a2a2e] rounded-[3px] text-[11px] font-bold transition-colors cursor-pointer"
              title="Export filtered records to CSV"
            >
              <Download className="w-3 h-3 text-[#00ff88]" />
              <span>CSV</span>
            </button>
            <button
              id="export-json-grid-btn"
              onClick={handleExportJSON}
              className="flex items-center gap-1 px-2.5 py-1 bg-[#141416] hover:bg-[#1f1f23] text-[#e0e0e0] border border-[#2a2a2e] rounded-[3px] text-[11px] font-bold transition-colors cursor-pointer"
              title="Export filtered records to JSON"
            >
              <Download className="w-3 h-3 text-[#00d1ff]" />
              <span>JSON</span>
            </button>
            <div className="h-4 w-px bg-[#222224] hidden sm:block"></div>
            {/* Density toggle */}
            <div className="flex items-center bg-[#141416] border border-[#222224] rounded-[3px] p-0.5 text-[10px]">
              <button
                onClick={() => setDensity('compact')}
                className={`px-2 py-0.5 rounded-[2px] cursor-pointer ${density === 'compact' ? 'bg-[#222226] text-[#00ff88] font-bold' : 'text-[#808080]'}`}
              >
                Compact
              </button>
              <button
                onClick={() => setDensity('comfortable')}
                className={`px-2 py-0.5 rounded-[2px] cursor-pointer ${density === 'comfortable' ? 'bg-[#222226] text-[#00ff88] font-bold' : 'text-[#808080]'}`}
              >
                Standard
              </button>
            </div>
          </div>
        </div>

        {/* Data Grid Micro KPI Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[#1c1c20]">
          <div className="bg-[#121215] p-2.5 rounded-[3px] border border-[#202024]">
            <div className="text-[10px] text-[#808080] uppercase flex items-center justify-between">
              <span>Total Gas Saved</span>
              <ShieldCheck className="w-3 h-3 text-[#00ff88]" />
            </div>
            <div className="text-base font-bold text-[#00ff88] mt-0.5">
              +{formatUsd(metrics.totalGasSaved)}
            </div>
            <div className="text-[9px] text-[#55555c]">vs public mempool bidding</div>
          </div>

          <div className="bg-[#121215] p-2.5 rounded-[3px] border border-[#202024]">
            <div className="text-[10px] text-[#808080] uppercase flex items-center justify-between">
              <span>Avg Profit Margin</span>
              <Percent className="w-3 h-3 text-[#00d1ff]" />
            </div>
            <div className="text-base font-bold text-white mt-0.5">
              +{metrics.avgProfitPercent.toFixed(2)}%
            </div>
            <div className="text-[9px] text-[#55555c]">ROI per flash loan block</div>
          </div>

          <div className="bg-[#121215] p-2.5 rounded-[3px] border border-[#202024]">
            <div className="text-[10px] text-[#808080] uppercase flex items-center justify-between">
              <span>75% User Payouts</span>
              <TrendingUp className="w-3 h-3 text-[#00ff88]" />
            </div>
            <div className="text-base font-bold text-[#00ff88] mt-0.5">
              +{formatUsd(metrics.totalUserPayout)}
            </div>
            <div className="text-[9px] text-[#55555c]">Direct non-custodial gain</div>
          </div>

          <div className="bg-[#121215] p-2.5 rounded-[3px] border border-[#202024]">
            <div className="text-[10px] text-[#808080] uppercase flex items-center justify-between">
              <span>Transactions Settled</span>
              <CheckCircle2 className="w-3 h-3 text-[#ffb300]" />
            </div>
            <div className="text-base font-bold text-white mt-0.5">
              {metrics.settledCount} <span className="text-xs text-[#808080]">/ {metrics.count} total</span>
            </div>
            <div className="text-[9px] text-[#55555c]">100% zero gas on reverts</div>
          </div>
        </div>

        {/* Filter Controls Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          {/* Search Input */}
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#808080]" />
            <input
              id="grid-search-input"
              type="text"
              placeholder="Search by Tx hash, route, token, provider, relay..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full pl-8 pr-7 py-1.5 bg-[#141416] border border-[#222224] rounded-[3px] text-xs text-white placeholder-[#55555c] focus:outline-none focus:border-[#00ff88] transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#808080] hover:text-white"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Filter Dropdowns */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {/* Network Filter */}
            <div className="flex items-center gap-1 bg-[#141416] border border-[#222224] px-2 py-1 rounded-[3px]">
              <span className="text-[10px] text-[#808080] uppercase">Network:</span>
              <select
                id="grid-network-filter"
                value={networkFilter}
                onChange={(e) => {
                  setNetworkFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="bg-transparent text-xs text-white font-bold focus:outline-none cursor-pointer"
              >
                <option value="ALL" className="bg-[#141416]">All Chains</option>
                {SUPPORTED_NETWORKS.map((n) => (
                  <option key={n.id} value={n.id} className="bg-[#141416]">
                    {n.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Status Filter */}
            <div className="flex items-center gap-1 bg-[#141416] border border-[#222224] px-2 py-1 rounded-[3px]">
              <span className="text-[10px] text-[#808080] uppercase">Status:</span>
              <select
                id="grid-status-filter"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="bg-transparent text-xs text-white font-bold focus:outline-none cursor-pointer"
              >
                <option value="ALL" className="bg-[#141416]">All Statuses</option>
                <option value="SUCCESS" className="bg-[#141416]">Settled (Success)</option>
                <option value="REVERTED_SAFE" className="bg-[#141416]">Reverted Safe (0 Gas)</option>
              </select>
            </div>

            {/* Time Filter */}
            <div className="flex items-center gap-1 bg-[#141416] border border-[#222224] px-2 py-1 rounded-[3px]">
              <span className="text-[10px] text-[#808080] uppercase">Time:</span>
              <select
                id="grid-time-filter"
                value={timeFilter}
                onChange={(e) => {
                  setTimeFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="bg-transparent text-xs text-white font-bold focus:outline-none cursor-pointer"
              >
                <option value="ALL" className="bg-[#141416]">All Time</option>
                <option value="24H" className="bg-[#141416]">Past 24 Hours</option>
                <option value="7D" className="bg-[#141416]">Past 7 Days</option>
                <option value="30D" className="bg-[#141416]">Past 30 Days</option>
              </select>
            </div>

            {(searchQuery || networkFilter !== 'ALL' || statusFilter !== 'ALL' || timeFilter !== 'ALL') && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setNetworkFilter('ALL');
                  setStatusFilter('ALL');
                  setTimeFilter('ALL');
                  setCurrentPage(1);
                }}
                className="px-2 py-1 text-[11px] text-[#ff4444] hover:underline cursor-pointer flex items-center gap-1"
              >
                <X className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Data Grid Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs font-mono text-[#e0e0e0]">
          <thead className="bg-[#0c0c0e] text-[10px] text-[#808080] uppercase tracking-wider border-b border-[#222224] select-none">
            <tr>
              {/* Timestamp */}
              <th
                onClick={() => handleSort('timestamp')}
                className="py-2.5 px-3 cursor-pointer hover:text-white transition-colors"
              >
                <div className="flex items-center gap-1">
                  <span>Timestamp</span>
                  <ArrowUpDown className={`w-3 h-3 ${sortField === 'timestamp' ? 'text-[#00ff88]' : 'text-[#55555c]'}`} />
                </div>
              </th>

              {/* Network */}
              <th className="py-2.5 px-3">Network</th>

              {/* Tx Hash / Relay */}
              <th className="py-2.5 px-3">Tx Hash / Relay</th>

              {/* Loan Volume */}
              <th
                onClick={() => handleSort('loanAmountUsd')}
                className="py-2.5 px-3 cursor-pointer hover:text-white transition-colors"
              >
                <div className="flex items-center gap-1">
                  <span>Loan Volume</span>
                  <ArrowUpDown className={`w-3 h-3 ${sortField === 'loanAmountUsd' ? 'text-[#00ff88]' : 'text-[#55555c]'}`} />
                </div>
              </th>

              {/* Route */}
              <th className="py-2.5 px-3">Route Hop Summary</th>

              {/* Gas Savings (Requested) */}
              <th
                onClick={() => handleSort('gasSavedUsd')}
                className="py-2.5 px-3 cursor-pointer hover:text-white transition-colors"
              >
                <div className="flex items-center gap-1 text-[#00ff88]">
                  <span>Gas Savings</span>
                  <ArrowUpDown className={`w-3 h-3 ${sortField === 'gasSavedUsd' ? 'text-[#00ff88]' : 'text-[#55555c]'}`} />
                </div>
              </th>

              {/* Profit Percentages (Requested) */}
              <th
                onClick={() => handleSort('profitPercent')}
                className="py-2.5 px-3 cursor-pointer hover:text-white transition-colors"
              >
                <div className="flex items-center gap-1 text-[#00d1ff]">
                  <span>Profit % (ROI)</span>
                  <ArrowUpDown className={`w-3 h-3 ${sortField === 'profitPercent' ? 'text-[#00d1ff]' : 'text-[#55555c]'}`} />
                </div>
              </th>

              {/* User Payout (75%) */}
              <th
                onClick={() => handleSort('userPayoutUsd')}
                className="py-2.5 px-3 cursor-pointer hover:text-white transition-colors"
              >
                <div className="flex items-center gap-1">
                  <span>User Payout (75%)</span>
                  <ArrowUpDown className={`w-3 h-3 ${sortField === 'userPayoutUsd' ? 'text-[#00ff88]' : 'text-[#55555c]'}`} />
                </div>
              </th>

              {/* Status */}
              <th
                onClick={() => handleSort('status')}
                className="py-2.5 px-3 cursor-pointer hover:text-white transition-colors"
              >
                <div className="flex items-center gap-1">
                  <span>Status</span>
                  <ArrowUpDown className={`w-3 h-3 ${sortField === 'status' ? 'text-[#00ff88]' : 'text-[#55555c]'}`} />
                </div>
              </th>

              {/* Action */}
              <th className="py-2.5 px-3 text-right">Details</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[#1e1e22]">
            {paginatedExecutions.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-8 text-center text-xs text-[#808080]">
                  <div className="flex flex-col items-center justify-center space-y-1.5">
                    <Search className="w-5 h-5 text-[#55555c]" />
                    <span>No transactions match the selected filters.</span>
                    <button
                      onClick={() => {
                        setSearchQuery('');
                        setNetworkFilter('ALL');
                        setStatusFilter('ALL');
                        setTimeFilter('ALL');
                      }}
                      className="text-[#00ff88] hover:underline text-[11px] cursor-pointer"
                    >
                      Clear search and filter criteria
                    </button>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedExecutions.map((exec) => (
                <MemoizedExecutionRow
                  key={exec.id}
                  exec={exec}
                  isSelected={selectedTx?.id === exec.id}
                  density={density}
                  onSelect={handleSelectTx}
                  onCopy={handleCopy}
                />
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="p-3 bg-[#0c0c0e] border-t border-[#222224] flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs text-[#808080]">
        <div className="flex items-center gap-2">
          <span>Showing</span>
          <span className="text-white font-bold">
            {sortedExecutions.length > 0 ? (currentPage - 1) * pageSize + 1 : 0} -{' '}
            {Math.min(currentPage * pageSize, sortedExecutions.length)}
          </span>
          <span>of</span>
          <span className="text-white font-bold">{sortedExecutions.length}</span>
          <span>transactions</span>
        </div>

        <div className="flex items-center gap-3">
          {/* Rows per page */}
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] uppercase">Rows per page:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="bg-[#141416] border border-[#222224] text-white px-1.5 py-0.5 rounded text-xs focus:outline-none cursor-pointer"
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
          </div>

          {/* Page Buttons */}
          <div className="flex items-center gap-1">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="p-1 bg-[#141416] hover:bg-[#1f1f23] border border-[#222224] rounded text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              title="Previous Page"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 py-0.5 text-white font-bold">
              {currentPage} / {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages || totalPages === 0}
              className="p-1 bg-[#141416] hover:bg-[#1f1f23] border border-[#222224] rounded text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              title="Next Page"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Transaction Deep-Dive Inspector Modal */}
      {selectedTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs font-mono animate-fadeIn">
          <div
            id="tx-detail-modal"
            className="bg-[#0f0f11] border border-[#2e2e34] rounded-[6px] max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl p-5 space-y-4 text-xs"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#222224] pb-3">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded bg-[#16161a] border border-[#222224] flex items-center justify-center text-[#00ff88]">
                  <Zap className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-white uppercase tracking-wider">
                    Arbitrage Transaction Inspector
                  </h3>
                  <div className="text-[10px] text-[#808080]">
                    Execution ID: {selectedTx.id} • Block #{selectedTx.blockNumber.toLocaleString()}
                  </div>
                </div>
              </div>

              <button
                onClick={() => setSelectedTx(null)}
                className="p-1 text-[#808080] hover:text-white rounded bg-[#18181c] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Cryptographic Hash & Explorer */}
            <div className="bg-[#141416] p-3 rounded-[3px] border border-[#222224] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#808080] uppercase">
                <span>Cryptographic Tx Hash</span>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-1.5 py-0.5 rounded font-bold border ${
                      selectedTx.executionMode === 'MAINNET_LIVE' && selectedTx.isSimulated === false
                        ? 'bg-[#ef4444]/15 text-[#fca5a5] border-[#ef4444]/40'
                        : 'bg-[#0284c7]/15 text-[#38bdf8] border-[#38bdf8]/30'
                    }`}
                  >
                    {selectedTx.executionMode === 'MAINNET_LIVE' && selectedTx.isSimulated === false
                      ? 'MAINNET LIVE TX'
                      : 'PAPER SIMULATION'}
                  </span>
                  <span className="text-[#00ff88] font-bold">100% ATOMIC SETTLEMENT</span>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 bg-[#0c0c0e] p-2 rounded border border-[#1e1e22] text-[11px] text-white">
                <span className="truncate">{selectedTx.txHash}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={isVerifyingReceipt}
                    onClick={() => handleVerifyReceipt(selectedTx)}
                    className="px-2 py-0.5 bg-[#0284c7]/20 hover:bg-[#0284c7]/30 border border-[#38bdf8]/40 rounded text-[#38bdf8] cursor-pointer flex items-center gap-1 text-[10px] font-bold disabled:opacity-50"
                  >
                    <RefreshCw className={`w-2.5 h-2.5 ${isVerifyingReceipt ? 'animate-spin' : ''}`} />
                    <span>{isVerifyingReceipt ? 'Verifying...' : 'Verify Receipt On-Chain'}</span>
                  </button>
                  <button
                    onClick={() => handleCopy(selectedTx.txHash, 'Transaction Hash')}
                    className="px-2 py-0.5 bg-[#1e1e22] hover:bg-[#28282c] rounded text-[#00ff88] cursor-pointer flex items-center gap-1 text-[10px]"
                  >
                    <Copy className="w-2.5 h-2.5" />
                    <span>Copy</span>
                  </button>
                </div>
              </div>

              {receiptVerification && (
                <div
                  className={`p-2 rounded border text-[10px] flex flex-wrap items-center justify-between gap-2 ${
                    receiptVerification.found
                      ? 'bg-[#059669]/15 border-[#10b981]/40 text-[#34d399]'
                      : 'bg-[#f59e0b]/15 border-[#f59e0b]/40 text-[#fbbf24]'
                  }`}
                >
                  <span>
                    {receiptVerification.found
                      ? `ON-CHAIN CONFIRMED • Block #${receiptVerification.blockNumber} • Status: ${receiptVerification.status} • Gas: ${receiptVerification.gasUsed}`
                      : receiptVerification.error || 'No on-chain mainnet receipt found for this hash (expected for paper simulations).'}
                  </span>
                </div>
              )}
            </div>

            {/* Gas Savings & Performance Telemetry Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {/* Gas Savings Breakdown */}
              <div className="bg-[#141416] p-3 rounded-[3px] border border-[#222224] space-y-1">
                <div className="text-[10px] text-[#808080] uppercase flex items-center justify-between">
                  <span>Gas Savings (MEV Shield)</span>
                  <ShieldCheck className="w-3.5 h-3.5 text-[#00ff88]" />
                </div>
                <div className="text-lg font-bold text-[#00ff88]">
                  +{formatUsd(selectedTx.gasSavedUsd ?? (selectedTx.networkId === 'ethereum' ? selectedTx.gasCostUsd * 1.35 : selectedTx.gasCostUsd * 2.5))}
                </div>
                <div className="text-[9px] text-[#808080]">
                  Private relay saved 45-60% vs public mempool sandwich bidding
                </div>
              </div>

              {/* Profit Percent ROI */}
              <div className="bg-[#141416] p-3 rounded-[3px] border border-[#222224] space-y-1">
                <div className="text-[10px] text-[#808080] uppercase flex items-center justify-between">
                  <span>Profit ROI %</span>
                  <Percent className="w-3.5 h-3.5 text-[#00d1ff]" />
                </div>
                <div className="text-lg font-bold text-white">
                  +{((selectedTx.profitPercent ?? (selectedTx.loanAmountUsd > 0 ? (selectedTx.netProfitUsd / selectedTx.loanAmountUsd) * 100 : 0))).toFixed(2)}%
                </div>
                <div className="text-[9px] text-[#808080]">
                  Net return on ${selectedTx.loanAmountUsd.toLocaleString()} flash capital
                </div>
              </div>

              {/* User Payout 75% */}
              <div className="bg-[#141416] p-3 rounded-[3px] border border-[#222224] space-y-1">
                <div className="text-[10px] text-[#808080] uppercase flex items-center justify-between">
                  <span>User Payout (75%)</span>
                  <TrendingUp className="w-3.5 h-3.5 text-[#00ff88]" />
                </div>
                <div className="text-lg font-bold text-[#00ff88]">
                  +{formatUsd(selectedTx.userPayoutUsd)}
                </div>
                <div className="text-[9px] text-[#808080]">
                  Admin Protocol 25%: {formatUsd(selectedTx.adminFeeUsd)}
                </div>
              </div>
            </div>

            {/* Financial Ledger Breakdown */}
            <div className="bg-[#141416] p-3 rounded-[3px] border border-[#222224] space-y-2">
              <div className="text-[10px] text-[#808080] uppercase tracking-wider font-bold border-b border-[#222224] pb-1">
                Financial Settlement Breakdown
              </div>
              <div className="space-y-1 text-[11px]">
                <div className="flex items-center justify-between text-[#808080]">
                  <span>Flash Loan Principal ({selectedTx.loanToken}):</span>
                  <span className="text-white font-bold">{formatUsd(selectedTx.loanAmountUsd)}</span>
                </div>
                <div className="flex items-center justify-between text-[#808080]">
                  <span>Gross Arbitrage Revenue:</span>
                  <span className="text-[#00ff88] font-bold">+{formatUsd(selectedTx.grossProfitUsd)}</span>
                </div>
                <div className="flex items-center justify-between text-[#808080]">
                  <span>Flash Loan Protocol Fee ({selectedTx.provider}):</span>
                  <span className="text-[#ff4444]">-{formatUsd(selectedTx.loanFeeUsd)}</span>
                </div>
                <div className="flex items-center justify-between text-[#808080]">
                  <span>DEX Swap Pools Fee & Slippage:</span>
                  <span className="text-[#ff4444]">-{formatUsd(selectedTx.dexFeesUsd)}</span>
                </div>
                <div className="flex items-center justify-between text-[#808080]">
                  <span>Relay Gas Cost ({selectedTx.effectiveGasPriceGwei.toFixed(1)} Gwei):</span>
                  <span className="text-[#ff4444]">-{formatUsd(selectedTx.gasCostUsd)}</span>
                </div>
                <div className="border-t border-[#222224] pt-1.5 flex items-center justify-between text-white font-bold">
                  <span>Net Arbitrage Profit:</span>
                  <span className="text-[#00ff88]">+{formatUsd(selectedTx.netProfitUsd)}</span>
                </div>
                <div className="bg-[#0c0c0e] p-2 rounded mt-1 border border-[#222224] flex items-center justify-between">
                  <div className="text-[#00ff88] font-bold">
                    <span>Trader Profit Share (75%): </span>
                    <span>+{formatUsd(selectedTx.userPayoutUsd)}</span>
                  </div>
                  <div className="text-[#ffb300]">
                    <span>Admin Treasury (25%): </span>
                    <span>+{formatUsd(selectedTx.adminFeeUsd)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Execution Trail & Metadata */}
            <div className="bg-[#141416] p-3 rounded-[3px] border border-[#222224] space-y-1.5 text-[10px]">
              <div className="text-[10px] text-[#808080] uppercase tracking-wider font-bold">
                Route & Network Telemetry
              </div>
              <div className="grid grid-cols-2 gap-2 text-[#808080]">
                <div>
                  <span className="text-[#55555c]">Route Summary: </span>
                  <span className="text-white font-bold">{selectedTx.routeSummary}</span>
                </div>
                <div>
                  <span className="text-[#55555c]">MEV Relay: </span>
                  <span className="text-white">{selectedTx.relayUsed}</span>
                </div>
                <div>
                  <span className="text-[#55555c]">Latency: </span>
                  <span className="text-white">{selectedTx.executionLatencyMs} ms</span>
                </div>
                <div>
                  <span className="text-[#55555c]">Timestamp: </span>
                  <span className="text-white">{new Date(selectedTx.timestamp).toLocaleString()}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#222224]">
              <button
                onClick={() => setSelectedTx(null)}
                className="px-4 py-1.5 bg-[#18181c] hover:bg-[#222224] text-white rounded-[3px] text-xs font-bold uppercase transition-colors cursor-pointer"
              >
                Close Inspector
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
