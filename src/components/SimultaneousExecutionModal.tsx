import React, { useState, useEffect } from 'react';
import { ArbitrageOpportunity, NetworkId, SimultaneousExecutionBatchResult } from '../types';
import { SUPPORTED_NETWORKS } from '../data/exchanges';
import { formatUsd } from '../utils/arbitrageMath';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Layers,
  Loader2,
  RefreshCw,
  ShieldCheck,
  X,
  Zap,
} from 'lucide-react';

interface SimultaneousExecutionModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetOpportunities: ArbitrageOpportunity[];
  isExecuting: boolean;
  batchResult: SimultaneousExecutionBatchResult | null;
}

export const SimultaneousExecutionModal: React.FC<SimultaneousExecutionModalProps> = ({
  isOpen,
  onClose,
  targetOpportunities,
  isExecuting,
  batchResult,
}) => {
  const [threadSteps, setThreadSteps] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!isOpen) {
      setThreadSteps((prev) => (Object.keys(prev).length === 0 ? prev : {}));
      return;
    }

    if (isExecuting) {
      // Simulate real-time parallel progression across threads
      const interval = setInterval(() => {
        setThreadSteps((prev) => {
          const next: Record<string, number> = { ...prev };
          let changed = false;
          for (const opp of targetOpportunities) {
            const current = next[opp.id] || 0;
            if (current < 4) {
              next[opp.id] = current + 1;
              changed = true;
            }
          }
          return changed ? next : prev;
        });
      }, 400);
      return () => clearInterval(interval);
    } else if (batchResult) {
      setThreadSteps((prev) => {
        const isDone = targetOpportunities.length > 0 && targetOpportunities.every((opp) => prev[opp.id] === 4);
        if (isDone) return prev;
        const allDone: Record<string, number> = {};
        for (const opp of targetOpportunities) {
          allDone[opp.id] = 4;
        }
        return allDone;
      });
    } else {
      setThreadSteps((prev) => (Object.keys(prev).length === 0 ? prev : {}));
    }
  }, [isOpen, isExecuting, Boolean(batchResult), targetOpportunities]);

  if (!isOpen) return null;

  const totalLoan = targetOpportunities.reduce((acc, o) => acc + o.loanAmountUsd, 0);
  const totalNet = targetOpportunities.reduce((acc, o) => acc + o.netProfitUsd, 0);
  const totalUserPayout = targetOpportunities.reduce((acc, o) => acc + o.userPayoutUsd, 0);
  const totalAdminFee = targetOpportunities.reduce((acc, o) => acc + o.adminFeeUsd, 0);

  const distinctChains = Array.from(new Set(targetOpportunities.map((o) => o.networkId)));

  const stepLabels = [
    'Mempool Bundle Broadcast',
    'Flash Loan Injected',
    'Route Swaps Executed',
    'Loan Repaid & Payout Settled',
  ];

  return (
    <div
      id="simultaneous-execution-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 overflow-y-auto"
    >
      <div className="bg-[#09090b] border border-[#222224] rounded-[6px] max-w-4xl w-full p-6 shadow-2xl text-[#e0e0e0] font-mono space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#222224] pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[4px] bg-[#00ff88]/10 border border-[#00ff88]/40 flex items-center justify-center text-[#00ff88]">
              {isExecuting ? (
                <Loader2 className="w-6 h-6 animate-spin" />
              ) : (
                <Zap className="w-6 h-6 fill-current" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white tracking-tight">
                  Simultaneous Multi-Chain Stealth Arbitrage Execution
                </h3>
                <span className="text-[10px] bg-[#00ff88]/20 text-[#00ff88] border border-[#00ff88] px-2 py-0.5 rounded font-bold whitespace-nowrap shrink-0">
                  {targetOpportunities.length} TRADES · {distinctChains.length} BLOCKCHAINS
                </span>
              </div>
              <p className="text-xs text-[#808080]">
                Executing multiple atomic flash-loan bundles concurrently inside Confidential TEE Builder Enclaves (Hidden from public mempools &amp; MEV bots)
              </p>
            </div>
          </div>

          {!isExecuting && (
            <button
              onClick={onClose}
              className="text-[#808080] hover:text-white p-1 rounded hover:bg-[#222224] transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Aggregate Batch Stats Ribbon */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#121215] border border-[#222224] rounded-[4px] p-3 text-center tabular-nums">
          <div>
            <div className="text-[10px] text-[#808080] uppercase">Total Borrowed</div>
            <div className="text-base font-bold text-white">{formatUsd(totalLoan)}</div>
            <div className="text-[9px] text-[#55555c]">Multi-Provider Flash Pools</div>
          </div>
          <div>
            <div className="text-[10px] text-[#808080] uppercase">Simultaneous Trades</div>
            <div className="text-base font-bold text-[#00d1ff]">{targetOpportunities.length} Trades / {distinctChains.length} Chains</div>
            <div className="text-[9px] text-[#34d399]">Hidden In Private Block Enclave</div>
          </div>
          <div>
            <div className="text-[10px] text-[#808080] uppercase">Combined Net Profit</div>
            <div className="text-base font-bold text-[#ffb300]">+{formatUsd(totalNet)}</div>
            <div className="text-[9px] text-[#55555c]">Min Target: 0.8% ($200+ / $25k)</div>
          </div>
          <div>
            <div className="text-[10px] text-[#808080] uppercase">Your Payout (75%)</div>
            <div className="text-base font-bold text-[#00ff88]">+{formatUsd(totalUserPayout)}</div>
            <div className="text-[9px] text-[#55555c]">Admin Split (25%): {formatUsd(totalAdminFee)}</div>
          </div>
        </div>

        {/* Stealth Block-Privacy Shield Summary */}
        <div className="bg-[#064e3b]/30 border border-[#10b981]/40 rounded-[4px] p-2.5 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#34d399]">
          <span className="font-bold flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#34d399]" />
            <span>MEV STEALTH SHIELD: HIDDEN_IN_PRIVATE_BLOCK_ENCLAVE · ZERO PUBLIC GOSSIP</span>
          </span>
          <span className="text-[#94a3b8]">
            Commit-Reveal Calldata · CREATE2 Ephemeral Proxy Rotation · Anti-Sandwich Tested
          </span>
        </div>

        {/* Concurrent Thread Cards Grid */}
        <div className="space-y-2.5 max-h-[50vh] overflow-y-auto pr-1">
          <div className="text-xs text-[#808080] uppercase font-bold flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5 text-[#00d1ff]" />
              Parallel Multi-Chain Execution Threads
            </span>
            <span className="text-[10px] text-[#00ff88]">
              {isExecuting ? 'DISPATCHING SEALED ENCLAVES...' : 'ALL STEALTH ATOMIC TRANSACTIONS CONFIRMED'}
            </span>
          </div>

          {targetOpportunities.map((opp, idx) => {
            const net = SUPPORTED_NETWORKS.find((n) => n.id === opp.networkId);
            const currentStep = threadSteps[opp.id] || (isExecuting ? 1 : 4);
            const matchingRecord = batchResult?.records?.find(
              (r) => r.networkId === opp.networkId && r.routeSummary === opp.tokenPair
            );

            return (
              <div
                key={opp.id}
                className="bg-[#141418] border border-[#222224] rounded-[4px] p-3.5 space-y-2.5 tabular-nums"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{net?.icon}</span>
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-bold text-white">{net?.name}</span>
                        <span className="text-[10px] px-1.5 py-0.2 bg-[#222228] text-[#808080] rounded">
                          {opp.tokenPair}
                        </span>
                        <span className="text-[9px] bg-[#10b981]/15 text-[#34d399] border border-[#10b981]/40 px-1.5 py-0.2 rounded font-bold">
                          STEALTH SEALED #{idx + 1}
                        </span>
                        {opp.isSyndicated && (
                          <span className="text-[9px] bg-[#6366f1]/20 text-[#a5b4fc] border border-[#6366f1]/40 px-1 py-0.2 rounded">
                            SYNDICATED LOAN
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-[#808080]">
                        Loan: <span className="text-white font-bold">{formatUsd(opp.loanAmountUsd)}</span> via{' '}
                        <span className="text-[#00d1ff] font-bold">{opp.flashLoanProvider}</span>
                        {matchingRecord?.stealthShield && (
                          <span className="text-[#34d399] ml-2">
                            · Commit {matchingRecord.stealthShield.commitRevealHash.slice(0, 10)}...
                          </span>
                        )}
                      </div>
                      {opp.syndicatedProviders && opp.syndicatedProviders.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          {opp.syndicatedProviders.map((leg, lIdx) => (
                            <span
                              key={lIdx}
                              className="text-[9px] px-1.5 py-0.5 bg-[#1e1b4b] text-[#c7d2fe] border border-[#6366f1]/40 rounded font-mono"
                            >
                              {leg.providerName}: {formatUsd(leg.amountUsd)} ({leg.feePercent}% fee)
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-xs font-bold text-[#00ff88]">+{formatUsd(opp.userPayoutUsd)}</div>
                    <div className="text-[9px] text-[#808080]">User Payout (75%)</div>
                    <div className="text-[9px] text-[#00d1ff] font-bold">
                      {(opp.loanAmountUsd > 0 ? (opp.netProfitUsd / opp.loanAmountUsd) * 100 : 0).toFixed(2)}% net
                    </div>
                  </div>
                </div>

                {/* 4-Step Progress Bar */}
                <div className="grid grid-cols-4 gap-1.5 pt-1">
                  {stepLabels.map((lbl, sIdx) => {
                    const stepNum = sIdx + 1;
                    const isDone = currentStep >= stepNum;
                    const isCurrent = currentStep === stepNum && isExecuting;

                    return (
                      <div
                        key={lbl}
                        className={`p-1.5 rounded-[2px] border text-[9px] transition-all flex flex-col justify-between ${
                          isDone
                            ? 'bg-[#00ff88]/10 border-[#00ff88]/40 text-[#00ff88]'
                            : isCurrent
                            ? 'bg-[#00d1ff]/10 border-[#00d1ff] text-[#00d1ff] animate-pulse'
                            : 'bg-[#0c0c0e] border-[#1e1e24] text-[#55555c]'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-0.5">
                          <span className="font-bold">STEP {stepNum}</span>
                          {isDone ? (
                            <CheckCircle2 className="w-3 h-3 text-[#00ff88]" />
                          ) : isCurrent ? (
                            <Loader2 className="w-3 h-3 animate-spin text-[#00d1ff]" />
                          ) : null}
                        </div>
                        <div className="leading-tight truncate">{lbl}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="pt-2 border-t border-[#222224] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-[#808080]">
            <ShieldCheck className="w-4 h-4 text-[#00ff88]" />
            <span>Smart Contract 25% Performance Fee only deducted on strictly profitable settlements</span>
          </div>

          <button
            onClick={onClose}
            disabled={isExecuting}
            className={`px-5 py-2 rounded-[3px] text-xs font-bold uppercase transition cursor-pointer ${
              isExecuting
                ? 'bg-[#222228] text-[#55555c] cursor-not-allowed'
                : 'bg-[#00ff88] text-black hover:bg-[#00ff88]/90 font-mono shadow-md'
            }`}
          >
            {isExecuting ? 'Executing In Parallel...' : 'Close & View In Terminal'}
          </button>
        </div>
      </div>
    </div>
  );
};
