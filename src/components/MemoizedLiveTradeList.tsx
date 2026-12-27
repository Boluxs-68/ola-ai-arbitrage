import React, { memo, useCallback } from 'react';
import { CheckSquare, Square } from 'lucide-react';
import { SUPPORTED_NETWORKS } from '../data/exchanges';
import { getStrategyConfig } from '../data/arbitrageStrategies';
import { ArbitrageOpportunity, NetworkConfig, NetworkId } from '../types';
import { formatUsd } from '../utils/arbitrageMath';

const NETWORK_BY_ID: Record<NetworkId, NetworkConfig> = SUPPORTED_NETWORKS.reduce(
  (acc, net) => {
    acc[net.id] = net;
    return acc;
  },
  {} as Record<NetworkId, NetworkConfig>
);

const ZERO_FEE_PROVIDERS = new Set([
  'balancer_vault',
  'maker_dss_flash',
  'morpho_blue',
  'euler_v2',
]);

interface OpportunityRowProps {
  opp: ArbitrageOpportunity;
  isSelected: boolean;
  onSelect: (opp: ArbitrageOpportunity) => void;
}

export const MemoizedOpportunityRow = memo<OpportunityRowProps>(
  ({ opp, isSelected, onSelect }) => {
    const net = NETWORK_BY_ID[opp.networkId];
    const strategyLabel = getStrategyConfig(opp.strategyType, opp).shortLabel;
    const isZeroFee = ZERO_FEE_PROVIDERS.has(opp.flashLoanProvider);

    const handleClick = useCallback(() => {
      onSelect(opp);
    }, [onSelect, opp]);

    return (
      <div
        id={`opportunity-row-${opp.id}`}
        onClick={handleClick}
        className={`grid grid-cols-12 items-center px-4 py-3 cursor-pointer text-xs transition-colors font-mono tabular-nums ${
          isSelected ? 'bg-[#18181c] border-l-2 border-[#00ff88]' : 'hover:bg-[#141416]'
        }`}
      >
        {/* Network Icon & Name */}
        <div className="col-span-2 flex items-center gap-1.5">
          <span className="text-sm">{net?.icon}</span>
          <span className="font-bold text-[#e0e0e0]">{net?.shortName}</span>
        </div>

        {/* Execution Route */}
        <div className="col-span-4 pr-2">
          <div className="flex items-center gap-1.5 font-semibold text-white truncate text-[11px]">
            <span className="truncate">{opp.tokenPair}</span>
            {opp.quoteSource === 'LIVE_DEX_QUOTE' ? (
              <span className="text-[8px] px-1 py-0.2 rounded bg-[#00ff88]/15 text-[#00ff88] border border-[#00ff88]/40 font-bold shrink-0">
                LIVE QUOTE
              </span>
            ) : (
              <span className="text-[8px] px-1 py-0.2 rounded bg-[#38bdf8]/15 text-[#38bdf8] border border-[#38bdf8]/30 font-bold shrink-0">
                PAPER
              </span>
            )}
          </div>
          <div className="text-[10px] text-[#808080] truncate mt-0.5">
            <span className="text-[#00d1ff] font-semibold">{strategyLabel}</span>
            <span className="mx-1.5">·</span>
            <span>{opp.exchangesInvolved.join(' → ')}</span>
          </div>
        </div>

        {/* Loan Amount */}
        <div className="col-span-2">
          <div className="text-slate-200 font-semibold">{formatUsd(opp.loanAmountUsd)}</div>
          <div className="text-[9px]">
            {isZeroFee ? (
              <span className="text-[#a5b4fc] font-bold">0.00% FEE</span>
            ) : (
              <span className="text-[#808080]">{opp.flashLoanProvider}</span>
            )}
          </div>
        </div>

        {/* Net Profit */}
        <div className="col-span-2 font-bold text-[#ffb300]">
          +{formatUsd(opp.netProfitUsd)}
        </div>

        {/* User Payout 75% */}
        <div className="col-span-2 text-right font-bold text-[#00ff88] text-[13px]">
          +{formatUsd(opp.userPayoutUsd)}
        </div>
      </div>
    );
  },
  (prev, next) =>
    prev.isSelected === next.isSelected &&
    prev.onSelect === next.onSelect &&
    prev.opp.id === next.opp.id &&
    prev.opp.networkId === next.opp.networkId &&
    prev.opp.tokenPair === next.opp.tokenPair &&
    prev.opp.loanAmountUsd === next.opp.loanAmountUsd &&
    prev.opp.netProfitUsd === next.opp.netProfitUsd &&
    prev.opp.userPayoutUsd === next.opp.userPayoutUsd &&
    prev.opp.flashLoanProvider === next.opp.flashLoanProvider &&
    prev.opp.strategyType === next.opp.strategyType &&
    prev.opp.quoteSource === next.opp.quoteSource
);

MemoizedOpportunityRow.displayName = 'MemoizedOpportunityRow';

interface LiveTradeListProps {
  opportunities: ArbitrageOpportunity[];
  selectedOppId?: string;
  onSelectOpportunity: (opp: ArbitrageOpportunity) => void;
}

export const MemoizedLiveTradeList = memo<LiveTradeListProps>(
  ({ opportunities, selectedOppId, onSelectOpportunity }) => {
    if (opportunities.length === 0) {
      return (
        <div className="py-10 px-4 text-center text-xs font-mono text-[#808080]">
          No live trade signals match the active chain, provider, or strategy filters.
        </div>
      );
    }

    return (
      <div className="divide-y divide-[#222224] max-h-[500px] overflow-y-auto">
        {opportunities.map((opp) => (
          <MemoizedOpportunityRow
            key={opp.id}
            opp={opp}
            isSelected={selectedOppId === opp.id}
            onSelect={onSelectOpportunity}
          />
        ))}
      </div>
    );
  }
);

MemoizedLiveTradeList.displayName = 'MemoizedLiveTradeList';

interface SimulChainCardProps {
  network: NetworkConfig;
  isChecked: boolean;
  bestOpp?: ArbitrageOpportunity;
  concurrentCount: number;
  onToggle: (networkId: NetworkId) => void;
}

export const MemoizedSimulChainCard = memo<SimulChainCardProps>(
  ({ network, isChecked, bestOpp, concurrentCount, onToggle }) => {
    const isZeroFeeProvider = bestOpp ? ZERO_FEE_PROVIDERS.has(bestOpp.flashLoanProvider) : false;

    const handleClick = useCallback(() => {
      onToggle(network.id);
    }, [onToggle, network.id]);

    return (
      <div
        onClick={handleClick}
        className={`p-2 rounded-[4px] border transition cursor-pointer select-none flex flex-col justify-between ${
          isChecked
            ? 'bg-[#181824] border-[#6366f1]/60 text-white'
            : 'bg-[#0e0e12] border-[#222224] text-[#55555c] opacity-60'
        }`}
      >
        <div className="flex items-center justify-between text-[11px] mb-1">
          <div className="flex items-center gap-1">
            <span>{network.icon}</span>
            <span className="font-bold">{network.shortName}</span>
          </div>
          {isChecked ? (
            <CheckSquare className="w-3.5 h-3.5 text-[#00ff88]" />
          ) : (
            <Square className="w-3.5 h-3.5 text-[#55555c]" />
          )}
        </div>

        <div className="text-[10px] space-y-0.5">
          <div className="text-[#808080] truncate">{bestOpp?.tokenPair || 'Scanning...'}</div>
          <div className="font-bold text-[#00ff88]">
            {bestOpp ? `+${formatUsd(bestOpp.userPayoutUsd)}` : '---'}
          </div>
          <div className="text-[9px] truncate flex items-center justify-between">
            {isZeroFeeProvider ? (
              <span className="text-[#a5b4fc] font-bold">0% FEE</span>
            ) : (
              <span className="text-[#808080]">
                {bestOpp?.flashLoanProvider?.slice(0, 7) || 'Aave'}
              </span>
            )}
            <span className="text-[#38bdf8] font-bold">{concurrentCount}x tx</span>
          </div>
        </div>
      </div>
    );
  },
  (prev, next) =>
    prev.isChecked === next.isChecked &&
    prev.concurrentCount === next.concurrentCount &&
    prev.network.id === next.network.id &&
    prev.onToggle === next.onToggle &&
    prev.bestOpp?.id === next.bestOpp?.id &&
    prev.bestOpp?.userPayoutUsd === next.bestOpp?.userPayoutUsd &&
    prev.bestOpp?.tokenPair === next.bestOpp?.tokenPair
);

MemoizedSimulChainCard.displayName = 'MemoizedSimulChainCard';
