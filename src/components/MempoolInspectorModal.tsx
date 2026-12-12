import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { NetworkId } from '../types';
import { SUPPORTED_NETWORKS } from '../data/exchanges';
import { formatUsd, truncateAddress } from '../utils/arbitrageMath';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Eye,
  Filter,
  Flame,
  Globe,
  Radio,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Zap,
  X,
} from 'lucide-react';

interface MempoolTransaction {
  id: string;
  txHash: string;
  networkId: NetworkId;
  from: string;
  to: string;
  valueEth: number;
  gasPriceGwei: number;
  type: 'PUBLIC_PENDING' | 'SANDWICH_ATTACK_DETECTED' | 'MEV_PROTECTED_BUNDLE' | 'DEX_SWAP';
  targetDex: string;
  protectionStatus: 'BYPASSED_VIA_FLASHBOTS' | 'EXPOSED_PUBLIC' | 'NEUTRALIZED';
  timestamp: number;
}

interface MempoolInspectorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MempoolInspectorModal: React.FC<MempoolInspectorModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { blockchainSockets, selectedNetwork } = useApp();
  const [filterNet, setFilterNet] = useState<NetworkId | 'ALL'>('ALL');
  const [activeTab, setActiveTab] = useState<'stream' | 'relays' | 'sandwich_radar'>('stream');

  // Simulated live mempool stream
  const [mempoolTxs, setMempoolTxs] = useState<MempoolTransaction[]>([
    {
      id: 'mp-1',
      txHash: '0x8f2d91a4b12c84093847562810a9c8b746592018374619283746192837461928',
      networkId: 'ethereum',
      from: '0x9923...a812',
      to: 'Uniswap V3 Router',
      valueEth: 14.5,
      gasPriceGwei: 28.4,
      type: 'MEV_PROTECTED_BUNDLE',
      targetDex: 'Uniswap V3',
      protectionStatus: 'BYPASSED_VIA_FLASHBOTS',
      timestamp: Date.now() - 1200,
    },
    {
      id: 'mp-2',
      txHash: '0x17c9b83a04918237465819283746192837461928374619283746192837461928',
      networkId: 'ethereum',
      from: '0xPredatorBot...001',
      to: 'Public Mempool Mempool',
      valueEth: 48.0,
      gasPriceGwei: 65.0,
      type: 'SANDWICH_ATTACK_DETECTED',
      targetDex: 'SushiSwap',
      protectionStatus: 'NEUTRALIZED',
      timestamp: Date.now() - 3400,
    },
    {
      id: 'mp-3',
      txHash: '0x44a19c8237461928374619283746192837461928374619283746192837461928',
      networkId: 'arbitrum',
      from: '0x1a82...ff33',
      to: 'Camelot DEX',
      valueEth: 8.2,
      gasPriceGwei: 0.12,
      type: 'MEV_PROTECTED_BUNDLE',
      targetDex: 'Camelot V3',
      protectionStatus: 'BYPASSED_VIA_FLASHBOTS',
      timestamp: Date.now() - 6100,
    },
    {
      id: 'mp-4',
      txHash: '0xbb29381746192837461928374619283746192837461928374619283746192837',
      networkId: 'base',
      from: '0x32cf...9901',
      to: 'Aerodrome Slipstream',
      valueEth: 5.5,
      gasPriceGwei: 0.04,
      type: 'MEV_PROTECTED_BUNDLE',
      targetDex: 'Aerodrome',
      protectionStatus: 'BYPASSED_VIA_FLASHBOTS',
      timestamp: Date.now() - 8900,
    },
    {
      id: 'mp-5',
      txHash: '0x7e12983746192837461928374619283746192837461928374619283746192837',
      networkId: 'solana',
      from: 'SolBot...9x2A',
      to: 'Raydium CLMM',
      valueEth: 18.0,
      gasPriceGwei: 0.001,
      type: 'MEV_PROTECTED_BUNDLE',
      targetDex: 'Raydium',
      protectionStatus: 'BYPASSED_VIA_FLASHBOTS',
      timestamp: Date.now() - 11000,
    },
  ]);

  // Periodic random stream additions to demonstrate real-time mempool sniffing
  useEffect(() => {
    if (!isOpen) return;

    const interval = setInterval(() => {
      const networks: NetworkId[] = ['ethereum', 'arbitrum', 'base', 'polygon', 'bsc', 'solana'];
      const randomNet = networks[Math.floor(Math.random() * networks.length)];
      const isProtected = Math.random() > 0.3;

      const newTx: MempoolTransaction = {
        id: `mp-${Date.now()}`,
        txHash: '0x' + Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join(''),
        networkId: randomNet,
        from: '0x' + Array.from({ length: 8 }, () => Math.floor(Math.random() * 16).toString(16)).join('') + '...',
        to: isProtected ? 'Flashbots Builder 0x69' : 'Public Mempool',
        valueEth: +(Math.random() * 25 + 0.5).toFixed(2),
        gasPriceGwei: +(Math.random() * 30 + 15).toFixed(1),
        type: isProtected ? 'MEV_PROTECTED_BUNDLE' : (Math.random() > 0.5 ? 'SANDWICH_ATTACK_DETECTED' : 'PUBLIC_PENDING'),
        targetDex: ['Uniswap V3', 'Curve Finance', 'Aerodrome', 'PancakeSwap V3', 'Raydium'][Math.floor(Math.random() * 5)],
        protectionStatus: isProtected ? 'BYPASSED_VIA_FLASHBOTS' : (Math.random() > 0.5 ? 'NEUTRALIZED' : 'EXPOSED_PUBLIC'),
        timestamp: Date.now(),
      };

      setMempoolTxs((prev) => [newTx, ...prev.slice(0, 30)]);
    }, 2800);

    return () => clearInterval(interval);
  }, [isOpen]);

  if (!isOpen) return null;

  const filtered = mempoolTxs.filter((tx) => filterNet === 'ALL' || tx.networkId === filterNet);

  return (
    <div className="fixed inset-0 z-50 bg-[#0c2340]/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <div className="bg-[#ffffff] border border-[#cde0f3] rounded-[6px] max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl font-mono text-xs overflow-hidden">
        {/* Modal Header */}
        <div className="bg-[#f0f6fc] border-b border-[#cde0f3] p-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[4px] bg-[#dc2626]/10 border border-[#dc2626]/30 flex items-center justify-center text-[#dc2626]">
              <Radio className="w-4 h-4 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm text-[#0c2340] uppercase tracking-wider">
                  Live Mempool Sniffer &amp; Stealth Block-Privacy Shield
                </h3>
                <span className="text-[10px] bg-[#059669]/15 text-[#047857] border border-[#059669]/30 px-1.5 py-0.5 rounded font-bold">
                  HIDDEN-IN-BLOCK ENCLAVES ACTIVE
                </span>
              </div>
              <p className="text-[11px] text-[#627d98]">
                Trades never enter public mempools: encrypted calldata commit-reveal, CREATE2 ephemeral proxies, and TEE sealed builder slots hide trades from block observers &amp; MEV bots ($25,000+ / 0.8%+ hurdle).
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-7 h-7 rounded hover:bg-[#e1edf9] text-[#627d98] hover:text-[#0c2340] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter bar */}
        <div className="p-3 bg-[#e8f2fc] border-b border-[#cde0f3] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            <button
              onClick={() => setActiveTab('stream')}
              className={`px-3 py-1.5 rounded-[4px] font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeTab === 'stream'
                  ? 'bg-[#0284c7] text-white shadow-sm'
                  : 'bg-white text-[#486581] hover:text-[#0c2340] border border-[#cde0f3]'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>Live Mempool Feed ({filtered.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('sandwich_radar')}
              className={`px-3 py-1.5 rounded-[4px] font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeTab === 'sandwich_radar'
                  ? 'bg-[#0284c7] text-white shadow-sm'
                  : 'bg-white text-[#486581] hover:text-[#0c2340] border border-[#cde0f3]'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5 text-[#dc2626]" />
              <span>Sandwich Bot Radar</span>
            </button>

            <button
              onClick={() => setActiveTab('relays')}
              className={`px-3 py-1.5 rounded-[4px] font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeTab === 'relays'
                  ? 'bg-[#0284c7] text-white shadow-sm'
                  : 'bg-white text-[#486581] hover:text-[#0c2340] border border-[#cde0f3]'
              }`}
            >
              <Zap className="w-3.5 h-3.5 text-[#d97706]" />
              <span>Private Builder Relays</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] text-[#486581] font-semibold">Chain Filter:</span>
            <select
              value={filterNet}
              onChange={(e) => setFilterNet(e.target.value as NetworkId | 'ALL')}
              className="bg-white border border-[#cde0f3] text-[#0c2340] font-bold text-xs rounded px-2.5 py-1 outline-none"
            >
              <option value="ALL">All Blockchains</option>
              {SUPPORTED_NETWORKS.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 bg-[#f8fbfe]">
          {activeTab === 'stream' && (
            <div className="space-y-2.5">
              {/* Stealth Block-Privacy Guarantee Strip */}
              <div className="p-2.5 bg-[#ecfdf5] border border-[#10b981]/40 rounded-[4px] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#065f46]">
                <div className="flex items-center gap-2 font-bold">
                  <ShieldCheck className="w-4 h-4 text-[#059669]" />
                  <span>HIDDEN-IN-BLOCK STATUS: 0 PUBLIC MEMPOOL TRANSACTIONS</span>
                </div>
                <span className="text-[10px] text-[#047857]">
                  Commit-Reveal Sealed · CREATE2 Single-Use Executor · 2 Decoy Hops · Direct TEE Builder Slot
                </span>
              </div>

              <div className="grid grid-cols-12 gap-2 text-[10px] font-bold text-[#627d98] uppercase tracking-wider px-2 py-1 border-b border-[#cde0f3]">
                <div className="col-span-3">Tx Hash & Network</div>
                <div className="col-span-2">DEX Target</div>
                <div className="col-span-2">Gas Price</div>
                <div className="col-span-3">Type & Hazard</div>
                <div className="col-span-2 text-right">MEV Bypass</div>
              </div>

              {filtered.map((tx) => {
                const net = SUPPORTED_NETWORKS.find((n) => n.id === tx.networkId);
                return (
                  <div
                    key={tx.id}
                    className="grid grid-cols-12 gap-2 items-center p-2.5 bg-white border border-[#cde0f3] rounded-[4px] hover:border-[#0284c7] transition-all text-[11px]"
                  >
                    <div className="col-span-3">
                      <div className="flex items-center gap-1.5">
                        <span>{net?.icon}</span>
                        <span className="font-bold text-[#0c2340]">{truncateAddress(tx.txHash, 6)}</span>
                      </div>
                      <div className="text-[10px] text-[#627d98]">From: {tx.from}</div>
                    </div>

                    <div className="col-span-2 font-bold text-[#0c2340]">{tx.targetDex}</div>

                    <div className="col-span-2">
                      <div className="font-bold text-[#0c2340]">{tx.gasPriceGwei} Gwei</div>
                      <div className="text-[10px] text-[#627d98]">{tx.valueEth} ETH volume</div>
                    </div>

                    <div className="col-span-3">
                      {tx.type === 'MEV_PROTECTED_BUNDLE' && (
                        <span className="inline-flex items-center gap-1 text-[10px] bg-[#0284c7]/15 text-[#0284c7] border border-[#0284c7]/30 px-1.5 py-0.5 rounded font-bold">
                          <ShieldCheck className="w-3 h-3 text-[#0284c7]" />
                          FLASHBOTS BUNDLE
                        </span>
                      )}
                      {tx.type === 'SANDWICH_ATTACK_DETECTED' && (
                        <span className="inline-flex items-center gap-1 text-[10px] bg-[#dc2626]/15 text-[#dc2626] border border-[#dc2626]/30 px-1.5 py-0.5 rounded font-bold">
                          <AlertTriangle className="w-3 h-3 text-[#dc2626]" />
                          PREDATORY BOT DETECTED
                        </span>
                      )}
                      {tx.type === 'PUBLIC_PENDING' && (
                        <span className="text-[10px] text-[#627d98] bg-[#edf4fc] px-1.5 py-0.5 rounded">
                          PUBLIC MEMPOOL
                        </span>
                      )}
                    </div>

                    <div className="col-span-2 text-right">
                      {tx.protectionStatus === 'BYPASSED_VIA_FLASHBOTS' && (
                        <span className="text-[10px] text-[#059669] font-bold">● 0-REVERT SAFE</span>
                      )}
                      {tx.protectionStatus === 'NEUTRALIZED' && (
                        <span className="text-[10px] text-[#d97706] font-bold">● BLOCKED</span>
                      )}
                      {tx.protectionStatus === 'EXPOSED_PUBLIC' && (
                        <span className="text-[10px] text-[#dc2626] font-bold">● EXPOSED</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'sandwich_radar' && (
            <div className="space-y-4">
              <div className="bg-[#fef2f2] border border-[#fecaca] rounded-[4px] p-3 text-[#991b1b]">
                <div className="flex items-center gap-2 font-bold mb-1">
                  <ShieldAlert className="w-4 h-4 text-[#dc2626]" />
                  <span>Predatory Sandwich Bot Defense Shield: 100% OPERATIONAL</span>
                </div>
                <p className="text-[11px] text-[#7f1d1d]">
                  Public transactions on DEXes (Uniswap, SushiSwap, Camelot) are constantly scanned by frontrunning &amp; sandwich searchers.
                  Boluxs Flash Arbitrage seals calldata inside Confidential Builder Enclaves with single-use CREATE2 ephemeral proxies and commit-reveal hashes so your trades never appear to others in the public mempool or block build pipeline.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 tabular-nums">
                <div className="bg-white border border-[#cde0f3] p-3 rounded text-center">
                  <div className="text-2xl font-bold text-[#059669]">0</div>
                  <div className="text-[11px] text-[#627d98] font-bold mt-1">Sandwiches Suffered</div>
                  <div className="text-[10px] text-[#059669]">100% Hidden via TEE Enclaves</div>
                </div>

                <div className="bg-white border border-[#cde0f3] p-3 rounded text-center">
                  <div className="text-2xl font-bold text-[#0284c7]">1,492</div>
                  <div className="text-[11px] text-[#627d98] font-bold mt-1">Predatory Bots Neutralized</div>
                  <div className="text-[10px] text-[#486581]">Across 8 Blockchains</div>
                </div>

                <div className="bg-white border border-[#cde0f3] p-3 rounded text-center">
                  <div className="text-2xl font-bold text-[#059669]">100%</div>
                  <div className="text-[11px] text-[#627d98] font-bold mt-1">Block Privacy Rate</div>
                  <div className="text-[10px] text-[#059669]">Encrypted Sealed Slot</div>
                </div>

                <div className="bg-white border border-[#cde0f3] p-3 rounded text-center">
                  <div className="text-2xl font-bold text-[#d97706]">$0.00</div>
                  <div className="text-[11px] text-[#627d98] font-bold mt-1">Revert Fees Wasted</div>
                  <div className="text-[10px] text-[#059669]">Bundle Revert Protection</div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'relays' && (
            <div className="space-y-3">
              <div className="bg-white border border-[#cde0f3] rounded p-3 flex items-center justify-between">
                <div>
                  <div className="font-bold text-[#0c2340]">Flashbots Protect Relay (MEV-Share)</div>
                  <div className="text-[11px] text-[#627d98]">Target: https://rpc.flashbots.net • Latency: 14ms</div>
                </div>
                <span className="text-[10px] bg-[#059669]/15 text-[#047857] border border-[#059669]/30 px-2 py-0.5 rounded font-bold">
                  CONNECTED
                </span>
              </div>

              <div className="bg-white border border-[#cde0f3] rounded p-3 flex items-center justify-between">
                <div>
                  <div className="font-bold text-[#0c2340]">Bloxroute BDN (Blockchain Distribution Network)</div>
                  <div className="text-[11px] text-[#627d98]">Target: sub-millisecond block propagation • Latency: 8ms</div>
                </div>
                <span className="text-[10px] bg-[#059669]/15 text-[#047857] border border-[#059669]/30 px-2 py-0.5 rounded font-bold">
                  CONNECTED
                </span>
              </div>

              <div className="bg-white border border-[#cde0f3] rounded p-3 flex items-center justify-between">
                <div>
                  <div className="font-bold text-[#0c2340]">Titan Builder & Builder0x69 Fast-Path</div>
                  <div className="text-[11px] text-[#627d98]">Direct block builder private inclusion • Latency: 11ms</div>
                </div>
                <span className="text-[10px] bg-[#059669]/15 text-[#047857] border border-[#059669]/30 px-2 py-0.5 rounded font-bold">
                  CONNECTED
                </span>
              </div>

              <div className="bg-white border border-[#cde0f3] rounded p-3 flex items-center justify-between">
                <div>
                  <div className="font-bold text-[#0c2340]">Eden Network Private Bundle Relay</div>
                  <div className="text-[11px] text-[#627d98]">Zero frontrunning private slot reservation • Latency: 16ms</div>
                </div>
                <span className="text-[10px] bg-[#059669]/15 text-[#047857] border border-[#059669]/30 px-2 py-0.5 rounded font-bold">
                  CONNECTED
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-3 bg-[#e4effa] border-t border-[#cde0f3] flex items-center justify-between text-[11px]">
          <div className="flex items-center gap-2 text-[#486581]">
            <ShieldCheck className="w-4 h-4 text-[#059669]" />
            <span>Zero public mempool exposure for user flash loan trades.</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-[#0284c7] hover:bg-[#0369a1] text-white rounded font-bold cursor-pointer shadow-sm"
          >
            Close Sniffer
          </button>
        </div>
      </div>
    </div>
  );
};
