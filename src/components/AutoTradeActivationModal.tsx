import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { SUPPORTED_NETWORKS } from '../data/exchanges';
import { NetworkId } from '../types';
import { formatUsd } from '../utils/arbitrageMath';
import {
  Zap,
  Flame,
  Cloud,
  CheckCircle2,
  X,
  ShieldCheck,
  Server,
  TrendingUp,
  Cpu,
  Layers,
  Sparkles,
  ArrowRight,
  Wallet,
  Play,
  RotateCw,
} from 'lucide-react';

interface AutoTradeActivationModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AutoTradeActivationModal: React.FC<AutoTradeActivationModalProps> = ({
  isOpen,
  onClose,
}) => {
  const {
    cloudTrading,
    payFirstGasFeeAndStartCloudTrading,
    toggleAutoTrade,
    wallet,
    userWallet,
    selectedNetwork,
  } = useApp();

  const [selectedChainId, setSelectedChainId] = useState<NetworkId>(
    (selectedNetwork.id as NetworkId) || 'ethereum'
  );
  const [gasDepositAmount, setGasDepositAmount] = useState<number>(0.05);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [useBurnerInstant, setUseBurnerInstant] = useState<boolean>(false);

  if (!isOpen) return null;

  const currentChain =
    SUPPORTED_NETWORKS.find((n) => n.id === selectedChainId) || SUPPORTED_NETWORKS[0];

  const gasPresets: Record<NetworkId, { amount: number; symbol: string; approxUsd: number }> = {
    ethereum: { amount: 0.05, symbol: 'ETH', approxUsd: 172.5 },
    arbitrum: { amount: 0.025, symbol: 'ETH', approxUsd: 86.25 },
    optimism: { amount: 0.025, symbol: 'ETH', approxUsd: 86.25 },
    base: { amount: 0.025, symbol: 'ETH', approxUsd: 86.25 },
    polygon: { amount: 65, symbol: 'POL', approxUsd: 38.0 },
    avalanche: { amount: 2.5, symbol: 'AVAX', approxUsd: 81.5 },
    bsc: { amount: 0.15, symbol: 'BNB', approxUsd: 88.5 },
    solana: { amount: 0.45, symbol: 'SOL', approxUsd: 84.8 },
  };

  const preset = gasPresets[selectedChainId] || { amount: 0.05, symbol: 'ETH', approxUsd: 172.5 };

  const handlePayFirstGasAndStart = async () => {
    setIsSubmitting(true);
    try {
      const amountToPay = gasDepositAmount || preset.amount;
      const success = await payFirstGasFeeAndStartCloudTrading(amountToPay, selectedChainId);
      if (success) {
        await toggleAutoTrade(true);
        onClose();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      id="auto-trade-activation-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#050b14]/80 backdrop-blur-md animate-fade-in font-mono"
    >
      <div className="relative w-full max-w-2xl bg-[#0f172a] border border-[#38bdf8]/40 rounded-[8px] shadow-[0_0_50px_rgba(56,189,248,0.25)] overflow-hidden text-[#f0f7ff] flex flex-col max-h-[92vh]">
        {/* Glowing Gradient Corner Highlights */}
        <div className="pointer-events-none absolute -top-20 -right-20 w-44 h-44 rounded-full bg-[#38bdf8]/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-20 w-44 h-44 rounded-full bg-[#10b981]/20 blur-3xl" />

        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#38bdf8]/25 bg-[#14233c]/90">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[4px] bg-[#10b981]/20 border border-[#10b981]/50 flex items-center justify-center text-[#34d399] shadow-[0_0_12px_rgba(16,185,129,0.3)]">
              <Zap className="w-4 h-4 fill-[#34d399]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold tracking-wide text-[#f0f7ff]">
                  ACTIVATE ZERO-TOUCH AUTO TRADE
                </h3>
                <span className="text-[9px] bg-[#10b981]/20 text-[#34d399] border border-[#10b981]/40 px-1.5 py-0.2 rounded font-bold uppercase">
                  Google Cloud 24/7
                </span>
              </div>
              <p className="text-[10px] text-[#87a3c4]">
                Perpetual Autonomous Multi-Chain Arbitrage (No Human Intervention Required)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-[#87a3c4] hover:text-[#f0f7ff] hover:bg-[#1e293b] cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-4 overflow-y-auto text-xs">
          {/* Autonomous Value Proposition Banner */}
          <div className="p-3.5 rounded-[6px] bg-gradient-to-r from-[#172554]/60 via-[#1e293b]/70 to-[#064e3b]/50 border border-[#38bdf8]/30 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#38bdf8] flex items-center gap-1.5">
                <Cloud className="w-4 h-4 text-[#38bdf8] animate-pulse" />
                <span>Runs Continuously Non-Stop Whether You Are Logged In Or Not</span>
              </span>
              <span className="text-[10px] text-[#34d399] font-bold bg-[#10b981]/20 px-2 py-0.5 rounded border border-[#10b981]/40">
                MULTI-TRADE · 8 BLOCKCHAINS
              </span>
            </div>
            <p className="text-[11px] text-[#cbd5e1] leading-relaxed">
              Once the initial first gas fee is funded from your external wallet, the Google Cloud
              daemon executes <strong>multiple concurrent trades across all 8 blockchains simultaneously</strong> inside
              <strong> Stealth TEE Builder Enclaves</strong> (hidden from block observers &amp; MEV bots).
              <strong> 5% of net profits are auto-compounded into the perpetual gas reserve</strong> so trading never stops!
            </p>
          </div>

          {/* Core Mandated Constraints Badge Row */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2.5 rounded-[4px] bg-[#1e293b]/70 border border-[#38bdf8]/20">
              <span className="text-[10px] text-[#87a3c4] block uppercase">Unit Trade Floor</span>
              <span className="text-sm font-bold text-[#f0f7ff] tabular-nums">$25,000 USD</span>
              <span className="text-[9px] text-[#38bdf8] block">Min / Trade / Blockchain</span>
            </div>
            <div className="p-2.5 rounded-[4px] bg-[#1e293b]/70 border border-[#10b981]/30">
              <span className="text-[10px] text-[#87a3c4] block uppercase">Min Profit Target</span>
              <span className="text-sm font-bold text-[#34d399] tabular-nums">&ge; 0.8% / $200+</span>
              <span className="text-[9px] text-[#34d399] block">Net Per Unit Trade</span>
            </div>
            <div className="p-2.5 rounded-[4px] bg-[#1e293b]/70 border border-[#fbbf24]/30">
              <span className="text-[10px] text-[#87a3c4] block uppercase">Block Privacy Shield</span>
              <span className="text-sm font-bold text-[#fbbf24]">HIDDEN ENCLAVE</span>
              <span className="text-[9px] text-[#fbbf24] block">Zero Public Mempool</span>
            </div>
          </div>

          {/* First Gas Payment Setup */}
          <div className="p-4 rounded-[6px] bg-[#131d31] border border-[#38bdf8]/25 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-[#fbbf24]" />
                <span className="font-bold text-xs uppercase text-[#f0f7ff]">
                  Initial Gas Deposit (Paid Once via External Wallet)
                </span>
              </div>
              <span className="text-[10px] text-[#87a3c4]">
                Balance: {wallet.nativeBalance.toFixed(4)} ETH
              </span>
            </div>

            {/* Blockchain Selector */}
            <div className="space-y-1">
              <label className="text-[10px] text-[#87a3c4] uppercase font-bold">
                Select Network for Gas Deposit:
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {SUPPORTED_NETWORKS.map((net) => {
                  const isSel = selectedChainId === net.id;
                  const p = gasPresets[net.id] || { amount: 0.05, symbol: 'ETH' };
                  return (
                    <button
                      key={net.id}
                      onClick={() => {
                        setSelectedChainId(net.id);
                        setGasDepositAmount(p.amount);
                      }}
                      className={`p-2 rounded-[4px] border text-left flex flex-col justify-between transition-all cursor-pointer ${
                        isSel
                          ? 'bg-[#38bdf8]/20 border-[#38bdf8] text-[#f0f7ff] shadow-[0_0_10px_rgba(56,189,248,0.3)]'
                          : 'bg-[#1a2740] border-[#38bdf8]/15 text-[#87a3c4] hover:text-[#f0f7ff]'
                      }`}
                    >
                      <div className="flex items-center gap-1 font-bold text-[11px]">
                        <span>{net.icon}</span>
                        <span className="truncate">{net.name}</span>
                      </div>
                      <span className="text-[9px] text-[#34d399] font-mono mt-1">
                        ~{p.amount} {p.symbol}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Deposit Amount Input */}
            <div className="flex items-center gap-3 bg-[#0d1527] p-2.5 rounded-[4px] border border-[#38bdf8]/20">
              <div className="flex-1">
                <label className="text-[9px] text-[#87a3c4] uppercase block">
                  Deposit Amount ({preset.symbol}):
                </label>
                <input
                  type="number"
                  step="0.005"
                  value={gasDepositAmount}
                  onChange={(e) => setGasDepositAmount(parseFloat(e.target.value) || 0)}
                  className="bg-transparent text-sm font-bold text-[#f0f7ff] w-full focus:outline-none"
                />
              </div>
              <div className="text-right">
                <span className="text-[10px] text-[#87a3c4] block">Approx Value</span>
                <span className="text-xs font-bold text-[#34d399]">
                  {formatUsd((gasDepositAmount || 0) * (preset.symbol === 'ETH' ? 3450 : preset.symbol === 'SOL' ? 188 : preset.symbol === 'BNB' ? 590 : 32))}
                </span>
              </div>
            </div>

            {/* Non-stop execution guarantee note */}
            <div className="flex items-start gap-2 p-2 rounded-[4px] bg-[#10b981]/10 border border-[#10b981]/30 text-[11px] text-[#34d399]">
              <ShieldCheck className="w-4 h-4 shrink-0 text-[#34d399] mt-0.5" />
              <span>
                <strong>Stealth Perpetuity Guaranteed:</strong> Trades stay invisible in private builder enclaves (no public gossip or frontrunning), 75% goes directly to your wallet / 25% protocol split, and 5% auto-compounds into gas runway.
              </span>
            </div>
          </div>
        </div>

        {/* Modal Footer Controls */}
        <div className="flex items-center justify-between px-5 py-3.5 border-t border-[#38bdf8]/25 bg-[#14233c]/90">
          <div className="flex items-center gap-2 text-[11px] text-[#87a3c4]">
            <Server className="w-3.5 h-3.5 text-[#38bdf8]" />
            <span>Target: {cloudTrading.gcpInstanceId}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-[4px] border border-[#38bdf8]/30 text-xs text-[#87a3c4] hover:text-[#f0f7ff] hover:bg-[#1e293b] cursor-pointer transition-colors"
            >
              Cancel
            </button>
            <button
              id="confirm-pay-first-gas-and-start-auto-trade-btn"
              onClick={handlePayFirstGasAndStart}
              disabled={isSubmitting || gasDepositAmount <= 0}
              className="px-4 py-1.5 rounded-[4px] bg-gradient-to-r from-[#059669] to-[#10b981] hover:from-[#047857] hover:to-[#059669] text-white font-bold text-xs flex items-center gap-2 cursor-pointer transition-all shadow-[0_0_15px_rgba(16,185,129,0.4)] disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <RotateCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Broadcasting Gas Deposit...</span>
                </>
              ) : (
                <>
                  <Zap className="w-3.5 h-3.5 fill-white" />
                  <span>Deposit Gas & Launch Auto Trade</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
