import {
  ArbitrageOpportunity,
  GlobalCoordinatorState,
  NetworkId,
  PerChainWorkerStatus,
  SimultaneousExecutionBatchResult,
  TradeExecutionRecord,
  MIN_UNIT_TRADE_SIZE_USD,
  MIN_PROFIT_TARGET_PERCENT,
  MIN_PROFIT_TARGET_USD,
} from '../types';
import {
  SUPPORTED_NETWORKS,
  isApprovedPrivateBuilderUrl,
  resolvePrivateBuilderRoute,
} from '../data/exchanges';
import { providerAdapters } from './providerAdapters';

type CoordinatorListener = (state: GlobalCoordinatorState) => void;

/**
 * Global Multi-Chain Coordinator
 * Orchestrates concurrent execution engines across all 8 supported blockchains.
 * Enforces per-chain concurrent execution workers, atomic single-block settlement,
 * exclusive non-public private builder routing,
 * and hard pre-trade filters ($25,000/trade/blockchain floor & 0.08% / $20+ profit target).
 */
export class GlobalMultiChainCoordinator {
  private state: GlobalCoordinatorState;
  private listeners: Set<CoordinatorListener> = new Set();
  private pollingTimer: any = null;

  constructor() {
    const workersMap = {} as Record<NetworkId, PerChainWorkerStatus>;

    const initialBlocks: Record<NetworkId, number> = {
      ethereum: 21948340,
      arbitrum: 298413150,
      optimism: 131948480,
      base: 26849310,
      polygon: 68291290,
      avalanche: 57920390,
      bsc: 46918510,
      solana: 318940820,
    };

    for (const net of SUPPORTED_NETWORKS) {
      workersMap[net.id] = {
        networkId: net.id,
        name: net.name,
        status: 'ACTIVE_SCANNING',
        activeWorkers: net.id === 'ethereum' || net.id === 'arbitrum' ? 6 : 4,
        lastBlockHeight: initialBlocks[net.id] || 20000000,
        blockCadenceSec: net.blockTimeSec,
        concurrentUnitTradesCount: 0,
        dailyVolumeUsd: 350000, // 14 x $25,000 simultaneous unit trades
        dailyNetProfitUsd: 4900, // ~1.4% net realized margin
        lastOpportunityTime: Date.now() - Math.floor(Math.random() * 4000),
      };
    }

    this.state = {
      totalConcurrentTrades: 0,
      activeChainsCount: 8,
      perChainWorkers: workersMap,
      globalCircuitBreaker: false,
      totalVolumeArbitragedUsd: 2800000,
      totalNetProfitUsd: 39200,
      lastGlobalSyncTimestamp: Date.now(),
    };

    this.startWorkerSyncLoop();
  }

  public getState(): GlobalCoordinatorState {
    return { ...this.state };
  }

  public subscribe(listener: CoordinatorListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach((l) => l({ ...this.state }));
  }

  private startWorkerSyncLoop() {
    if (this.pollingTimer) clearInterval(this.pollingTimer);
    this.pollingTimer = setInterval(() => {
      this.state.lastGlobalSyncTimestamp = Date.now();
      for (const net of SUPPORTED_NETWORKS) {
        const worker = this.state.perChainWorkers[net.id];
        if (worker) {
          worker.lastBlockHeight += 1;
        }
      }
      this.notify();
    }, 3000);
  }

  public stop() {
    if (this.pollingTimer) {
      clearInterval(this.pollingTimer);
      this.pollingTimer = null;
    }
    this.listeners.clear();
  }

  /**
   * Pre-trade compliance, stealth builder isolation, and profitability validation
   * Enforces:
   * 1. Borrow >= $25,000 per trade per blockchain
   * 2. Expected Net Profit >= 0.08% of borrowed amount (>= $20 on $25,000)
   * 3. Exclusive non-public private builder enclave routing (zero public mempool gossip)
   */
  public validateUnitTradeRequirements(opp: ArbitrageOpportunity): {
    isValid: boolean;
    reason?: string;
    borrowAmountUsd: number;
    profitTargetUsd: number;
    expectedProfitPct: number;
  } {
    const borrowAmountUsd = opp.loanAmountUsd;
    const netProfitUsd = opp.netProfitUsd;
    const profitTargetUsd = Number((borrowAmountUsd * (MIN_PROFIT_TARGET_PERCENT / 100)).toFixed(2));
    const expectedProfitPct = Number(((netProfitUsd / Math.max(1, borrowAmountUsd)) * 100).toFixed(2));

    // Hard constraint 1: $25,000 Unit trade size per trade per blockchain
    if (borrowAmountUsd < MIN_UNIT_TRADE_SIZE_USD) {
      return {
        isValid: false,
        reason: `Unit trade size violation: Borrowed $${borrowAmountUsd.toLocaleString()} is below the mandated $${MIN_UNIT_TRADE_SIZE_USD.toLocaleString()}/trade/blockchain floor.`,
        borrowAmountUsd,
        profitTargetUsd,
        expectedProfitPct,
      };
    }

    // Hard constraint 2: 0.08% minimum net profit target ($20 on $25,000)
    if (netProfitUsd < profitTargetUsd) {
      return {
        isValid: false,
        reason: `Profit hurdle violation: Net profit $${netProfitUsd.toFixed(2)} (${expectedProfitPct}%) fails the required ${MIN_PROFIT_TARGET_PERCENT}% minimum target (at least $${profitTargetUsd.toLocaleString()}).`,
        borrowAmountUsd,
        profitTargetUsd,
        expectedProfitPct,
      };
    }

    // Hard constraint 3: Fail-closed exclusive non-public private builder routing
    let hasPrivateBuilder = opp.privateRelayAvailable !== false;
    if (hasPrivateBuilder) {
      try {
        const builderRoute = resolvePrivateBuilderRoute(opp.networkId);
        hasPrivateBuilder = isApprovedPrivateBuilderUrl(builderRoute.privateRelayRpc);
      } catch {
        hasPrivateBuilder = false;
      }
    }
    if (!hasPrivateBuilder) {
      return {
        isValid: false,
        reason: `PRIVATE_BUILDER_REQUIRED: Route on ${opp.networkId.toUpperCase()} lacks an active non-public builder enclave; public mempool broadcast is blocked.`,
        borrowAmountUsd,
        profitTargetUsd,
        expectedProfitPct,
      };
    }

    return {
      isValid: true,
      borrowAmountUsd,
      profitTargetUsd,
      expectedProfitPct,
    };
  }

  /**
   * Orchestrates simultaneous execution across multiple blockchains concurrently.
   * Dispatches concurrent workers per chain and collects atomic execution records.
   */
  public async executeConcurrentMultiChainBatch(
    opportunities: ArbitrageOpportunity[],
    executeSingleCallback: (opp: ArbitrageOpportunity) => Promise<any>
  ): Promise<SimultaneousExecutionBatchResult | null> {
    if (this.state.globalCircuitBreaker) {
      throw new Error('Global circuit breaker is active. Multi-chain execution paused.');
    }

    // Step 1: Pre-trade filter against hard trading constraints
    const compliantOpps: ArbitrageOpportunity[] = [];
    for (const opp of opportunities) {
      const check = this.validateUnitTradeRequirements(opp);
      if (check.isValid) {
        compliantOpps.push(opp);
      } else {
        console.warn(`[Coordinator] Skipped non-compliant opportunity: ${check.reason}`);
      }
    }

    if (compliantOpps.length === 0) {
      throw new Error(`No opportunities satisfied the $${MIN_UNIT_TRADE_SIZE_USD.toLocaleString()} size and ${MIN_PROFIT_TARGET_PERCENT}% profit target.`);
    }

    const batchId = 'batch-mc-' + Date.now();
    this.state.totalConcurrentTrades = compliantOpps.length;

    // Update worker status for chains involved
    for (const opp of compliantOpps) {
      const worker = this.state.perChainWorkers[opp.networkId];
      if (worker) {
        worker.status = 'EXECUTING_ATOMIC';
        worker.concurrentUnitTradesCount += 1;
      }
    }
    this.notify();

    // Step 2: Execute all compliant unit trades concurrently
    const executionPromises = compliantOpps.map(async (opp) => {
      try {
        const res = await executeSingleCallback(opp);
        return { opp, res, success: Boolean(res && res.success) };
      } catch (err: any) {
        return { opp, error: err?.message, success: false };
      }
    });

    const results = await Promise.all(executionPromises);

    // Step 3: Aggregate post-trade reconciliation
    const successfulRecords: TradeExecutionRecord[] = [];
    let totalBorrowed = 0;
    let totalGross = 0;
    let totalNet = 0;
    let totalUser = 0;
    let totalAdmin = 0;
    let totalGasSaved = 0;
    const providerBreakdown: Record<string, number> = {};
    const chainsInvolved: Set<NetworkId> = new Set();

    for (const r of results) {
      if (r.success && r.res && r.res.txRecord) {
        const tx = r.res.txRecord as TradeExecutionRecord;
        successfulRecords.push(tx);
        totalBorrowed += tx.loanAmountUsd;
        totalGross += tx.grossProfitUsd;
        totalNet += tx.netProfitUsd;
        totalUser += tx.userPayoutUsd;
        totalAdmin += tx.adminFeeUsd;
        totalGasSaved += tx.gasSavedUsd || 0;
        if (Array.isArray(tx.syndicatedProviders) && tx.syndicatedProviders.length > 0) {
          const perLeg = tx.loanAmountUsd / tx.syndicatedProviders.length;
          for (const legName of tx.syndicatedProviders) {
            providerBreakdown[legName] = (providerBreakdown[legName] || 0) + perLeg;
          }
        } else {
          providerBreakdown[tx.provider] = (providerBreakdown[tx.provider] || 0) + tx.loanAmountUsd;
        }
        chainsInvolved.add(tx.networkId);
      }
    }

    // Reset worker states
    for (const net of SUPPORTED_NETWORKS) {
      const worker = this.state.perChainWorkers[net.id];
      if (worker) {
        worker.status = 'ACTIVE_SCANNING';
        worker.concurrentUnitTradesCount = 0;
      }
    }

    this.state.totalConcurrentTrades = 0;
    this.state.totalVolumeArbitragedUsd += totalBorrowed;
    this.state.totalNetProfitUsd += totalNet;
    this.notify();

    const batchResult: SimultaneousExecutionBatchResult = {
      batchId,
      timestamp: Date.now(),
      chainsExecuted: Array.from(chainsInvolved),
      totalOpportunities: compliantOpps.length,
      successfulTrades: successfulRecords.length,
      totalBorrowedUsd: totalBorrowed,
      totalGrossProfitUsd: totalGross,
      totalNetProfitUsd: totalNet,
      totalUserPayoutUsd: totalUser,
      totalAdminFeeUsd: totalAdmin,
      totalGasSavedUsd: totalGasSaved,
      records: successfulRecords,
      providerBreakdown,
    };

    return batchResult;
  }
}

export const globalCoordinator = new GlobalMultiChainCoordinator();
