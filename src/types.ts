export type NetworkId = 'ethereum' | 'arbitrum' | 'optimism' | 'base' | 'polygon' | 'avalanche' | 'bsc' | 'solana';

export type MevProtectionRelayId = 'flashbots' | 'bloxroute' | 'titan';

export interface MevRelayConfig {
  id: MevProtectionRelayId;
  name: string;
  badge: string;
  tagline: string;
  latencyMs: number;
  antiFrontrunning: string;
  revertProtection: string;
  builderEndpoint: string;
  description: string;
}

export interface NetworkConfig {
  id: NetworkId;
  name: string;
  shortName: string;
  chainId: number;
  nativeCurrency: {
    name: string;
    symbol: string;
    decimals: number;
    usdPrice: number;
  };
  rpcUrl: string;
  privateRelay: string;
  blockTimeSec: number;
  avgGasGwei: number;
  icon: string;
  color: string;
  isActive: boolean;
  contractAddress?: string;
  explorerUrl?: string;
  wssUrl?: string;
}

export type FlashLoanProviderId =
  | 'aave_v3'
  | 'balancer_vault'
  | 'uniswap_v3'
  | 'maker_dss_flash'
  | 'morpho_blue'
  | 'euler_v2'
  | 'pancakeswap_v3'
  | 'radiant_capital';

export interface FlashLoanProvider {
  id: FlashLoanProviderId;
  name: string;
  protocol: string;
  feeBps: number; // e.g. 5 for 0.05% (Aave), 0 for Balancer, 0 for MakerDAO / Morpho
  feePercent: number; // e.g. 0.05% or 0.00%
  maxLiquidityUsd: number;
  supportedTokens: string[];
  contractAddress: string;
  repaymentConstraint: 'same_block_atomic' | 'flash_swap_callback';
  features: string[];
  supportedChains?: NetworkId[];
}

export interface SyndicatedFlashLoanLeg {
  provider: FlashLoanProviderId;
  providerName: string;
  amountUsd: number;
  feePercent: number;
  feeUsd: number;
  token: string;
}

export interface TokenInfo {
  symbol: string;
  name: string;
  decimals: number;
  address: string;
  usdPrice: number;
  logo: string;
}

export interface SwapRouteStep {
  step: number;
  exchangeId: string;
  exchangeName: string;
  exchangeType: 'DEX' | 'Aggregator' | 'CEX_Bridge';
  action: 'BUY' | 'SELL' | 'SWAP' | 'FLASH_BORROW' | 'FLASH_REPAY';
  tokenIn: string;
  tokenOut: string;
  amountIn: number;
  amountOut: number;
  pricePerUnit: number;
  poolFeePercent?: number;
  priceImpactPercent: number;
  liquidityAvailableUsd: number;
  gasEstimated: number;
}

export type ArbitrageComplexityTier = 'SIMPLE' | 'TRIANGULAR' | 'ADVANCED';

export type ArbitrageStrategyType =
  | 'SIMPLE_SPATIAL'
  | 'TRIANGULAR_CYCLIC'
  | 'MULTI_HOP_GRAPH'
  | 'CLMM_TICK_STAT_ARB'
  | 'SYNDICATED_FLASH_MATRIX'
  | 'CEX_DEX_HYBRID';

export interface ArbitrageStrategySystemConfig {
  id: ArbitrageStrategyType;
  name: string;
  shortLabel: string;
  tier: ArbitrageComplexityTier;
  description: string;
  topologyFormula: string;
  hopCountRange: [number, number];
  avgExecutionTimeMs: number;
  gasOverheadMultiplier: number;
  targetSpreadBps: [number, number];
  riskProfile: 'LOW' | 'LOW_MEDIUM' | 'MODERATE_QUANT';
  enabledByDefault: boolean;
  keyMechanics: string[];
}

export type ExecutionMode = 'MAINNET_LIVE' | 'PAPER_SIMULATION';

export interface DeployedContractRecord {
  networkId: NetworkId;
  address: string;
  verifiedOnChain: boolean;
  bytecodeBytes: number;
  blockNumber: number;
  codeHash?: string | null;
  verifiedAt: number;
  explorerUrl?: string;
}

export interface WalletTokenBalance {
  symbol: string;
  address: string;
  decimals: number;
  balance: number;
  usdValue: number;
  networkId: NetworkId;
}

export interface ArbitrageOpportunity {
  id: string;
  networkId: NetworkId;
  tokenPair: string; // e.g. "USDC/WETH/DAI/USDC"
  strategyType?: ArbitrageStrategyType;
  complexityTier?: ArbitrageComplexityTier;
  loanToken: string;
  loanAmount: number; // In token units
  loanAmountUsd: number; // Must be >= $25,000 (Mandated unit trade floor)
  flashLoanProvider: FlashLoanProviderId;
  grossProfitUsd: number;
  loanFeeUsd: number;
  dexFeesUsd: number;
  estimatedGasUsd: number;
  estimatedGasGwei: number;
  slippageTolerancePercent: number;
  netProfitUsd: number;
  userPayoutUsd: number; // 75% of Net Profit
  adminFeeUsd: number; // 25% of Net Profit
  roiPercent: number;
  profitPercent?: number;
  route: SwapRouteStep[];
  exchangesInvolved: string[];
  executionTimeMs: number;
  simulationStatus: 'VERIFIED' | 'SIMULATING' | 'REVERT_RISK' | 'STALE';
  mevRiskScore: 'LOW' | 'MEDIUM' | 'HIGH';
  privateRelayAvailable: boolean;
  honeypotCheckPassed: boolean;
  liquiditySnapshotTimestamp: number;
  aiConfidenceScore: number; // 0-100%
  aiAnalysisSummary?: string;
  isSyndicated?: boolean;
  syndicatedProviders?: SyndicatedFlashLoanLeg[];
  isMultiChainSimultaneous?: boolean;
  batchGroupId?: string;
  crossRateProduct?: number; // For triangular & cyclic strategies (e.g. 1.0124)
  stealthShield?: StealthExecutionProof;
  quoteSource?: 'LIVE_DEX_QUOTE' | 'PAPER_BENCHMARK';
  isSimulated?: boolean;
  meetsProfitHurdle?: boolean;
  rawRoundTripDeltaUsd?: number;
}

export interface TradeExecutionRecord {
  id: string;
  timestamp: number;
  networkId: NetworkId;
  txHash: string;
  strategyType?: ArbitrageStrategyType;
  complexityTier?: ArbitrageComplexityTier;
  loanToken: string;
  loanAmountUsd: number;
  provider: FlashLoanProviderId;
  routeSummary: string;
  grossProfitUsd: number;
  loanFeeUsd: number;
  dexFeesUsd: number;
  gasCostUsd: number;
  netProfitUsd: number;
  userPayoutUsd: number;
  adminFeeUsd: number;
  status: 'SUCCESS' | 'REVERTED_SAFE' | 'FAILED' | 'PENDING';
  blockNumber: number;
  executionLatencyMs: number;
  relayUsed: string;
  gasUsed: number;
  effectiveGasPriceGwei: number;
  gasSavedUsd?: number;
  profitPercent?: number;
  isSimultaneousBatch?: boolean;
  batchGroupId?: string;
  chainsInBatch?: NetworkId[];
  syndicatedProviders?: string[];
  stealthShield?: StealthExecutionProof;
  executionMode?: ExecutionMode;
  isSimulated?: boolean;
  verifiedOnChain?: boolean;
}

export interface BlockchainSocketInfo {
  networkId: NetworkId;
  networkName: string;
  shortName: string;
  wssEndpoint: string;
  rpcEndpoint: string;
  status: 'CONNECTED' | 'STREAMING' | 'RECONNECTING' | 'DISCONNECTED';
  blockHeight: number;
  blockTimeSec: number;
  latencyMs: number;
  pendingTxRate: number; // transactions per second
  gasGwei: number;
  flashLoanListenersActive: number;
  lastMessageTime: number;
  eventsReceived: number;
  color: string;
  icon: string;
}

export interface SimultaneousExecutionBatchResult {
  batchId: string;
  timestamp: number;
  chainsExecuted: NetworkId[];
  totalOpportunities: number;
  successfulTrades: number;
  totalBorrowedUsd: number;
  totalGrossProfitUsd: number;
  totalNetProfitUsd: number;
  totalUserPayoutUsd: number;
  totalAdminFeeUsd: number;
  totalGasSavedUsd: number;
  records: TradeExecutionRecord[];
  providerBreakdown: Record<string, number>;
  stealthShieldsCount?: number;
}

export interface ExchangeConnector {
  id: string;
  name: string;
  category: 'DEX' | 'Aggregator' | 'CEX';
  chains: NetworkId[];
  protocolVersion: string;
  status: 'ONLINE' | 'DEGRADED' | 'MAINTENANCE';
  latencyMs: number;
  volume24hUsd: number;
  liquidityIndexedUsd: number;
  type: 'AMMV2' | 'AMMV3' | 'Orderbook' | 'Hybrid' | 'StableSwap';
  endpoint: string;
}

export interface MevStealthProtectionSettings {
  enabled: boolean;
  hideFromPublicMempool: boolean; // Zero public mempool gossip (RFC-private builder push only)
  encryptedCalldataCommitReveal: boolean; // Encrypted calldata & keccak256 commit-reveal wrapper
  confidentialBuilderEnclave: boolean; // SGX/TDX confidential builder enclave sealing
  stealthBlockSlotObfuscation: boolean; // Strip public ABI selectors & split routes so trades stay hidden from block observers
  antiSandwichStressTest: boolean; // Pre-dispatch JIT squeeze & sandwich simulation
  ephemeralProxyExecutor: boolean; // CREATE2 rotating single-use execution proxy per trade
}

export interface StealthExecutionProof {
  visibilityMode: 'HIDDEN_IN_PRIVATE_BLOCK_ENCLAVE' | 'PRIVATE_RELAY_SEALED';
  mempoolBroadcast: 'ZERO_PUBLIC_GOSSIP';
  searcherVisibility: 'ENCRYPTED_SEALED_SLOT' | 'OBFUSCATED_INTERNAL_CALL';
  commitRevealHash: string;
  encryptedPayloadDigest: string;
  ephemeralExecutorProxy: string;
  builderEnclave: string;
  builderRpc?: string;
  isolationMode?: string;
  zeroPublicFallback?: boolean;
  sandwichGuardPassed: boolean;
  decoyHopsInjected: number;
}

export interface UserSettingsState {
  theme: 'dark' | 'light' | 'system';
  minTradeSizeUsd: number; // Default 25,000 (/trade/blockchain mandated floor)
  maxLoanSizeUsd: number; // e.g. 5,000,000
  maxSlippagePercent: number; // e.g. 0.5%
  minNetProfitUsd: number; // Default $20 (0.08% of $25,000)
  maxGasPriceGwei: number; // e.g. 80 Gwei
  autoExecute: boolean;
  enabledNetworks: Record<NetworkId, boolean>;
  preferredProviders: Record<FlashLoanProviderId, boolean>;
  privateRelayOnly: boolean;
  soundAlerts: boolean;
  telegramAlerts: boolean;
  telegramChatId?: string;
  emergencyStop: boolean;
  gasOptimization: GasOptimizationSettings;
  stealthProtection?: MevStealthProtectionSettings;
}

export type GasOptimizationMode = 'eco' | 'standard' | 'turbo' | 'custom';

export interface GasOptimizationSettings {
  mode: GasOptimizationMode;
  maxPriorityFeeGwei: number;
  maxBaseFeeGwei: number;
  calldataCompression: boolean;
  zeroFeeFlashLoanPriority: boolean;
  mevPrivateRelayProtection: boolean;
  autoDelayHighGas: boolean;
  l2GasRebateEstimation: boolean;
}

export interface GasMetricsByChain {
  networkId: NetworkId;
  baseFeeGwei: number;
  priorityFeeGwei: number;
  fastGwei: number;
  instantGwei: number;
  avgTxCostUsd: number;
  optimizedTxCostUsd: number;
  gasSavedPercent: number;
  congestionLevel: 'LOW' | 'NORMAL' | 'ELEVATED' | 'HIGH';
  trend: 'FALLING' | 'STABLE' | 'RISING';
  recommendedWindow: string;
}

export type UserRole = 'Trader' | 'Pro' | 'Quant' | 'Admin';
export type AccountStatus = 'ACTIVE' | 'PENDING' | 'SUSPENDED' | 'SOFT_DELETED';

export interface PlatformUser {
  id: string;
  walletAddress: string;
  username: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  registeredAt: number;
  lastActiveAt: number;
  totalVolumeUsd: number;
  totalNetProfitUsd: number;
  totalAdminFeesGeneratedUsd: number;
  executionCount: number;
  successfulTrades: number;
  revertedTrades: number;
  totalProfitUsd: number;
  kycStatus: 'NOT_REQUIRED' | 'VERIFIED' | 'TIER_2_INSTITUTIONAL';
}

export interface SystemHealthMetric {
  rpcLatencies: Record<NetworkId, number>;
  relayStatus: {
    flashbotsProtect: { status: 'OPTIMAL' | 'DEGRADED'; latencyMs: number };
    bloxrouteBDN: { status: 'OPTIMAL' | 'DEGRADED'; latencyMs: number };
    edenNetwork: { status: 'OPTIMAL' | 'DEGRADED'; latencyMs: number };
    titanBuilder: { status: 'OPTIMAL' | 'DEGRADED'; latencyMs: number };
  };
  strategyWorkers: {
    workerId: string;
    networkId: NetworkId;
    status: 'RUNNING' | 'IDLE' | 'PAUSED';
    activeSimulations: number;
    lastBlockProcessed: number;
    memUsageMb: number;
  }[];
  treasury: {
    multisigAddress: string;
    threshold: string; // e.g. "3 of 5"
    timelockDelayHours: number; // e.g. 48
    accumulatedAdminFeeUsd: number;
    availableToDistributeUsd: number;
    lastDistributionTimestamp: number;
  };
  globalCircuitBreaker: boolean;
}

export interface AuditIncident {
  id: string;
  timestamp: number;
  severity: 'INFO' | 'WARNING' | 'CRITICAL' | 'RESOLVED';
  title: string;
  description: string;
  affectedContracts: string[];
  actionTaken: string;
}

export interface TokenAllowance {
  tokenSymbol: string;
  tokenAddress: string;
  spenderName: string;
  spenderAddress: string;
  allowance: string; // e.g. "Unlimited" or "0"
  allowanceValueUsd: number;
  networkId: NetworkId;
  riskLevel: 'SAFE' | 'REVOKE_RECOMMENDED';
  source?: 'ON_CHAIN_RPC' | 'PAPER_SIMULATION';
}

export interface CloudTradeLogEntry {
  txHash: string;
  timestamp: number;
  networkId: NetworkId;
  pair: string;
  loanAmountUsd: number;
  netProfitUsd: number;
  userPayoutUsd: number;
  gasFeePaidUsd: number;
  simultaneousBatchId?: string;
  stealthMode?: string;
  commitHash?: string;
  isSimulated?: boolean;
  executionMode?: ExecutionMode;
}

export interface CloudPerpetualTradingState {
  isActivated: boolean;
  autoTradeEnabled: boolean;
  firstGasDepositTxHash?: string;
  firstGasAmount: number;
  firstGasSymbol: string;
  firstGasNetworkId: NetworkId;
  firstGasPaidTimestamp?: number;
  autoGasReserveUsd: number; // Gas reserve fund automatically replenished from trade profits
  totalTradesExecuted: number;
  totalGrossProfitUsd: number;
  totalNetProfitUsd: number;
  totalUserPayoutUsd: number; // 75%
  totalAdminFeeUsd: number; // 25%
  totalGasFeesPaidUsd: number;
  lastExecutionTimestamp?: number;
  status: 'IDLE_AWAITING_FIRST_GAS' | 'ACTIVATED_RUNNING_PERPETUAL' | 'PAUSED_EMERGENCY';
  gcpInstanceId: string;
  gcpRegion: string;
  autoCompoundingPercent: number; // % of profits diverted to gas reserve (e.g. 5%)
  activeSimultaneousChains: NetworkId[];
  lastBatchExecutedCount?: number;
  recentTrades: CloudTradeLogEntry[];
  stealthProtectedCount?: number;
  signerConfigured?: boolean;
  daemonMode?: 'LIVE_SIGNER' | 'PAPER_SIMULATION';
}

export const MIN_UNIT_TRADE_SIZE_USD = 25000; // Hard constraint 1: $25,000 per trade per blockchain floor
export const MIN_PROFIT_TARGET_PERCENT = 0.08; // Hard constraint 2: 0.08% (8 bps) minimum expected net profit target
export const MIN_PROFIT_TARGET_USD = 20; // $20 net profit target on $25,000 unit trade (0.08%)

export interface FlashLoanProviderAdapter {
  id: FlashLoanProviderId;
  name: string;
  protocol: string;
  adapterContract: string;
  feeBps: number;
  feePercent: number;
  maxLiquidityUsd: number;
  availableLiquidityUsd: number;
  supportedChains: NetworkId[];
  isCompatibleWithMultiBorrow: boolean;
  repaymentCallback: string;
}

export interface CombinedProviderLoanPlan {
  totalBorrowedUsd: number;
  unitTradeCompliant: boolean; // Must be >= $25,000 per trade/blockchain
  profitTargetCompliant: boolean; // Must be >= 0.08% of borrowed amount
  expectedNetProfitUsd: number;
  expectedProfitPct: number;
  providersUsed: SyndicatedFlashLoanLeg[];
  aggregateFlashLoanFeeUsd: number;
  blendedFlashFeeBps: number;
}

export interface PerChainWorkerStatus {
  networkId: NetworkId;
  name: string;
  status: 'ACTIVE_SCANNING' | 'EXECUTING_ATOMIC' | 'COOLED_DOWN' | 'OFFLINE';
  activeWorkers: number;
  lastBlockHeight: number;
  blockCadenceSec: number;
  concurrentUnitTradesCount: number;
  dailyVolumeUsd: number;
  dailyNetProfitUsd: number;
  lastOpportunityTime: number;
}

export interface GlobalCoordinatorState {
  totalConcurrentTrades: number;
  activeChainsCount: number;
  perChainWorkers: Record<NetworkId, PerChainWorkerStatus>;
  globalCircuitBreaker: boolean;
  totalVolumeArbitragedUsd: number;
  totalNetProfitUsd: number;
  lastGlobalSyncTimestamp: number;
}

export type DecisionAction = 'EXECUTE' | 'ABORT';
export type FloorReconciliationStatus = 'AT_Q_STAR' | 'AT_FLOOR' | 'ABORTED_BELOW_FLOOR';
export type OpportunityType = 'arbitrage' | 'cross_exchange' | 'sandwich' | 'backrun';

export interface MevAgentV2Config {
  minBorrowUsd: number; // default $25,000 (Hard constraint 1: Unit trade size per trade per blockchain)
  minNetProfitUsd: number; // default $20 (Hard constraint 2: 0.08% of $25k)
  minNetProfitPct: number; // default 0.08%
  minNetProfitBps: number; // default 8 bps (0.08%)
  maxGasUsd: number; // default $150
  maxGasPctOfProfit: number; // default 25%
  maxSlippageBps: number; // default 25 bps (0.25%)
  maxBorrowPctOfPoolLiq: number; // default 0.02 (2.0% -> $25k / 0.02 = $1.25M min pool depth)
  maxQuoteAgeMs: number; // default 2500 ms
  oracleDivergenceBps: number; // default 15 bps
  gasBudgetUsd: number; // default $1500
  floorSafetyMarginPct: number; // default 15%
  safetySpreadBps: number; // default 12 bps
  kellyFraction: number; // default 0.25
  publicOpportunityTtlMs: number; // default 400 ms
  competitionDiscountPct: number; // default 20%
  largeNotionalThresholdUsd: number; // default $25,000
  largeNotionalVisibilityDiscountPct: number; // default 0% (waived under Stealth TEE Enclave)
  builderMarginBps: number; // default 15 bps
  maxBidPctOfProfit: number; // default 30%
  dailyLossLimitUsd: number; // default $500
  consecutiveFailuresThreshold: number; // default 3
  floorRejectRateAlertPct: number; // default 75%
}

export interface MevAgentV2DecisionRecord {
  decision_id: string;
  prompt_version: '2.0';
  timestamp_utc: string;
  chain: NetworkId;
  venues: string[];
  opportunity_type: OpportunityType;
  quotes_age_ms: number;
  gross_spread_bps: number;
  min_spread_bps_required: number;
  gross_profit_usd: number;
  fees: {
    flash: number;
    swap: number;
    gas: number;
    slippage: number;
  };
  net_profit_usd: number;
  q_star_unconstrained: number;
  q_reconciled: number;
  floor_applied: boolean;
  floor_reconciliation: FloorReconciliationStatus;
  profit_at_floor_usd: number;
  sizing_grid_points: number;
  kelly_fraction_applied: number;
  competition_discount_pct: number;
  large_notional_discount_pct: number;
  builder_bid_usd: number;
  relays_used: string[];
  constraints_checked: {
    C1_atomicity: boolean;
    C2_borrow_floor: boolean;
    C3_profit_floor: boolean;
    C4_gas_ceiling: boolean;
    C5_slippage_ceiling: boolean;
    C6_liquidity_depth_gate: boolean;
    C7_route_validation: boolean;
    C8_oracle_sanity: boolean;
    C9_wallet_hygiene: boolean;
    C10_notional_spread_gate: boolean;
    C11_stealth_block_privacy?: boolean;
  };
  action: DecisionAction;
  abort_reason: string | null;
  tx_hash: string | null;
  included: boolean | null;
  realized_net_profit_usd: number | null;
  stealth_shield?: StealthExecutionProof;
}

export interface GcpBudgetBreakdown {
  cloudRunUsd: number;
  firestoreUsd: number;
  geminiAiUsd: number;
  networkEgressUsd: number;
}

export interface AdminBudgetAlert {
  id: string;
  type: 'BUDGET_THRESHOLD_EXCEEDED';
  severity: 'warning' | 'critical';
  title: string;
  message: string;
  spendUsd: number;
  dailyLimitUsd: number;
  utilizationPct: number;
  thresholdPct: number;
  acknowledged: boolean;
  acknowledgedAt?: number;
  acknowledgedBy?: string;
  projectId: string;
  sourceFunction: string;
  dateKey: string;
  createdAt: number;
}

export interface GcpBudgetStatus {
  projectId: string;
  firestoreDatabaseId: string;
  dateKey: string;
  dailyLimitUsd: number;
  dailySpendUsd: number;
  utilizationPct: number;
  thresholdPct: number;
  exceeded80Pct: boolean;
  cloudFunctionName: string;
  scheduleExpression: string;
  pubsubTopic: string;
  lastCheckedAt: number;
  breakdown: GcpBudgetBreakdown;
  alerts: AdminBudgetAlert[];
}

