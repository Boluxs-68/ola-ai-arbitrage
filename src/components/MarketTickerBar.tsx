import React, { useState, useEffect, useRef, memo } from 'react';
import { useApp } from '../context/AppContext';
import { marketSocket, LiveTicker, SocketStatus } from '../services/marketSocket';
import { Activity, Flame, Radio, TrendingDown, TrendingUp, Zap } from 'lucide-react';

const MemoizedTickerItem = memo<{ ticker: LiveTicker; flash: 'up' | 'down' | null }>(
  ({ ticker: t, flash }) => {
    const isUp = t.change24hPercent >= 0;
    return (
      <div
        id={`ticker-item-${t.baseAsset}`}
        className={`flex items-center gap-1.5 transition-colors px-1 py-0.5 rounded-[2px] ${
          flash === 'up'
            ? 'bg-[#059669]/15'
            : flash === 'down'
            ? 'bg-[#dc2626]/15'
            : ''
        }`}
      >
        <span className="font-bold text-[#0c2340] text-[11px]">{t.baseAsset}</span>
        <span
          className={`font-semibold text-[11px] tabular-nums ${
            flash === 'up'
              ? 'text-[#047857]'
              : flash === 'down'
              ? 'text-[#b91c1c]'
              : 'text-[#334e68]'
          }`}
        >
          ${t.price >= 1000 ? t.price.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 2 }) : t.price.toFixed(t.price < 1 ? 4 : 2)}
        </span>
        <span
          className={`text-[9px] font-bold flex items-center tabular-nums ${
            isUp ? 'text-[#047857]' : 'text-[#b91c1c]'
          }`}
        >
          {isUp ? '+' : ''}
          {t.change24hPercent.toFixed(2)}%
        </span>
      </div>
    );
  },
  (prev, next) =>
    prev.flash === next.flash &&
    prev.ticker.price === next.ticker.price &&
    prev.ticker.change24hPercent === next.ticker.change24hPercent &&
    prev.ticker.baseAsset === next.ticker.baseAsset
);
MemoizedTickerItem.displayName = 'MemoizedTickerItem';

export const MarketTickerBar: React.FC = () => {
  const { selectedNetwork } = useApp();
  const [streamState, setStreamState] = useState(marketSocket.getState());
  const prevPricesRef = useRef<Record<string, number>>({});
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [flashStates, setFlashStates] = useState<Record<string, 'up' | 'down' | null>>({});

  useEffect(() => {
    const unsubscribe = marketSocket.subscribe((newState) => {
      const old = prevPricesRef.current;
      const flashes: Record<string, 'up' | 'down' | null> = {};
      const nextPrices: Record<string, number> = {};

      for (const [sym, ticker] of Object.entries(newState.tickers)) {
        if (old[sym] !== undefined && old[sym] !== ticker.price) {
          flashes[sym] = ticker.price > old[sym] ? 'up' : 'down';
        }
        nextPrices[sym] = ticker.price;
      }
      prevPricesRef.current = nextPrices;

      if (Object.keys(flashes).length > 0) {
        setFlashStates(flashes);
        if (flashTimerRef.current) {
          clearTimeout(flashTimerRef.current);
        }
        flashTimerRef.current = setTimeout(() => {
          setFlashStates({});
          flashTimerRef.current = null;
        }, 1000);
      }

      setStreamState(newState);
    });

    return () => {
      unsubscribe();
      if (flashTimerRef.current) {
        clearTimeout(flashTimerRef.current);
        flashTimerRef.current = null;
      }
    };
  }, []);

  const tickersList: LiveTicker[] = Object.values(streamState.tickers);

  const getStatusColor = (status: SocketStatus) => {
    switch (status) {
      case 'LIVE':
        return 'text-[#047857] bg-[#059669]/10 border-[#059669]/30';
      case 'CONNECTING':
      case 'RECONNECTING':
        return 'text-[#b45309] bg-[#d97706]/10 border-[#d97706]/30';
      case 'FALLBACK_REST':
        return 'text-[#0284c7] bg-[#0284c7]/10 border-[#0284c7]/30';
    }
  };

  return (
    <div
      id="market-live-ticker-bar"
      className="bg-[#f0f7fe] border-b border-[#cde0f3] px-4 py-1.5 flex items-center justify-between overflow-x-auto no-scrollbar font-mono text-xs select-none"
    >
      {/* Stream Connection Indicator */}
      <div className="flex items-center gap-3 shrink-0 mr-4 pr-3 border-r border-[#cde0f3]">
        <div className="flex items-center gap-1.5">
          <span className="relative flex h-2 w-2">
            <span
              className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                streamState.status === 'LIVE' ? 'bg-[#059669]' : 'bg-[#d97706]'
              }`}
            ></span>
            <span
              className={`relative inline-flex rounded-full h-2 w-2 ${
                streamState.status === 'LIVE' ? 'bg-[#059669]' : 'bg-[#d97706]'
              }`}
            ></span>
          </span>
          <span
            className={`text-[9px] px-1.5 py-0.2 rounded-[2px] font-bold border uppercase tracking-wider ${getStatusColor(
              streamState.status
            )}`}
          >
            {streamState.status === 'LIVE' ? 'WSS LIVE' : streamState.status}
          </span>
        </div>

        <span className="text-[10px] text-[#627d98] hidden sm:inline font-medium">
          {streamState.latencyMs}ms
        </span>
      </div>

      {/* Scrolling Tickers Strip */}
      <div className="flex items-center gap-5 shrink-0">
        {tickersList.map((t) => (
          <MemoizedTickerItem
            key={t.baseAsset}
            ticker={t}
            flash={flashStates[t.baseAsset] || null}
          />
        ))}
      </div>

      {/* Live Gas Oracle Badge on active network */}
      <div className="hidden md:flex items-center gap-2 shrink-0 ml-4 pl-3 border-l border-[#cde0f3] text-[10px] text-[#627d98]">
        <span>{selectedNetwork.shortName} Gas:</span>
        <span className="text-[#0284c7] font-bold">
          {selectedNetwork.avgGasGwei} Gwei
        </span>
      </div>
    </div>
  );
};
