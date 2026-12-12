import React, { useState } from 'react';
import { CONNECTED_EXCHANGES_REGISTRY, SUPPORTED_NETWORKS } from '../data/exchanges';
import { ExchangeConnector } from '../types';
import { formatUsd } from '../utils/arbitrageMath';
import {
  Activity,
  ArrowRightLeft,
  CheckCircle2,
  ExternalLink,
  Layers,
  Radio,
  Search,
  Zap,
} from 'lucide-react';

export const ConnectorsDirectory: React.FC = () => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');

  const filteredExchanges = CONNECTED_EXCHANGES_REGISTRY.filter((ex) => {
    if (typeFilter !== 'ALL' && ex.category !== typeFilter) return false;
    if (search && !ex.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div id="connectors-directory-root" className="space-y-4 py-4 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto text-[#e0e0e0] font-sans">
      {/* Header */}
      <div className="bg-[#0f0f11] border border-[#222224] rounded-[4px] p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 font-mono">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-[3px] bg-[#16161a] border border-[#222224] flex items-center justify-center text-[#00d1ff]">
            <ArrowRightLeft className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">25+ Exchange & Liquidity Connectors</h2>
            <p className="text-[11px] text-[#808080]">
              Sub-millisecond WebSocket orderbook streaming and pool routing across 17 DEXes and 8 CEXes.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 bg-[#141416] border border-[#222224] px-2.5 py-1 rounded-[3px] text-xs">
          <span className="text-[#808080]">Total Connectors:</span>{' '}
          <span className="text-[#00ff88] font-bold">{CONNECTED_EXCHANGES_REGISTRY.length}</span>
        </div>
      </div>

      {/* Filter and Search Toolbar */}
      <div className="bg-[#0f0f11] border border-[#222224] rounded-[4px] p-3 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-3 h-3 text-[#808080] absolute left-2 top-2" />
            <input
              type="text"
              placeholder="Search connector..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-6 pr-2 py-1 bg-[#16161a] border border-[#222224] rounded-[3px] text-[#e0e0e0] placeholder-[#55555c] text-[11px] focus:outline-none focus:border-[#00ff88] w-56"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[#808080]">Category:</span>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="bg-[#16161a] border border-[#222224] text-[#e0e0e0] rounded-[3px] px-2 py-1 text-[11px] focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Connectors ({CONNECTED_EXCHANGES_REGISTRY.length})</option>
              <option value="DEX">DEX AMMs / Orderbooks</option>
              <option value="Aggregator">DEX Aggregators</option>
              <option value="CEX">CEX Feeds</option>
            </select>
          </div>
        </div>

        <span className="text-[#808080] text-[10px]">
          Showing {filteredExchanges.length} Connectors
        </span>
      </div>

      {/* Connectors Data Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 font-mono">
        {filteredExchanges.map((ex) => (
          <div
            key={ex.id}
            className="bg-[#0f0f11] border border-[#222224] hover:border-[#333338] rounded-[4px] p-4 space-y-2.5 transition-colors"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-bold text-xs text-white">
                  {ex.name}
                </h3>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-[9px] bg-[#16161a] text-[#00d1ff] px-1.5 py-0.2 rounded border border-[#222224]">
                    {ex.type}
                  </span>
                  <span className="text-[9px] text-[#808080]">
                    {ex.protocolVersion}
                  </span>
                </div>
              </div>

              <span className="status-chip-optimal text-[9px] px-1.5 py-0.5 rounded-[2px] inline-flex items-center gap-1">
                <CheckCircle2 className="w-2.5 h-2.5" />
                <span>{ex.status}</span>
              </span>
            </div>

            <div className="space-y-1 text-xs">
              <div className="flex justify-between text-[#808080]">
                <span>Feed Latency:</span>
                <span className="text-[#00ff88] font-bold">{ex.latencyMs}ms</span>
              </div>
              <div className="flex justify-between text-[#808080]">
                <span>24h Volume:</span>
                <span className="text-white font-semibold">{formatUsd(ex.volume24hUsd)}</span>
              </div>
              <div className="flex justify-between text-[#808080]">
                <span>Pool Depth Tracked:</span>
                <span className="text-[#e0e0e0]">
                  {formatUsd(ex.liquidityIndexedUsd)}
                </span>
              </div>
            </div>

            <div className="pt-2 border-t border-[#222224] flex flex-wrap gap-1">
              {ex.chains.map((net) => {
                const networkConfig = SUPPORTED_NETWORKS.find((n) => n.id === net);
                return (
                  <span
                    key={net}
                    className="text-[9px] bg-[#141416] text-[#808080] px-1.5 py-0.2 rounded border border-[#222224]"
                  >
                    {networkConfig?.shortName || net}
                  </span>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
