import React, { useState, memo } from 'react';
import { useApp } from '../context/AppContext';
import { SUPPORTED_NETWORKS } from '../data/exchanges';
import { formatUsd, truncateAddress } from '../utils/arbitrageMath';
import {
  Cloud,
  Cpu,
  Flame,
  CheckCircle2,
  Play,
  Pause,
  RefreshCw,
  Zap,
  TrendingUp,
  ShieldCheck,
  Server,
  Database,
  ArrowRight,
  ExternalLink,
  Layers,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';
import { CloudTradeLogEntry } from '../types';

const MemoizedCloudTradeItem = memo<{ trade: CloudTradeLogEntry }>(({ trade: t }) => (
  <div className="p-2 rounded-[3px] bg-[#152033] border border-[#38bdf8]/20 flex items-center justify-between text-[11px]">
    <div>
      <div className="font-bold text-[#f0f7ff] flex flex-wrap items-center gap-1.5">
        <span className="text-[9px] bg-[#38bdf8]/20 text-[#38bdf8] px-1 py-0.2 rounded uppercase">
          {t.networkId}
        </span>
        <span>{t.pair}</span>
        <span className="text-[9px] bg-[#10b981]/20 text-[#34d399] border border-[#10b981]/40 px-1 py-0.2 rounded uppercase">
          {t.stealthMode === 'HIDDEN_IN_PRIVATE_BLOCK_ENCLAVE' ? 'HIDDEN IN BLOCK' : 'STEALTH SEALED'}
        </span>
        <span className={`text-[9px] px-1 py-0.2 rounded border uppercase font-bold ${
          t.isSimulated === false
            ? 'bg-[#dc2626]/20 text-[#fca5a5] border-[#ef4444]/40'
            : 'bg-[#f59e0b]/15 text-[#fbbf24] border-[#fbbf24]/30'
        }`}>
          {t.isSimulated === false ? 'MAINNET' : 'PAPER SIM'}
        </span>
      </div>
      <div className="text-[10px] text-[#87a3c4] tabular-nums">
        {t.loanAmountUsd ? `Loan: $${t.loanAmountUsd.toLocaleString()} • ` : ''}Gas: ${t.gasFeePaidUsd.toFixed(2)} • Commit: {(t.commitHash || t.txHash).slice(0, 10)}...
      </div>
    </div>
    <div className="text-right tabular-nums shrink-0">
      <div className="font-bold text-[#34d399]">
        +${t.userPayoutUsd.toFixed(2)} (75%)
      </div>
      <div className="text-[9px] text-[#87a3c4]">
        Net: +${t.netProfitUsd.toFixed(2)}
      </div>
    </div>
  </div>
));
MemoizedCloudTradeItem.displayName = 'MemoizedCloudTradeItem';

export const CloudPerpetualTradingCard: React.FC = () => {
  const {
    cloudTrading,
    payFirstGasFeeAndStartCloudTrading,
    toggleCloudTrading,
    toggleAutoTrade,
    selectedNetwork,
    switchNetwork,
    wallet,
    activeRole,
    executionMode,
    deployedContracts,
  } = useApp();

const CHAIN_GAS_PRESETS: Record<string, [number, number, number]> = {
  ethereum: [0.02, 0.05, 0.1],
  arbitrum: [0.02, 0.05, 0.1],
  optimism: [0.02, 0.05, 0.1],
  base: [0.02, 0.05, 0.1],
  polygon: [65, 150, 350],
  avalanche: [1.0, 2.5, 5.0],
  bsc: [0.08, 0.2, 0.5],
  solana: [0.25, 0.6, 1.5],
};

  const [selectedChainId, setSelectedChainId] = useState<string>(selectedNetwork.id);
  const presets = CHAIN_GAS_PRESETS[selectedChainId] || [0.02, 0.05, 0.1];
  const [depositAmount, setDepositAmount] = useState<number>(presets[1]);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const selectedNet = SUPPORTED_NETWORKS.find((n) => n.id === selectedChainId) || selectedNetwork;
  const currentGasBalance = wallet.gasTokens[selectedNet.id] || wallet.nativeBalance || 0;

  const handlePayFirstGas = async () => {
    setIsSubmitting(true);
    try {
      await payFirstGasFeeAndStartCloudTrading(depositAmount, selectedNet.id);
    } finally {
      setIsSubmitting(false);
    }
  };

  const isLive = cloudTrading.isActivated && cloudTrading.status === 'ACTIVATED_RUNNING_PERPETUAL';

  return (
    <div id="cloud-perpetual-trading-root" className="space-y-4 font-mono">
      {/* Top Hero Banner: Google Cloud Daemon Execution Status */}
      <div className="relative overflow-hidden rounded-[8px] border border-[#38bdf8]/40 bg-gradient-to-br from-[#18263d] via-[#152033] to-[#122238] p-5 shadow-[0_0_30px_rgba(14,165,233,0.18)]">
        {/* Glow Orb in corner */}
        <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-[#38bdf8]/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 -left-16 h-48 w-48 rounded-full bg-[#10b981]/15 blur-3xl" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-[6px] bg-[#38bdf8]/15 border border-[#38bdf8]/50 flex items-center justify-center text-[#38bdf8] shadow-[0_0_20px_rgba(56,189,248,0.35)] shrink-0">
              <Cloud className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-[#f0f7ff] tracking-wide">
                  GOOGLE CLOUD PERPETUAL AUTONOMOUS TRADING DAEMON
                </h2>
                {isLive ? (
                  <span className="inline-flex items-center gap-1 text-[10px] bg-[#10b981]/20 text-[#34d399] border border-[#34d399]/50 px-2 py-0.5 rounded font-bold shadow-[0_0_12px_rgba(52,211,153,0.4)]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#34d399] animate-ping" />
                    NON-STOP CLOUD EXECUTION ACTIVE
                  </span>
                ) : cloudTrading.status === 'PAUSED_EMERGENCY' ? (
                  <span className="text-[10px] bg-[#f59e0b]/20 text-[#fbbf24] border border-[#fbbf24]/50 px-2 py-0.5 rounded font-bold">
                    PAUSED ON CLOUD
                  </span>
                ) : (
                  <span className="text-[10px] bg-[#38bdf8]/20 text-[#38bdf8] border border-[#38bdf8]/50 px-2 py-0.5 rounded font-bold">
                    AWAITING FIRST GAS PAYMENT
                  </span>
                )}
                <span className={`text-[10px] px-2 py-0.5 rounded border font-bold ${
                  cloudTrading.daemonMode === 'LIVE_SIGNER'
                    ? 'bg-[#dc2626]/20 text-[#fca5a5] border-[#ef4444]/40'
                    : 'bg-[#f59e0b]/15 text-[#fbbf24] border-[#fbbf24]/40'
                }`}>
                  {cloudTrading.daemonMode === 'LIVE_SIGNER' ? 'LIVE SIGNER DAEMON' : 'PAPER SIMULATION DAEMON'}
                </span>
              </div>
              <p className="text-xs text-[#b4cae4] mt-1">
                Once the initial gas fee is deposited, the daemon dispatches <span className="text-[#34d399] font-bold">multiple concurrent trades across 8 blockchains simultaneously</span> ($25,000+/trade/chain, &ge;0.08% target) inside <span className="text-[#38bdf8] font-bold">Stealth Block-Privacy Enclaves</span> (invisible to MEV bots &amp; frontrunners). Profits auto-compound 5% into the perpetual gas reserve.
              </p>
              <div className="flex flex-wrap items-center gap-3 mt-2 text-[11px] text-[#87a3c4]">
                <span className="flex items-center gap-1">
                  <Server className="w-3 h-3 text-[#38bdf8]" />
                  <span>Instance: {cloudTrading.gcpInstanceId}</span>
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Cpu className="w-3 h-3 text-[#34d399]" />
                  <span>Region: {cloudTrading.gcpRegion}</span>
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Flame className="w-3 h-3 text-[#fbbf24]" />
                  <span>Self-Funding: 5% Compounding</span>
                </span>
              </div>
            </div>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex items-center gap-2">
            <button
              id="cloud-card-auto-trade-toggle-btn"
              onClick={() => toggleAutoTrade()}
              className={`px-4 py-2 rounded-[4px] font-bold text-xs flex items-center gap-2 cursor-pointer transition-all shadow-md ${
                cloudTrading.autoTradeEnabled
                  ? 'bg-[#059669]/30 border border-[#10b981] text-[#34d399] shadow-[0_0_15px_rgba(16,185,129,0.35)]'
                  : 'bg-gradient-to-r from-[#059669] to-[#10b981] hover:from-[#047857] hover:to-[#059669] text-white shadow-[0_0_15px_rgba(16,185,129,0.3)]'
              }`}
            >
              <Zap className={`w-3.5 h-3.5 ${cloudTrading.autoTradeEnabled ? 'fill-[#34d399] text-[#34d399] animate-pulse' : 'fill-white text-white'}`} />
              <span>{cloudTrading.autoTradeEnabled ? 'AUTO TRADE: ON' : 'START AUTO TRADE'}</span>
            </button>

            {cloudTrading.isActivated && (
              <button
                onClick={() => toggleCloudTrading(cloudTrading.status === 'PAUSED_EMERGENCY' ? 'resume' : 'pause')}
                className={`px-3 py-2 rounded-[4px] font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-all shadow-sm ${
                  cloudTrading.status === 'PAUSED_EMERGENCY'
                    ? 'bg-[#10b981] hover:bg-[#059669] text-white shadow-[0_0_12px_rgba(16,185,129,0.3)]'
                    : 'bg-[#dc2626] hover:bg-[#b91c1c] text-white shadow-[0_0_12px_rgba(220,38,38,0.3)]'
                }`}
              >
                {cloudTrading.status === 'PAUSED_EMERGENCY' ? (
                  <>
                    <Play className="w-3.5 h-3.5 fill-white" />
                    <span>Resume Cloud</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    <span>Pause</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Grid: Activation Card on Left, Live Daemon Telemetry on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Activation & Initial Gas Deposit Box */}
        <div className="lg:col-span-5 bg-[#18263d] border border-[#38bdf8]/30 rounded-[6px] p-4 space-y-4 shadow-sm">
          <div className="flex items-center justify-between border-b border-[#38bdf8]/20 pb-2.5">
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-[#fbbf24]" />
              <h3 className="text-xs font-bold text-[#f0f7ff] uppercase tracking-wider">
                1. Initial Gas Payment Activation
              </h3>
            </div>
            <span
              className={`text-[9px] px-2 py-0.5 rounded border font-bold ${
                executionMode === 'MAINNET_LIVE'
                  ? 'text-[#fca5a5] bg-[#dc2626]/20 border-[#ef4444]/40'
                  : 'text-[#34d399] bg-[#10b981]/15 border-[#10b981]/30'
              }`}
            >
              {executionMode === 'MAINNET_LIVE' ? 'MAINNET LIVE TX' : 'PAPER SIMULATION'}
            </span>
          </div>

          <div className="text-xs text-[#b4cae4] leading-relaxed">
            {executionMode === 'MAINNET_LIVE' ? (
              <span>
                Send the real on-chain initial gas funding transaction to your verified bound contract on{' '}
                <strong className="text-white">{selectedNet.name}</strong>{' '}
                {deployedContracts[selectedNet.id]?.verifiedOnChain ? (
                  <span className="text-[#34d399] font-bold">
                    ({truncateAddress(deployedContracts[selectedNet.id]!.address, 6, 4)})
                  </span>
                ) : (
                  <span className="text-[#fbbf24] font-bold">(Unbound — bind a deployed contract in Smart Contracts first)</span>
                )}
                .
              </span>
            ) : (
              <span>
                Pay your first paper gas fee once. The simulation daemon models continuous multi-chain execution and 5% gas reserve auto-compounding.
              </span>
            )}
          </div>

          {/* Network Selection */}
          <div className="space-y-1.5">
            <label className="text-[11px] text-[#87a3c4] uppercase font-bold">
              Select Gas Funding Blockchain:
            </label>
            <div className="grid grid-cols-2 gap-2">
              {SUPPORTED_NETWORKS.map((net) => (
                <button
                  key={net.id}
                  onClick={() => {
                    setSelectedChainId(net.id);
                    const nextPresets = CHAIN_GAS_PRESETS[net.id] || [0.02, 0.05, 0.1];
                    setDepositAmount(nextPresets[1]);
                    switchNetwork(net.id);
                  }}
                  className={`p-2 rounded-[4px] border text-left text-xs flex items-center justify-between transition-all cursor-pointer ${
                    selectedChainId === net.id
                      ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#f0f7ff] shadow-[0_0_12px_rgba(56,189,248,0.25)]'
                      : 'bg-[#152033] border-[#38bdf8]/20 text-[#87a3c4] hover:text-[#f0f7ff]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span>{net.icon}</span>
                    <span className="font-bold truncate">{net.shortName}</span>
                  </div>
                  <span className="text-[10px] text-[#34d399] tabular-nums">
                    {(wallet.gasTokens[net.id] ?? wallet.nativeBalance ?? 0).toFixed(3)}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Gas Deposit Amount Preset */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#87a3c4] uppercase font-bold">Initial Gas Amount:</span>
              <span className="text-[#38bdf8]">
                Bal: {currentGasBalance.toFixed(4)} {selectedNet.nativeCurrency.symbol}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {presets.map((amt) => (
                <button
                  key={amt}
                  onClick={() => setDepositAmount(amt)}
                  className={`py-1.5 px-2 rounded-[4px] text-xs font-bold border transition-all cursor-pointer ${
                    depositAmount === amt
                      ? 'bg-[#10b981] text-white border-[#10b981] shadow-[0_0_10px_rgba(16,185,129,0.3)]'
                      : 'bg-[#152033] text-[#b4cae4] border-[#38bdf8]/20 hover:border-[#38bdf8]/50'
                  }`}
                >
                  {amt} {selectedNet.nativeCurrency.symbol}
                </button>
              ))}
            </div>
          </div>

          {/* Activation Button */}
          <button
            id="pay-first-gas-activate-btn"
            onClick={handlePayFirstGas}
            disabled={isSubmitting}
            className={`w-full py-2.5 rounded-[4px] font-bold text-xs uppercase flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md ${
              isLive
                ? 'bg-[#10b981] text-white hover:bg-[#059669] shadow-[0_0_16px_rgba(16,185,129,0.3)]'
                : 'bg-gradient-to-r from-[#0284c7] to-[#059669] hover:from-[#0369a1] hover:to-[#047857] text-white shadow-[0_0_16px_rgba(14,165,233,0.3)]'
            }`}
          >
            {isSubmitting ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Broadcasting Gas Deposit...</span>
              </>
            ) : isLive ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Deposit More Gas ({depositAmount} {selectedNet.nativeCurrency.symbol})</span>
              </>
            ) : (
              <>
                <Zap className="w-4 h-4 fill-white" />
                <span>Pay First Gas Fee & Start Trading Non-Stop</span>
              </>
            )}
          </button>

          {/* First Gas Transaction Verification Proof */}
          {cloudTrading.firstGasDepositTxHash && (
            <div className="p-2.5 rounded-[4px] bg-[#152033] border border-[#38bdf8]/30 text-[11px] space-y-1">
              <div className="flex items-center justify-between text-[#34d399] font-bold">
                <span className="flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>First Gas Payment Verified</span>
                </span>
                <span>{cloudTrading.firstGasAmount} {cloudTrading.firstGasSymbol}</span>
              </div>
              <div className="text-[10px] text-[#87a3c4] truncate font-mono">
                Tx: {cloudTrading.firstGasDepositTxHash}
              </div>
            </div>
          )}
        </div>

        {/* Live Daemon Perpetual Telemetry Stats & Trade Stream */}
        <div className="lg:col-span-7 bg-[#18263d] border border-[#38bdf8]/30 rounded-[6px] p-4 space-y-4 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-[#38bdf8]/20 pb-2.5">
              <div className="flex items-center gap-2">
                <Server className="w-4 h-4 text-[#38bdf8]" />
                <h3 className="text-xs font-bold text-[#f0f7ff] uppercase tracking-wider">
                  2. Non-Stop Cloud Execution Telemetry
                </h3>
              </div>
              <span className="text-[10px] text-[#38bdf8] bg-[#38bdf8]/15 px-2 py-0.5 rounded border border-[#38bdf8]/30 font-bold">
                GOOGLE CLOUD RUN INSTANCE
              </span>
            </div>

            {/* Metric Bento Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-3">
              <div className="p-2.5 rounded-[4px] bg-[#152033] border border-[#38bdf8]/25">
                <div className="text-[10px] text-[#87a3c4] uppercase">User Payout (75%)</div>
                <div className="text-sm font-bold text-[#34d399] mt-0.5">
                  +{formatUsd(cloudTrading.totalUserPayoutUsd)}
                </div>
              </div>

              <div className="p-2.5 rounded-[4px] bg-[#152033] border border-[#38bdf8]/25">
                <div className="text-[10px] text-[#87a3c4] uppercase">Perpetual Gas Fund</div>
                <div className="text-sm font-bold text-[#fbbf24] mt-0.5">
                  {formatUsd(cloudTrading.autoGasReserveUsd)}
                </div>
              </div>

              <div className="p-2.5 rounded-[4px] bg-[#152033] border border-[#38bdf8]/25">
                <div className="text-[10px] text-[#87a3c4] uppercase">Trades Executed</div>
                <div className="text-sm font-bold text-[#f0f7ff] mt-0.5">
                  {cloudTrading.totalTradesExecuted} rounds
                </div>
              </div>

              <div className="p-2.5 rounded-[4px] bg-[#152033] border border-[#38bdf8]/25">
                <div className="text-[10px] text-[#87a3c4] uppercase">Gas Fees Funded</div>
                <div className="text-sm font-bold text-[#38bdf8] mt-0.5">
                  {formatUsd(cloudTrading.totalGasFeesPaidUsd)}
                </div>
              </div>
            </div>

            {/* How Non-Stop Execution Operates Banner */}
            <div className="mt-3 p-3 rounded-[4px] bg-[#152033]/80 border border-[#10b981]/30 text-xs text-[#b4cae4] space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[#34d399] font-bold text-[11px]">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Simultaneous Multi-Chain &amp; Stealth Self-Funding Invariant:</span>
                </span>
                <span className="text-[10px] text-[#38bdf8] bg-[#38bdf8]/15 border border-[#38bdf8]/30 px-1.5 py-0.5 rounded">
                  STEALTH SEALED: {cloudTrading.stealthProtectedCount ?? cloudTrading.totalTradesExecuted} TX
                </span>
              </div>
              <p className="text-[11px] leading-relaxed">
                The Google Cloud daemon scans all 8 blockchains in parallel and executes multiple simultaneous flash-loan trades (&ge;$25,000/trade/chain, &ge;0.08% min ROI) through private builder enclaves with commit-reveal calldata and ephemeral CREATE2 proxies so transactions do not appear in public mempools. It pays gas out of the self-replenishing reserve, deposits 75% to your user wallet, and compounds 5% into perpetual gas runway.
              </p>
            </div>
          </div>

          {/* Live Recent Cloud Executions Stream */}
          <div className="space-y-1.5 mt-3 pt-3 border-t border-[#38bdf8]/20">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[#87a3c4] uppercase font-bold">Non-Stop Cloud Trade Log:</span>
              <span className="text-[10px] text-[#34d399] flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#34d399] animate-pulse" />
                Live Cloud Sync
              </span>
            </div>

            {cloudTrading.recentTrades.length === 0 ? (
              <div className="p-4 rounded-[4px] bg-[#152033] border border-dashed border-[#38bdf8]/20 text-center text-xs text-[#87a3c4]">
                {cloudTrading.isActivated
                  ? 'Daemon initialized on Google Cloud. Next cycle executing in seconds...'
                  : 'Pay the initial gas fee above to start trading non-stop on Google Cloud.'}
              </div>
            ) : (
              <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                {cloudTrading.recentTrades.slice(0, 6).map((t, idx) => (
                  <MemoizedCloudTradeItem
                    key={t.txHash || t.commitHash || `${t.networkId}-${idx}`}
                    trade={t}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
