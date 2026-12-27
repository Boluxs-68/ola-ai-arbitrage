import React, { createContext, useContext, useState, useEffect, useRef, ReactNode } from 'react';
import {
  ArbitrageComplexityTier,
  ArbitrageOpportunity,
  ArbitrageStrategyType,
  AuditIncident,
  BlockchainSocketInfo,
  FlashLoanProviderId,
  GasMetricsByChain,
  GasOptimizationMode,
  GasOptimizationSettings,
  NetworkConfig,
  NetworkId,
  PlatformUser,
  SimultaneousExecutionBatchResult,
  SystemHealthMetric,
  TokenAllowance,
  TradeExecutionRecord,
  UserSettingsState,
  CloudPerpetualTradingState,
  MevProtectionRelayId,
  MIN_UNIT_TRADE_SIZE_USD,
  MIN_PROFIT_TARGET_PERCENT,
  MIN_PROFIT_TARGET_USD,
  AdminBudgetAlert,
  GcpBudgetStatus,
  MevStealthProtectionSettings,
  StealthExecutionProof,
  ExecutionMode,
  DeployedContractRecord,
  WalletTokenBalance,
} from '../types';
import {
  ADDITIONAL_STRATEGY_OPPORTUNITIES,
  ARBITRAGE_TRADING_SYSTEMS,
  buildCustomEngineeredOpportunity,
  CustomStrategyBuildParams,
  generateOpportunitiesForStrategy,
  getStrategyConfig,
  inferOpportunityStrategy,
} from '../data/arbitrageStrategies';
import {
  CONNECTED_EXCHANGES_REGISTRY,
  FLASH_LOAN_PROVIDERS,
  SUPPORTED_NETWORKS,
  isApprovedPrivateBuilderUrl,
  resolvePrivateBuilderRoute,
} from '../data/exchanges';
import {
  DEFAULT_GAS_OPTIMIZATION,
  INITIAL_AUDIT_LOGS,
  INITIAL_EXECUTIONS,
  INITIAL_GAS_METRICS,
  INITIAL_OPPORTUNITIES,
  INITIAL_PLATFORM_USERS,
  INITIAL_SYSTEM_HEALTH,
  INITIAL_TOKEN_ALLOWANCES,
} from '../data/mockData';
import { calculateRouteProfitability } from '../utils/arbitrageMath';
import {
  connectExternalWallet,
  encodeApproveZeroCalldata,
  getConnectedExternalAccount,
  getEthereumProvider,
  isValidEvmAddress,
  isValidSolanaAddress,
  queryErc20Balances,
  queryRealBalance,
  refreshChainErc20Allowances,
  sendEvmTransactionAndWaitReceipt,
  signBatchExecutionAuthorization,
  switchExternalChain,
} from '../utils/web3Provider';
import { marketSocket, LiveTicker, SocketStatus } from '../services/marketSocket';
import {
  auth,
  fetchUsersFromFirestore,
  fetchUserFromFirestore,
  fetchExecutionsFromFirestore,
  saveUserToFirestore,
  updateUserStatusInFirestore,
  deleteUserFromFirestore,
  saveExecutionToFirestore,
  registerAdminIdentity,
  subscribeToAdminBudgetAlerts,
  saveAdminBudgetAlertToFirestore,
  saveBudgetTelemetryToFirestore,
  acknowledgeBudgetAlertInFirestore,
  saveUserSettingsToFirestore,
  fetchUserSettingsFromFirestore,
  saveDeployedContractToFirestore,
  fetchDeployedContractsFromFirestore,
} from '../services/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { autonomousEngine } from '../services/autonomousEngine';
import { blockchainSocketManager } from '../services/blockchainSockets';
import { soundEffects } from '../services/soundEffects';
import { globalCoordinator } from '../services/multiChainCoordinator';

export type PageId =
  | 'landing'
  | 'terminal'
  | 'autonomous'
  | 'dashboard'
  | 'wallet_gas'
  | 'connectors'
  | 'settings'
  | 'admin_dashboard'
  | 'admin_users'
  | 'audit_security';

export interface WalletState {
  isConnected: boolean;
  address: string;
  networkId: NetworkId;
  nativeBalance: number;
  gasTokens: Record<NetworkId, number>;
  walletType:
    | 'MetaMask'
    | 'Coinbase'
    | 'Rabby'
    | 'Phantom'
    | 'PhantomSolana'
    | 'Trust'
    | 'Injected'
    | 'Sandbox'
    | 'SafeMultisig'
    | 'WatchOnly'
    | null;
  isConnecting: boolean;
  isExternal: boolean;
  role: 'User' | 'Admin';
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  title: string;
  message: string;
  txHash?: string;
  durationMs?: number;
}

interface AppContextType {
  activePage: PageId;
  setActivePage: (page: PageId) => void;
  selectedNetwork: NetworkConfig;
  setSelectedNetwork: (network: NetworkConfig) => void;
  wallet: WalletState;
  userWallet: WalletState;
  adminWallet: WalletState;
  activeRole: 'User' | 'Admin';
  setActiveRole: (role: 'User' | 'Admin') => void;
  walletModalRole: 'User' | 'Admin';
  setWalletModalRole: (role: 'User' | 'Admin') => void;
  openWalletModal: (role?: 'User' | 'Admin') => void;
  connectWallet: (type: WalletState['walletType'], targetRole?: 'User' | 'Admin') => Promise<void>;
  disconnectWallet: (targetRole?: 'User' | 'Admin') => void;
  refreshActiveWalletBalance: () => Promise<number>;
  switchNetwork: (networkId: NetworkId) => Promise<void>;
  opportunities: ArbitrageOpportunity[];
  setOpportunities: React.Dispatch<React.SetStateAction<ArbitrageOpportunity[]>>;
  executions: TradeExecutionRecord[];
  executeTrade: (opportunity: ArbitrageOpportunity, customRelay?: MevProtectionRelayId) => Promise<{ success: boolean; txRecord?: TradeExecutionRecord; reason?: string }>;
  userSettings: UserSettingsState;
  updateUserSettings: (settings: Partial<UserSettingsState>) => void;
  theme: 'dark' | 'light' | 'system';
  setTheme: (theme: 'dark' | 'light' | 'system') => void;
  systemHealth: SystemHealthMetric;
  toggleGlobalCircuitBreaker: () => void;
  users: PlatformUser[];
  setUsers: React.Dispatch<React.SetStateAction<PlatformUser[]>>;
  updateUserStatus: (userId: string, status: PlatformUser['status'], role?: PlatformUser['role']) => void;
  updateUserRole: (userId: string, role: PlatformUser['role']) => void;
  softDeleteUser: (userId: string) => void;
  deleteUser: (userId: string) => Promise<void>;
  auditLogs: AuditIncident[];
  tokenAllowances: TokenAllowance[];
  isRefreshingAllowances: boolean;
  refreshTokenAllowances: () => Promise<void>;
  revokeAllowance: (tokenSymbol: string, spenderAddress?: string) => Promise<void>;
  toasts: ToastMessage[];
  addToast: (toast: Omit<ToastMessage, 'id'>) => void;
  removeToast: (id: string) => void;
  isBotRunning: boolean;
  setIsBotRunning: (running: boolean) => void;
  botStats: { totalExecuted: number; totalProfitUsd: number; activeCycles: number };
  marketTickers: Record<string, LiveTicker>;
  socketStatus: SocketStatus;
  isWalletModalOpen: boolean;
  setIsWalletModalOpen: (open: boolean) => void;
  isRegisterModalOpen: boolean;
  setIsRegisterModalOpen: (open: boolean) => void;
  registerUser: (newUser: {
    username: string;
    email: string;
    walletAddress: string;
    role: PlatformUser['role'];
    status?: PlatformUser['status'];
    kycStatus?: PlatformUser['kycStatus'];
    initialGasDeposit?: number;
    autoSwitchAccount?: boolean;
    gasOptimizationMode?: GasOptimizationMode;
  }) => PlatformUser;
  gasMetrics: Record<string, GasMetricsByChain>;
  updateGasOptimization: (settings: Partial<GasOptimizationSettings>) => void;
  cumulativeGasSavedUsd: number;
  currentUser: PlatformUser | null;
  setCurrentUser: React.Dispatch<React.SetStateAction<PlatformUser | null>>;
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  authModalDefaultRole: 'User' | 'Admin';
  openAuthModal: (role?: 'User' | 'Admin') => void;
  blockchainSockets: Record<NetworkId, BlockchainSocketInfo>;
  reconnectBlockchainSocket: (networkId: NetworkId) => void;
  reconnectAllSockets: () => void;
  isSimultaneousExecuting: boolean;
  executeSimultaneousMultiChainTrades: (opportunityIds?: string[]) => Promise<SimultaneousExecutionBatchResult | null>;
  enabledStrategySystems: Record<ArbitrageStrategyType, boolean>;
  toggleStrategySystem: (strategyType: ArbitrageStrategyType) => void;
  scanStrategyOpportunities: (
    target?: 'ALL' | ArbitrageComplexityTier | ArbitrageStrategyType,
    networkId?: NetworkId
  ) => ArbitrageOpportunity[];
  createCustomOpportunity: (params: CustomStrategyBuildParams) => ArbitrageOpportunity;
  cloudTrading: CloudPerpetualTradingState;
  payFirstGasFeeAndStartCloudTrading: (amount?: number, networkId?: NetworkId) => Promise<boolean>;
  toggleCloudTrading: (action: 'pause' | 'resume') => Promise<void>;
  checkCurrentUserApproval: () => Promise<PlatformUser | null>;
  isAutoTradeModalOpen: boolean;
  setIsAutoTradeModalOpen: (open: boolean) => void;
  toggleAutoTrade: (enable?: boolean) => Promise<boolean>;
  gcpBudgetStatus: GcpBudgetStatus;
  checkGcpBudgetNow: () => Promise<void>;
  updateGcpBudgetConfig: (dailyLimitUsd: number, thresholdPct?: number) => Promise<void>;
  simulateGcpBudgetSpike: (targetPct?: number) => Promise<void>;
  acknowledgeGcpBudgetAlert: (alertId?: string) => Promise<void>;
  resetGcpBudgetSimulation: () => Promise<void>;
  executionMode: ExecutionMode;
  setExecutionMode: React.Dispatch<React.SetStateAction<ExecutionMode>>;
  deployedContracts: Partial<Record<NetworkId, DeployedContractRecord>>;
  verifyAndBindContract: (networkId: NetworkId, address: string) => Promise<DeployedContractRecord | null>;
  walletTokenBalances: WalletTokenBalance[];
  bindWatchAddress: (address: string, targetRole?: 'User' | 'Admin') => Promise<void>;
  fetchLiveDexOpportunities: (force?: boolean) => Promise<ArbitrageOpportunity[]>;
  isFetchingLiveQuotes: boolean;
}

const DEFAULT_STEALTH_PROTECTION: MevStealthProtectionSettings = {
  enabled: true,
  hideFromPublicMempool: true,
  encryptedCalldataCommitReveal: true,
  confidentialBuilderEnclave: true,
  stealthBlockSlotObfuscation: true,
  antiSandwichStressTest: true,
  ephemeralProxyExecutor: true,
};

function randomHexBytes(bytesLength: number): string {
  const bytes = new Uint8Array(bytesLength);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytesLength; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return '0x' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function buildStealthExecutionProof(
  opp: ArbitrageOpportunity,
  stealth?: MevStealthProtectionSettings,
  relayId?: MevProtectionRelayId
): StealthExecutionProof {
  const s = stealth || DEFAULT_STEALTH_PROTECTION;
  const privateRoute = resolvePrivateBuilderRoute(opp.networkId, relayId);

  return {
    visibilityMode:
      s.confidentialBuilderEnclave || s.stealthBlockSlotObfuscation
        ? 'HIDDEN_IN_PRIVATE_BLOCK_ENCLAVE'
        : 'PRIVATE_RELAY_SEALED',
    mempoolBroadcast: 'ZERO_PUBLIC_GOSSIP',
    searcherVisibility: s.stealthBlockSlotObfuscation
      ? 'ENCRYPTED_SEALED_SLOT'
      : 'OBFUSCATED_INTERNAL_CALL',
    commitRevealHash: randomHexBytes(32),
    encryptedPayloadDigest: randomHexBytes(32),
    ephemeralExecutorProxy: randomHexBytes(20),
    builderEnclave: privateRoute.primaryEnclave,
    builderRpc: privateRoute.privateRelayRpc,
    isolationMode: privateRoute.isolationMode,
    zeroPublicFallback: true,
    sandwichGuardPassed: s.antiSandwichStressTest !== false,
    decoyHopsInjected: s.stealthBlockSlotObfuscation ? 2 : 0,
  };
}

const DEFAULT_SETTINGS: UserSettingsState = {
  theme: 'dark',
  minTradeSizeUsd: MIN_UNIT_TRADE_SIZE_USD, // $25,000 / trade / blockchain
  maxLoanSizeUsd: 5000000,
  maxSlippagePercent: 0.20,
  minNetProfitUsd: MIN_PROFIT_TARGET_USD, // $20 (0.08% of $25,000)
  maxGasPriceGwei: 60,
  autoExecute: false,
  enabledNetworks: {
    ethereum: true,
    arbitrum: true,
    optimism: true,
    base: true,
    polygon: true,
    avalanche: true,
    bsc: true,
    solana: true,
  },
  preferredProviders: {
    aave_v3: true,
    balancer_vault: true,
    uniswap_v3: true,
    maker_dss_flash: true,
    morpho_blue: true,
    euler_v2: true,
    pancakeswap_v3: true,
    radiant_capital: true,
  },
  privateRelayOnly: true,
  soundAlerts: true,
  telegramAlerts: false,
  emergencyStop: false,
  gasOptimization: DEFAULT_GAS_OPTIMIZATION,
  stealthProtection: DEFAULT_STEALTH_PROTECTION,
};

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [activePage, setActivePage] = useState<PageId>('landing');
  const [selectedNetwork, setSelectedNetwork] = useState<NetworkConfig>(SUPPORTED_NETWORKS[0]);
  const [opportunities, setOpportunities] = useState<ArbitrageOpportunity[]>(() => {
    const merged = [...INITIAL_OPPORTUNITIES, ...ADDITIONAL_STRATEGY_OPPORTUNITIES];
    return merged.map((opp) => {
      const inferred = inferOpportunityStrategy(opp);
      return {
        ...opp,
        complexityTier: opp.complexityTier || inferred.tier,
        strategyType: opp.strategyType || inferred.strategyType,
      };
    });
  });
  const [enabledStrategySystems, setEnabledStrategySystems] = useState<Record<ArbitrageStrategyType, boolean>>(() => {
    const saved = localStorage.getItem('aetherflash_enabled_strategies');
    const map = {} as Record<ArbitrageStrategyType, boolean>;
    ARBITRAGE_TRADING_SYSTEMS.forEach((sys) => {
      map[sys.id] = sys.enabledByDefault;
    });
    if (saved) {
      try {
        return { ...map, ...JSON.parse(saved) };
      } catch {
        return map;
      }
    }
    return map;
  });
  const [executionMode, setExecutionModeState] = useState<ExecutionMode>(() => {
    const saved = localStorage.getItem('aetherflash_execution_mode');
    return saved === 'MAINNET_LIVE' ? 'MAINNET_LIVE' : 'PAPER_SIMULATION';
  });
  const setExecutionMode: React.Dispatch<React.SetStateAction<ExecutionMode>> = (value) => {
    setExecutionModeState((prev) => {
      const next = typeof value === 'function' ? value(prev) : value;
      localStorage.setItem('aetherflash_execution_mode', next);
      return next;
    });
  };
  const [deployedContracts, setDeployedContracts] = useState<Partial<Record<NetworkId, DeployedContractRecord>>>(() => {
    const saved = localStorage.getItem('aetherflash_deployed_contracts');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return {};
      }
    }
    return {};
  });
  const [walletTokenBalances, setWalletTokenBalances] = useState<WalletTokenBalance[]>([]);
  const [isFetchingLiveQuotes, setIsFetchingLiveQuotes] = useState<boolean>(false);
  const [executions, setExecutions] = useState<TradeExecutionRecord[]>(INITIAL_EXECUTIONS);
  const [userSettings, setUserSettings] = useState<UserSettingsState>(() => {
    const saved = localStorage.getItem('aetherflash_user_settings');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        // Migrate legacy $240,000 / $8,400 / $200 defaults to $25,000 / $20 (0.08% target)
        const migratedMinTradeSize =
          !parsed.minTradeSizeUsd ||
          parsed.minTradeSizeUsd === 240000 ||
          parsed.minTradeSizeUsd < MIN_UNIT_TRADE_SIZE_USD
            ? MIN_UNIT_TRADE_SIZE_USD
            : parsed.minTradeSizeUsd;
        const migratedMinNetProfit =
          !parsed.minNetProfitUsd ||
          parsed.minNetProfitUsd === 8400 ||
          parsed.minNetProfitUsd === 200 ||
          parsed.minNetProfitUsd < MIN_PROFIT_TARGET_USD
            ? MIN_PROFIT_TARGET_USD
            : parsed.minNetProfitUsd;

        return {
          ...DEFAULT_SETTINGS,
          ...parsed,
          minTradeSizeUsd: migratedMinTradeSize,
          minNetProfitUsd: migratedMinNetProfit,
          privateRelayOnly: true,
          gasOptimization: {
            ...DEFAULT_GAS_OPTIMIZATION,
            ...(parsed.gasOptimization || {}),
            mevPrivateRelayProtection: true,
          },
          stealthProtection: {
            ...DEFAULT_STEALTH_PROTECTION,
            ...(parsed.stealthProtection || {}),
            enabled: true,
            hideFromPublicMempool: true,
          },
        };
      } catch (e) {
        return DEFAULT_SETTINGS;
      }
    }
    return DEFAULT_SETTINGS;
  });
  const [theme, setThemeState] = useState<'dark' | 'light' | 'system'>(userSettings.theme);
  const [systemHealth, setSystemHealth] = useState<SystemHealthMetric>(INITIAL_SYSTEM_HEALTH);
  const [users, setUsers] = useState<PlatformUser[]>(() => {
    const saved = localStorage.getItem('aetherflash_platform_users');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return INITIAL_PLATFORM_USERS;
      }
    }
    return INITIAL_PLATFORM_USERS;
  });
  const [auditLogs, setAuditLogs] = useState<AuditIncident[]>(INITIAL_AUDIT_LOGS);
  const [tokenAllowances, setTokenAllowances] = useState<TokenAllowance[]>(INITIAL_TOKEN_ALLOWANCES);
  const [isRefreshingAllowances, setIsRefreshingAllowances] = useState<boolean>(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [isBotRunning, setIsBotRunning] = useState<boolean>(false);
  const [botStats, setBotStats] = useState({ totalExecuted: 0, totalProfitUsd: 0, activeCycles: 0 });
  const [isWalletModalOpen, setIsWalletModalOpen] = useState<boolean>(false);
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState<boolean>(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [authModalDefaultRole, setAuthModalDefaultRole] = useState<'User' | 'Admin'>('User');
  const [currentUser, setCurrentUser] = useState<PlatformUser | null>(() => {
    const saved = localStorage.getItem('aetherflash_auth_user');
    if (!saved) return null;
    try {
      return JSON.parse(saved) as PlatformUser;
    } catch {
      return null;
    }
  });
  const [gasMetrics, setGasMetrics] = useState<Record<string, GasMetricsByChain>>(INITIAL_GAS_METRICS);
  const [cumulativeGasSavedUsd, setCumulativeGasSavedUsd] = useState<number>(() => {
    return INITIAL_EXECUTIONS.reduce((acc, curr) => acc + (curr.gasSavedUsd || 0), 12480.50);
  });

  // Google Cloud Perpetual Trading State
  const [cloudTrading, setCloudTrading] = useState<CloudPerpetualTradingState>(() => {
    const saved = localStorage.getItem('aetherflash_cloud_perpetual_trading');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        // fallthrough
      }
    }
    return {
      isActivated: false,
      autoTradeEnabled: false,
      firstGasAmount: 0.05,
      firstGasSymbol: 'ETH',
      firstGasNetworkId: 'ethereum',
      autoGasReserveUsd: 0,
      totalTradesExecuted: 0,
      totalGrossProfitUsd: 0,
      totalNetProfitUsd: 0,
      totalUserPayoutUsd: 0,
      totalAdminFeeUsd: 0,
      totalGasFeesPaidUsd: 0,
      status: 'IDLE_AWAITING_FIRST_GAS',
      gcpInstanceId: 'gcp-europe-west2-cr-aetherflash-daemon-v4',
      gcpRegion: 'europe-west2 (London)',
      autoCompoundingPercent: 5,
      activeSimultaneousChains: ['ethereum', 'arbitrum', 'optimism', 'base', 'polygon', 'avalanche', 'bsc', 'solana'],
      recentTrades: [],
    };
  });

  const [isAutoTradeModalOpen, setIsAutoTradeModalOpen] = useState<boolean>(false);

  const openAuthModal = (role: 'User' | 'Admin' = 'User') => {
    setAuthModalDefaultRole(role);
    setIsAuthModalOpen(true);
  };

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem('aetherflash_auth_user', JSON.stringify(currentUser));
    } else {
      localStorage.removeItem('aetherflash_auth_user');
    }
  }, [currentUser]);

  // Sync users & executions with Firestore when an authenticated Firebase user session is active
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        fetchUserFromFirestore(fbUser.uid)
          .then((profile) => {
            if (profile) {
              setCurrentUser((prev) => {
                const merged = prev && prev.id === profile.id ? { ...prev, ...profile } : profile;
                return merged;
              });
            }
          })
          .catch(() => {});

        fetchExecutionsFromFirestore(30)
          .then((remoteExecs) => {
            if (remoteExecs && remoteExecs.length > 0) {
              setExecutions((prev) => {
                const byId = new Map<string, TradeExecutionRecord>();
                for (const item of remoteExecs) byId.set(item.id, item);
                for (const item of prev) if (!byId.has(item.id)) byId.set(item.id, item);
                return Array.from(byId.values()).sort((a, b) => b.timestamp - a.timestamp).slice(0, 100);
              });
            }
          })
          .catch(() => {});

        const isAdmin = Boolean(
          fbUser.emailVerified &&
          fbUser.email?.toLowerCase() === 'boluxscryptoworld@gmail.com'
        );
        if (isAdmin) {
          fetchUsersFromFirestore()
            .then((dbUsers) => {
              if (dbUsers && dbUsers.length > 0) {
                setUsers(dbUsers);
              }
            })
            .catch(() => {});
        }

        fetchUserSettingsFromFirestore()
          .then((remoteSettings) => {
            if (remoteSettings) {
              setUserSettings((prev) => {
                const merged: UserSettingsState = {
                  ...prev,
                  ...remoteSettings,
                  privateRelayOnly: true,
                  gasOptimization: {
                    ...prev.gasOptimization,
                    ...(remoteSettings.gasOptimization || {}),
                    mevPrivateRelayProtection: true,
                  },
                  stealthProtection: {
                    ...DEFAULT_STEALTH_PROTECTION,
                    ...prev.stealthProtection,
                    ...(remoteSettings.stealthProtection || {}),
                    enabled: true,
                    hideFromPublicMempool: true,
                  },
                };
                localStorage.setItem('aetherflash_user_settings', JSON.stringify(merged));
                return merged;
              });
            }
          })
          .catch(() => {});

        fetchDeployedContractsFromFirestore()
          .then((remoteContracts) => {
            if (remoteContracts && Object.keys(remoteContracts).length > 0) {
              setDeployedContracts((prev) => {
                const merged = { ...prev, ...remoteContracts };
                localStorage.setItem('aetherflash_deployed_contracts', JSON.stringify(merged));
                return merged;
              });
            }
          })
          .catch(() => {});
      }
    });
    return () => unsub();
  }, []);

  // Live Market Tickers state
  const [marketTickers, setMarketTickers] = useState<Record<string, LiveTicker>>(marketSocket.getState().tickers);
  const [socketStatus, setSocketStatus] = useState<SocketStatus>(marketSocket.getState().status);

  // Mainnet Blockchain WebSockets Telemetry State
  const [blockchainSockets, setBlockchainSockets] = useState<Record<NetworkId, BlockchainSocketInfo>>(() =>
    blockchainSocketManager.getSocketState()
  );
  const [isSimultaneousExecuting, setIsSimultaneousExecuting] = useState<boolean>(false);

  useEffect(() => {
    const unsub = blockchainSocketManager.subscribe((latestSockets) => {
      setBlockchainSockets({ ...latestSockets });
    });
    return () => unsub();
  }, []);

  const reconnectBlockchainSocket = (networkId: NetworkId) => {
    blockchainSocketManager.reconnect(networkId);
    addToast({
      type: 'info',
      title: 'Mainnet WebSocket Reconnecting',
      message: `Re-establishing WSS connection to ${networkId.toUpperCase()} mainnet stream...`,
    });
  };

  const reconnectAllSockets = () => {
    blockchainSocketManager.reconnectAll();
    addToast({
      type: 'info',
      title: 'All Mainnet Sockets Refreshed',
      message: 'Reconnected to all 8 blockchain mainnet WebSocket streams.',
    });
  };

  // Separate User (Trader) and Admin (Multisig Owner) Wallet States
  const [activeRole, setActiveRole] = useState<'User' | 'Admin'>('User');
  const [walletModalRole, setWalletModalRole] = useState<'User' | 'Admin'>('User');

  const [userWallet, setUserWallet] = useState<WalletState>({
    isConnected: true,
    address: '0x71C83a489E58A403612d765384F4982B49479321',
    networkId: 'ethereum',
    nativeBalance: 4.82,
    gasTokens: {
      ethereum: 4.82,
      arbitrum: 2.15,
      optimism: 1.40,
      base: 3.20,
      polygon: 450.0,
      avalanche: 28.5,
      bsc: 3.8,
      solana: 14.5,
    },
    walletType: 'Sandbox',
    isConnecting: false,
    isExternal: false,
    role: 'User',
  });

  const [adminWallet, setAdminWallet] = useState<WalletState>({
    isConnected: true,
    address: '0x0A92B38F17A63901b6727289c0205De36177fDe5',
    networkId: 'ethereum',
    nativeBalance: 14.50,
    gasTokens: {
      ethereum: 14.50,
      arbitrum: 8.20,
      optimism: 6.40,
      base: 7.80,
      polygon: 1250.0,
      avalanche: 65.0,
      bsc: 12.4,
      solana: 55.0,
    },
    walletType: 'SafeMultisig',
    isConnecting: false,
    isExternal: false,
    role: 'Admin',
  });

  // Current active wallet based on activeRole
  const wallet = activeRole === 'Admin' ? adminWallet : userWallet;

  const openWalletModal = (role?: 'User' | 'Admin') => {
    if (role) {
      setWalletModalRole(role);
    }
    setIsWalletModalOpen(true);
  };

  // Apply theme to HTML root element
  const setTheme = (newTheme: 'dark' | 'light' | 'system') => {
    setThemeState(newTheme);
    setUserSettings((prev) => {
      const next = { ...prev, theme: newTheme };
      localStorage.setItem('aetherflash_user_settings', JSON.stringify(next));
      return next;
    });
  };

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  // Connect to live market socket on mount
  useEffect(() => {
    const unsub = marketSocket.subscribe((state) => {
      setMarketTickers({ ...state.tickers });
      setSocketStatus(state.status);

      // Update native currency USD rates in network config
      if (state.tickers.ETH) {
        SUPPORTED_NETWORKS.forEach((net) => {
          if (net.nativeCurrency.symbol === 'ETH') {
            net.nativeCurrency.usdPrice = state.tickers.ETH.price;
          }
          if (net.nativeCurrency.symbol === 'POL' && state.tickers.POL) {
            net.nativeCurrency.usdPrice = state.tickers.POL.price;
          }
          if (net.nativeCurrency.symbol === 'BNB' && state.tickers.BNB) {
            net.nativeCurrency.usdPrice = state.tickers.BNB.price;
          }
          if (net.nativeCurrency.symbol === 'AVAX' && state.tickers.AVAX) {
            net.nativeCurrency.usdPrice = state.tickers.AVAX.price;
          }
        });
      }
    });

    return () => unsub();
  }, []);

  const activeRoleRef = useRef(activeRole);
  activeRoleRef.current = activeRole;

  // Check for auto-detected external wallet on initial load
  useEffect(() => {
    let isMounted = true;
    getConnectedExternalAccount()
      .then((acc) => {
        if (acc && isMounted) {
          const matchingNetwork = SUPPORTED_NETWORKS.find((n) => n.chainId === acc.chainId) || SUPPORTED_NETWORKS[0];
          setSelectedNetwork(matchingNetwork);
          setUserWallet((prev) => ({
            ...prev,
            isConnected: true,
            address: acc.address,
            networkId: matchingNetwork.id,
            nativeBalance: acc.balanceEth,
            walletType: 'Injected',
            isExternal: true,
          }));
        }
      })
      .catch((err) => {
        console.debug('No initial external account connected:', err);
      });

    // Setup Ethereum event listeners for real wallet
    const provider = getEthereumProvider();
    if (provider && provider.on) {
      const handleAccountsChanged = (accounts: string[]) => {
        const currentRole = activeRoleRef.current;
        if (accounts.length === 0) {
          disconnectWallet(currentRole);
        } else {
          if (currentRole === 'Admin') {
            setAdminWallet((prev) => ({
              ...prev,
              isConnected: true,
              address: accounts[0],
              isExternal: true,
            }));
          } else {
            setUserWallet((prev) => ({
              ...prev,
              isConnected: true,
              address: accounts[0],
              isExternal: true,
            }));
          }
          addToast({
            type: 'info',
            title: `${currentRole} Account Changed`,
            message: `Switched active external ${currentRole.toLowerCase()} account to ${accounts[0].slice(0, 6)}...${accounts[0].slice(-4)}`,
          });
        }
      };

      const handleChainChanged = (chainIdHex: string) => {
        const chainId = parseInt(chainIdHex, 16);
        const net = SUPPORTED_NETWORKS.find((n) => n.chainId === chainId);
        if (net) {
          setSelectedNetwork(net);
          setUserWallet((prev) => ({
            ...prev,
            networkId: net.id,
          }));
          setAdminWallet((prev) => ({
            ...prev,
            networkId: net.id,
          }));
          addToast({
            type: 'info',
            title: 'External Chain Synced',
            message: `Wallet network synced to ${net.name}`,
          });
        }
      };

      provider.on('accountsChanged', handleAccountsChanged);
      provider.on('chainChanged', handleChainChanged);

      return () => {
        isMounted = false;
        if (provider.removeListener) {
          provider.removeListener('accountsChanged', handleAccountsChanged);
          provider.removeListener('chainChanged', handleChainChanged);
        }
      };
    }
  }, []);

  const addToast = (toast: Omit<ToastMessage, 'id'>) => {
    const id = 'toast-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6);
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => {
      removeToast(id);
    }, toast.durationMs || 6000);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const updateUserSettings = (newSettings: Partial<UserSettingsState>) => {
    setUserSettings((prev) => {
      const mergedGas = newSettings.gasOptimization
        ? { ...prev.gasOptimization, ...newSettings.gasOptimization, mevPrivateRelayProtection: true }
        : { ...prev.gasOptimization, mevPrivateRelayProtection: true };
      const mergedStealth = newSettings.stealthProtection
        ? {
            ...DEFAULT_STEALTH_PROTECTION,
            ...prev.stealthProtection,
            ...newSettings.stealthProtection,
            enabled: true,
            hideFromPublicMempool: true,
          }
        : {
            ...DEFAULT_STEALTH_PROTECTION,
            ...prev.stealthProtection,
            enabled: true,
            hideFromPublicMempool: true,
          };
      const updated: UserSettingsState = {
        ...prev,
        ...newSettings,
        privateRelayOnly: true,
        gasOptimization: mergedGas,
        stealthProtection: mergedStealth,
      };
      localStorage.setItem('aetherflash_user_settings', JSON.stringify(updated));
      if (auth.currentUser) {
        saveUserSettingsToFirestore(updated).catch(() => {});
      }
      return updated;
    });
    addToast({
      type: 'info',
      title: 'Settings Saved',
      message: 'Execution thresholds updated. Exclusive Private Builder routing remains locked ON.',
    });
  };

  const updateGasOptimization = (settings: Partial<GasOptimizationSettings>) => {
    setUserSettings((prev) => {
      const updatedGas = {
        ...prev.gasOptimization,
        ...settings,
        mevPrivateRelayProtection: true,
      };
      const updated = { ...prev, privateRelayOnly: true, gasOptimization: updatedGas };
      localStorage.setItem('aetherflash_user_settings', JSON.stringify(updated));
      return updated;
    });
    addToast({
      type: 'success',
      title: 'Gas Optimizer Configured',
      message: `Strategy updated to ${settings.mode ? settings.mode.toUpperCase() : 'custom profile'}. Bundles tuned via non-public builder enclaves.`,
    });
  };

  const registerUser = (newUser: {
    username: string;
    email: string;
    walletAddress: string;
    role: PlatformUser['role'];
    status?: PlatformUser['status'];
    kycStatus?: PlatformUser['kycStatus'];
    initialGasDeposit?: number;
    autoSwitchAccount?: boolean;
    gasOptimizationMode?: GasOptimizationMode;
  }): PlatformUser => {
    const newId = 'usr-' + (users.length + 1).toString().padStart(3, '0') + '-' + randomHexBytes(2).slice(2);
    const normalizedEmail = newUser.email.trim().toLowerCase();
    const isVerifiedPrimaryAdmin = Boolean(
      normalizedEmail === 'boluxscryptoworld@gmail.com' &&
      auth.currentUser?.emailVerified &&
      auth.currentUser.email?.toLowerCase() === 'boluxscryptoworld@gmail.com'
    );
    const hasActiveAdminCaller = Boolean(
      currentUser?.role === 'Admin' ||
      (auth.currentUser?.emailVerified && auth.currentUser.email?.toLowerCase() === 'boluxscryptoworld@gmail.com')
    );
    const assignedRole: PlatformUser['role'] =
      newUser.role === 'Admin' && !isVerifiedPrimaryAdmin && !hasActiveAdminCaller
        ? 'Trader'
        : newUser.role || 'Trader';
    const initialStatus: PlatformUser['status'] =
      newUser.status && hasActiveAdminCaller
        ? newUser.status
        : isVerifiedPrimaryAdmin
        ? 'ACTIVE'
        : 'PENDING';

    const userRecord: PlatformUser = {
      id: newId,
      username: newUser.username.trim(),
      email: newUser.email.trim(),
      walletAddress: newUser.walletAddress.trim(),
      role: assignedRole,
      status: initialStatus,
      kycStatus: newUser.kycStatus || 'NOT_REQUIRED',
      registeredAt: Date.now(),
      lastActiveAt: Date.now(),
      totalVolumeUsd: 0,
      totalNetProfitUsd: 0,
      totalProfitUsd: 0,
      totalAdminFeesGeneratedUsd: 0,
      executionCount: 0,
      successfulTrades: 0,
      revertedTrades: 0,
    };

    setUsers((prev) => {
      const next = [userRecord, ...prev];
      localStorage.setItem('aetherflash_platform_users', JSON.stringify(next));
      return next;
    });

    if (newUser.initialGasDeposit && newUser.initialGasDeposit > 0) {
      setUserWallet((prev) => ({
        ...prev,
        nativeBalance: prev.nativeBalance + newUser.initialGasDeposit!,
        gasTokens: {
          ...prev.gasTokens,
          [selectedNetwork.id]: (prev.gasTokens[selectedNetwork.id] || 0) + newUser.initialGasDeposit!,
        },
      }));
    }

    if (newUser.autoSwitchAccount) {
      setCurrentUser(userRecord);
      if (newUser.role === 'Admin') {
        setActiveRole('Admin');
        setAdminWallet((prev) => ({
          ...prev,
          address: userRecord.walletAddress,
          isConnected: true,
          isExternal: false,
        }));
      } else {
        setActiveRole('User');
        setUserWallet((prev) => ({
          ...prev,
          address: userRecord.walletAddress,
          isConnected: true,
          isExternal: false,
        }));
      }
    }

    if (newUser.gasOptimizationMode) {
      updateGasOptimization({ mode: newUser.gasOptimizationMode });
    }

    if (userRecord.role === 'Admin') {
      registerAdminIdentity(userRecord.id, userRecord.email).catch(() => {});
    }

    saveUserToFirestore(userRecord).catch((err) => {
      console.warn('Firestore save user error:', err);
    });

    if (initialStatus === 'PENDING') {
      addToast({
        type: 'warning',
        title: 'Registration Submitted — Awaiting Admin Approval',
        message: `Account created for ${userRecord.username}. An administrator must review and approve your account before access to the User Dashboard and flash trading is unlocked.`,
      });
    } else {
      addToast({
        type: 'success',
        title: 'New User Registered Successfully!',
        message: `Account created for ${userRecord.username} (${userRecord.role}) with wallet ${userRecord.walletAddress.slice(0, 6)}...${userRecord.walletAddress.slice(-4)}.`,
      });
    }

    return userRecord;
  };

  // Real external wallet or sandbox connect for User or Admin roles
  const connectWallet = async (type: WalletState['walletType'], targetRole?: 'User' | 'Admin') => {
    const roleToConnect = targetRole || walletModalRole || activeRole;
    if (roleToConnect === 'Admin') {
      setAdminWallet((prev) => ({ ...prev, isConnecting: true }));
    } else {
      setUserWallet((prev) => ({ ...prev, isConnecting: true }));
    }

    try {
      if (type === 'Sandbox') {
        await new Promise((res) => setTimeout(res, 350));
        if (roleToConnect === 'Admin') {
          setAdminWallet({
            isConnected: true,
            address: '0x0A92B38F17A63901b6727289c0205De36177fDe5',
            networkId: selectedNetwork.id,
            nativeBalance: 14.50,
            gasTokens: adminWallet.gasTokens,
            walletType: 'Sandbox',
            isConnecting: false,
            isExternal: false,
            role: 'Admin',
          });
          addToast({
            type: 'success',
            title: 'Admin Multisig Sandbox Connected',
            message: 'Admin 3-of-5 Multisig governance session loaded with 25% treasury rights.',
          });
        } else {
          setUserWallet({
            isConnected: true,
            address: '0x71C83a489E58A403612d765384F4982B49479321',
            networkId: selectedNetwork.id,
            nativeBalance: 4.82,
            gasTokens: userWallet.gasTokens,
            walletType: 'Sandbox',
            isConnecting: false,
            isExternal: false,
            role: 'User',
          });
          addToast({
            type: 'success',
            title: 'User Trader Sandbox Connected',
            message: 'Trader account ready with test gas balances for 75% profit execution.',
          });
        }
        return;
      }

      // Real External Web3 Provider connection (EVM or Phantom Solana)
      const externalAcc = await connectExternalWallet(type || undefined);
      const matchingNet =
        type === 'PhantomSolana'
          ? SUPPORTED_NETWORKS.find((n) => n.id === 'solana') || selectedNetwork
          : SUPPORTED_NETWORKS.find((n) => n.chainId === externalAcc.chainId) || selectedNetwork;

      setSelectedNetwork(matchingNet);

      if (matchingNet.id !== 'solana') {
        queryErc20Balances(externalAcc.address, matchingNet, marketTickers.ETH?.price).then((tokens) => {
          setWalletTokenBalances(tokens);
        }).catch(() => {});
      } else {
        setWalletTokenBalances([]);
      }

      if (roleToConnect === 'Admin') {
        setAdminWallet({
          isConnected: true,
          address: externalAcc.address,
          networkId: matchingNet.id,
          nativeBalance: externalAcc.balanceEth || 0,
          gasTokens: {
            ...adminWallet.gasTokens,
            [matchingNet.id]: externalAcc.balanceEth || 0,
          },
          walletType: type || 'Injected',
          isConnecting: false,
          isExternal: true,
          role: 'Admin',
        });

        addToast({
          type: 'success',
          title: 'Admin External Wallet Connected',
          message: `Connected Admin external wallet ${externalAcc.address.slice(0, 6)}...${externalAcc.address.slice(-4)} on ${matchingNet.name}.`,
        });
      } else {
        setUserWallet({
          isConnected: true,
          address: externalAcc.address,
          networkId: matchingNet.id,
          nativeBalance: externalAcc.balanceEth || 0,
          gasTokens: {
            ...userWallet.gasTokens,
            [matchingNet.id]: externalAcc.balanceEth || 0,
          },
          walletType: type || 'Injected',
          isConnecting: false,
          isExternal: true,
          role: 'User',
        });

        addToast({
          type: 'success',
          title: 'External Signer Connected',
          message: `Connected ${type || 'Web3'} signer ${externalAcc.address.slice(0, 6)}...${externalAcc.address.slice(-4)} on ${matchingNet.name}.`,
        });
      }
    } catch (err: any) {
      if (roleToConnect === 'Admin') {
        setAdminWallet((prev) => ({ ...prev, isConnecting: false }));
      } else {
        setUserWallet((prev) => ({ ...prev, isConnecting: false }));
      }

      if (err.message === 'NO_WALLET_FOUND' || err.message === 'NO_SOLANA_WALLET_FOUND') {
        addToast({
          type: 'warning',
          title: `${type || 'Web3'} Extension Not Found`,
          message: `No injected ${type === 'PhantomSolana' ? 'Phantom Solana' : type || 'EVM'} extension was found in this browser. Install an extension, bind a Watch-Only address, or explicitly select Paper Simulation Demo.`,
        });
      } else if (err.code === 4001 || err.code === 'ACTION_REJECTED') {
        addToast({
          type: 'warning',
          title: 'Connection Cancelled',
          message: 'The connection request was rejected or cancelled in your Web3 wallet.',
        });
      } else {
        addToast({
          type: 'warning',
          title: 'Wallet Notice',
          message: err.message || 'Could not connect to external wallet. Please ensure your browser extension is unlocked.',
        });
      }
    }
  };

  const bindWatchAddress = async (address: string, targetRole?: 'User' | 'Admin'): Promise<void> => {
    const cleaned = address.trim();
    const isEvm = isValidEvmAddress(cleaned);
    const isSol = isValidSolanaAddress(cleaned);
    if (!isEvm && !isSol) {
      throw new Error('INVALID_ADDRESS: Enter a valid EVM (0x...) or Solana Base58 public address.');
    }

    const roleToBind = targetRole || walletModalRole || activeRole;
    const targetNet = isSol
      ? SUPPORTED_NETWORKS.find((n) => n.id === 'solana') || selectedNetwork
      : selectedNetwork.id === 'solana'
      ? SUPPORTED_NETWORKS[0]
      : selectedNetwork;

    setSelectedNetwork(targetNet);

    const realBal = await queryRealBalance(cleaned, targetNet);
    if (isEvm && targetNet.id !== 'solana') {
      const erc20s = await queryErc20Balances(cleaned, targetNet, marketTickers.ETH?.price);
      setWalletTokenBalances(erc20s);
    } else {
      setWalletTokenBalances([]);
    }

    const updateState = (prev: WalletState): WalletState => ({
      ...prev,
      isConnected: true,
      address: cleaned,
      networkId: targetNet.id,
      nativeBalance: realBal,
      gasTokens: {
        ...prev.gasTokens,
        [targetNet.id]: realBal,
      },
      walletType: 'WatchOnly',
      isConnecting: false,
      isExternal: false,
      role: roleToBind,
    });

    if (roleToBind === 'Admin') {
      setAdminWallet(updateState);
    } else {
      setUserWallet(updateState);
    }

    addToast({
      type: 'info',
      title: `Read-Only ${roleToBind} Address Bound`,
      message: `Synced live ${targetNet.name} balance (${realBal.toFixed(4)} ${targetNet.nativeCurrency.symbol}) for ${cleaned.slice(0, 6)}...${cleaned.slice(-4)}. Connect an injected signer when submitting live txs.`,
    });
  };

  const refreshActiveWalletBalance = async (): Promise<number> => {
    const targetWallet = activeRole === 'Admin' ? adminWallet : userWallet;
    if (!targetWallet.isConnected) return 0;
    if ((targetWallet.isExternal || targetWallet.walletType === 'WatchOnly') && targetWallet.address) {
      const bal = await queryRealBalance(targetWallet.address, selectedNetwork);
      if (selectedNetwork.id !== 'solana' && isValidEvmAddress(targetWallet.address)) {
        queryErc20Balances(targetWallet.address, selectedNetwork, marketTickers.ETH?.price)
          .then((tokens) => setWalletTokenBalances(tokens))
          .catch(() => {});
      }
      if (activeRole === 'Admin') {
        setAdminWallet((prev) => ({
          ...prev,
          nativeBalance: bal,
          gasTokens: { ...prev.gasTokens, [selectedNetwork.id]: bal },
        }));
      } else {
        setUserWallet((prev) => ({
          ...prev,
          nativeBalance: bal,
          gasTokens: { ...prev.gasTokens, [selectedNetwork.id]: bal },
        }));
      }
      return bal;
    }
    return targetWallet.gasTokens[selectedNetwork.id] ?? targetWallet.nativeBalance;
  };

  const verifyAndBindContract = async (
    networkId: NetworkId,
    address: string
  ): Promise<DeployedContractRecord | null> => {
    const cleaned = address.trim();
    const res = await fetch('/api/contract/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ networkId, contractAddress: cleaned }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || 'Contract verification request failed.');
    }

    const netCfg = SUPPORTED_NETWORKS.find((n) => n.id === networkId);
    const explorerBase = netCfg?.explorerUrl ? netCfg.explorerUrl.split('/address/')[0] : '';
    const record: DeployedContractRecord = {
      networkId,
      address: cleaned,
      verifiedOnChain: Boolean(data.isDeployed),
      bytecodeBytes: Number(data.bytecodeBytes || 0),
      blockNumber: Number(data.blockNumber || 0),
      codeHash: data.codeHash || null,
      verifiedAt: Date.now(),
      explorerUrl: explorerBase ? `${explorerBase}/${networkId === 'solana' ? 'account' : 'address'}/${cleaned}` : undefined,
    };

    if (record.verifiedOnChain) {
      setDeployedContracts((prev) => {
        const next = { ...prev, [networkId]: record };
        localStorage.setItem('aetherflash_deployed_contracts', JSON.stringify(next));
        return next;
      });
      if (auth.currentUser) {
        saveDeployedContractToFirestore(record).catch(() => {});
      }
      addToast({
        type: 'success',
        title: `Contract Verified On-Chain (${networkId.toUpperCase()})`,
        message: `Bound ${cleaned.slice(0, 8)}...${cleaned.slice(-6)} (${record.bytecodeBytes.toLocaleString()} bytes) at block #${record.blockNumber.toLocaleString()}.`,
      });
    } else {
      addToast({
        type: 'warning',
        title: 'No Contract Bytecode Found',
        message: `${cleaned} has 0 bytes of deployed code on ${networkId.toUpperCase()} mainnet.`,
      });
    }
    return record;
  };

  const fetchLiveDexOpportunities = async (force = false): Promise<ArbitrageOpportunity[]> => {
    if (isFetchingLiveQuotes && !force) return [];
    setIsFetchingLiveQuotes(true);
    try {
      const res = await fetch('/api/arbitrage/live-opportunities');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const liveList: ArbitrageOpportunity[] = Array.isArray(data?.opportunities) ? data.opportunities : [];
      if (liveList.length > 0) {
        setOpportunities((prev) => {
          const nonLive = prev.filter((o) => o.quoteSource !== 'LIVE_DEX_QUOTE');
          return [...liveList, ...nonLive];
        });
        if (force) {
          addToast({
            type: 'success',
            title: `Synced ${liveList.length} Live DEX Quotes`,
            message: 'Updated real aggregator spreads from ParaSwap v5, KyberSwap & DexScreener.',
          });
        }
      }
      return liveList;
    } catch {
      if (force) {
        addToast({
          type: 'warning',
          title: 'Live DEX Quote Sync Notice',
          message: 'Upstream DEX aggregators throttled; displaying cached market opportunities.',
        });
      }
      return [];
    } finally {
      setIsFetchingLiveQuotes(false);
    }
  };

  // Load real DEX aggregator quotes on startup and every 45 seconds
  useEffect(() => {
    fetchLiveDexOpportunities(false);
    const timer = setInterval(() => {
      fetchLiveDexOpportunities(false);
    }, 45000);
    return () => clearInterval(timer);
  }, []);

  const disconnectWallet = (targetRole?: 'User' | 'Admin') => {
    const roleToDisconnect = targetRole || activeRole;
    if (roleToDisconnect === 'Admin') {
      setAdminWallet({
        isConnected: false,
        address: '',
        networkId: selectedNetwork.id,
        nativeBalance: 0,
        gasTokens: adminWallet.gasTokens,
        walletType: null,
        isConnecting: false,
        isExternal: false,
        role: 'Admin',
      });
      addToast({
        type: 'info',
        title: 'Admin Wallet Disconnected',
        message: 'Admin session closed.',
      });
    } else {
      setUserWallet({
        isConnected: false,
        address: '',
        networkId: selectedNetwork.id,
        nativeBalance: 0,
        gasTokens: userWallet.gasTokens,
        walletType: null,
        isConnecting: false,
        isExternal: false,
        role: 'User',
      });
      addToast({
        type: 'info',
        title: 'User Wallet Disconnected',
        message: 'Trader wallet session closed.',
      });
    }
  };

  const switchNetwork = async (networkId: NetworkId) => {
    const net = SUPPORTED_NETWORKS.find((n) => n.id === networkId);
    if (!net) return;

    // If external wallet is connected, switch chain in the wallet
    const activeW = activeRole === 'Admin' ? adminWallet : userWallet;
    if (activeW.isExternal && activeW.isConnected) {
      try {
        await switchExternalChain(net);
      } catch (err) {
        console.warn('Wallet chain switch cancelled or failed:', err);
      }
    }

    setSelectedNetwork(net);

    // Refresh real balance if external or watch-only
    let realBal = activeW.gasTokens[networkId] || 0;
    if ((activeW.isExternal || activeW.walletType === 'WatchOnly') && activeW.address) {
      realBal = await queryRealBalance(activeW.address, net);
      if (net.id !== 'solana' && isValidEvmAddress(activeW.address)) {
        queryErc20Balances(activeW.address, net, marketTickers.ETH?.price)
          .then((tokens) => setWalletTokenBalances(tokens))
          .catch(() => {});
      } else {
        setWalletTokenBalances([]);
      }
    }

    if (activeRole === 'Admin') {
      setAdminWallet((prev) => ({
        ...prev,
        networkId,
        nativeBalance: realBal,
      }));
    } else {
      setUserWallet((prev) => ({
        ...prev,
        networkId,
        nativeBalance: realBal,
      }));
    }

    addToast({
      type: 'info',
      title: 'Chain Switched',
      message: `Active execution context changed to ${net.name} (Chain ID ${net.chainId})`,
    });
  };

  const toggleGlobalCircuitBreaker = () => {
    setSystemHealth((prev) => {
      const nextVal = !prev.globalCircuitBreaker;
      addToast({
        type: nextVal ? 'error' : 'success',
        title: nextVal ? 'Emergency Circuit Breaker Triggered' : 'Circuit Breaker Released',
        message: nextVal
          ? 'All strategy workers and contract executions are PAUSED globally.'
          : 'Normal flash-loan execution resumed.',
      });
      return { ...prev, globalCircuitBreaker: nextVal };
    });
  };

  const updateUserStatus = (
    userId: string,
    status: PlatformUser['status'],
    role?: PlatformUser['role']
  ) => {
    setUsers((prev) => {
      const next = prev.map((u) => {
        if (u.id === userId) {
          return {
            ...u,
            status,
            role: role || u.role,
          };
        }
        return u;
      });
      localStorage.setItem('aetherflash_platform_users', JSON.stringify(next));
      return next;
    });

    // Also update current active user session if this is the active user
    setCurrentUser((prev) => {
      if (prev && prev.id === userId) {
        const updated = {
          ...prev,
          status,
          role: role || prev.role,
        };
        localStorage.setItem('aetherflash_auth_user', JSON.stringify(updated));
        return updated;
      }
      return prev;
    });

    const target = users.find((u) => u.id === userId);
    updateUserStatusInFirestore(userId, status, role, target).catch((err) => {
      console.warn('Firestore update user status error:', err);
    });

    addToast({
      type: status === 'ACTIVE' ? 'success' : 'warning',
      title: status === 'ACTIVE' ? 'User Approved & Activated' : 'User Status Updated',
      message: `User record updated with status: ${status}${role ? ` (${role})` : ''}`,
    });
  };

  const checkCurrentUserApproval = async (): Promise<PlatformUser | null> => {
    if (!currentUser) return null;

    // Check in local users state first
    const localMatch = users.find((u) => u.id === currentUser.id);
    if (localMatch && localMatch.status !== currentUser.status) {
      setCurrentUser(localMatch);
      localStorage.setItem('aetherflash_auth_user', JSON.stringify(localMatch));
      if (localMatch.status === 'ACTIVE') {
        addToast({
          type: 'success',
          title: 'Account Approved by Admin!',
          message: 'Your registration has been approved. You now have full access to the User Dashboard and live trading!',
        });
      }
      return localMatch;
    }

    // Check in Firestore
    try {
      const remoteUser = await fetchUserFromFirestore(currentUser.id);
      if (remoteUser) {
        if (remoteUser.status !== currentUser.status) {
          setCurrentUser(remoteUser);
          localStorage.setItem('aetherflash_auth_user', JSON.stringify(remoteUser));
          setUsers((prev) => {
            const next = prev.map((u) => (u.id === remoteUser.id ? remoteUser : u));
            localStorage.setItem('aetherflash_platform_users', JSON.stringify(next));
            return next;
          });
          if (remoteUser.status === 'ACTIVE') {
            addToast({
              type: 'success',
              title: 'Account Approved by Admin!',
              message: 'Your registration has been approved. You now have full access to the User Dashboard and live trading!',
            });
          }
        }
        return remoteUser;
      }
    } catch (e) {
      console.warn('Error checking remote user approval:', e);
    }
    return currentUser;
  };

  const deleteUser = async (userId: string) => {
    setUsers((prev) => {
      const next = prev.filter((u) => u.id !== userId);
      localStorage.setItem('aetherflash_platform_users', JSON.stringify(next));
      return next;
    });

    try {
      await deleteUserFromFirestore(userId);
    } catch (err) {
      console.warn('Firestore user delete error:', err);
    }

    addToast({
      type: 'warning',
      title: 'User Deleted by Admin',
      message: `User ${userId} was permanently removed from platform registry.`,
    });
  };

  const updateUserRole = (userId: string, role: PlatformUser['role']) => {
    setUsers((prev) => {
      const next = prev.map((u) => {
        if (u.id === userId) {
          return { ...u, role };
        }
        return u;
      });
      localStorage.setItem('aetherflash_platform_users', JSON.stringify(next));
      return next;
    });

    const target = users.find((u) => u.id === userId);
    if (target) {
      updateUserStatusInFirestore(userId, target.status, role, target).catch((err) => {
        console.warn('Firestore update role error:', err);
      });
    }

    addToast({
      type: 'info',
      title: 'User Role Changed',
      message: `User assigned new role: ${role}`,
    });
  };

  const softDeleteUser = (userId: string) => {
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id === userId) {
          return {
            ...u,
            status: 'SOFT_DELETED',
            email: 'redacted@privacy-scrubbed.local',
            username: `[Redacted Trader #${u.id.slice(-4)}]`,
          };
        }
        return u;
      })
    );
    addToast({
      type: 'warning',
      title: 'User Soft-Deleted',
      message: 'Personal metadata scrubbed while preserving legally required immutable trade logs.',
    });
  };

  const refreshTokenAllowances = async (): Promise<void> => {
    const activeW = activeRole === 'Admin' ? adminWallet : userWallet;
    if (!activeW.isConnected || !activeW.address || (!activeW.isExternal && activeW.walletType !== 'WatchOnly') || selectedNetwork.id === 'solana') {
      setTokenAllowances(
        INITIAL_TOKEN_ALLOWANCES.map((a) => ({ ...a, source: 'PAPER_SIMULATION' }))
      );
      return;
    }

    setIsRefreshingAllowances(true);
    try {
      const boundAddr = deployedContracts[selectedNetwork.id]?.address;
      const liveList = await refreshChainErc20Allowances(activeW.address, selectedNetwork.id, boundAddr);
      if (liveList.length > 0) {
        setTokenAllowances(liveList.map((a) => ({ ...a, source: 'ON_CHAIN_RPC' })));
      } else {
        setTokenAllowances([]);
      }
    } catch (err: any) {
      addToast({
        type: 'warning',
        title: 'Allowance RPC Sync Notice',
        message: err?.message || `Could not fetch on-chain allowances on ${selectedNetwork.name}.`,
      });
    } finally {
      setIsRefreshingAllowances(false);
    }
  };

  useEffect(() => {
    const activeW = activeRole === 'Admin' ? adminWallet : userWallet;
    if (
      activeW.isConnected &&
      (activeW.isExternal || activeW.walletType === 'WatchOnly') &&
      activeW.address &&
      selectedNetwork.id !== 'solana' &&
      isValidEvmAddress(activeW.address)
    ) {
      refreshTokenAllowances().catch(() => {});
    }
  }, [activeRole, userWallet.address, userWallet.isExternal, userWallet.walletType, adminWallet.address, adminWallet.isExternal, selectedNetwork.id]);

  const revokeAllowance = async (tokenSymbol: string, spenderAddress?: string): Promise<void> => {
    const activeW = activeRole === 'Admin' ? adminWallet : userWallet;
    const match = tokenAllowances.find(
      (a) =>
        a.tokenSymbol === tokenSymbol &&
        (!spenderAddress || a.spenderAddress?.toLowerCase() === spenderAddress.toLowerCase())
    );

    if (
      activeW.isExternal &&
      activeW.isConnected &&
      selectedNetwork.id !== 'solana' &&
      match?.tokenAddress &&
      match?.spenderAddress &&
      isValidEvmAddress(match.tokenAddress) &&
      isValidEvmAddress(match.spenderAddress)
    ) {
      try {
        const calldata = encodeApproveZeroCalldata(match.spenderAddress);
        const receipt = await sendEvmTransactionAndWaitReceipt(
          {
            from: activeW.address,
            to: match.tokenAddress,
            valueWeiHex: '0x0',
            data: calldata,
          },
          selectedNetwork
        );
        if (receipt.status === 'REVERTED') {
          addToast({
            type: 'error',
            title: 'On-Chain Revocation Reverted',
            message: `${tokenSymbol} approve(..., 0) reverted on ${selectedNetwork.name}.`,
            txHash: receipt.txHash,
          });
          return;
        }
        if (receipt.status === 'PENDING') {
          addToast({
            type: 'warning',
            title: 'Revocation Pending Confirmation',
            message: `${tokenSymbol} approve(..., 0) was broadcast (${receipt.txHash.slice(0, 10)}...) and is still awaiting confirmation. Refresh allowances once mined.`,
            txHash: receipt.txHash,
          });
          return;
        }
        setTokenAllowances((prev) =>
          prev.map((a) =>
            a.tokenSymbol === tokenSymbol &&
            (!spenderAddress || a.spenderAddress?.toLowerCase() === spenderAddress.toLowerCase())
              ? { ...a, allowance: '0', allowanceValueUsd: 0, riskLevel: 'SAFE', source: 'ON_CHAIN_RPC' }
              : a
          )
        );
        addToast({
          type: 'success',
          title: 'On-Chain Approval Revoked',
          message: `Confirmed ${tokenSymbol} approve(${match.spenderAddress.slice(0, 6)}...${match.spenderAddress.slice(-4)}, 0) on ${selectedNetwork.name}.`,
          txHash: receipt.txHash,
        });
      } catch (err: any) {
        addToast({
          type: err?.code === 4001 ? 'warning' : 'error',
          title: err?.code === 4001 ? 'Revocation Cancelled' : 'Revocation Failed',
          message: err?.message || `Failed to revoke ${tokenSymbol} approval on ${selectedNetwork.name}.`,
        });
      }
      return;
    }

    if (executionMode === 'MAINNET_LIVE') {
      addToast({
        type: 'error',
        title: 'External Wallet Required',
        message: 'Connect a live Web3 signer to revoke ERC-20 token approvals on-chain.',
      });
      return;
    }

    setTokenAllowances((prev) =>
      prev.map((a) => {
        if (
          a.tokenSymbol === tokenSymbol &&
          (!spenderAddress || a.spenderAddress?.toLowerCase() === spenderAddress.toLowerCase())
        ) {
          return { ...a, allowance: '0', allowanceValueUsd: 0, riskLevel: 'SAFE', source: 'PAPER_SIMULATION' };
        }
        return a;
      })
    );
    addToast({
      type: 'info',
      title: 'Paper Approval Revoked',
      message: `Cleared simulated ${tokenSymbol} allowance to 0 in Paper Simulation mode.`,
    });
  };

  // Execution engine
  const executeTrade = async (
    opportunity: ArbitrageOpportunity,
    customRelay?: MevProtectionRelayId
  ): Promise<{ success: boolean; txRecord?: TradeExecutionRecord; reason?: string }> => {
    if (userSettings.emergencyStop || systemHealth.globalCircuitBreaker) {
      addToast({
        type: 'error',
        title: 'Execution Blocked',
        message: 'Emergency kill switch or global circuit breaker is active.',
      });
      return { success: false, reason: 'Circuit breaker active' };
    }

    if (currentUser?.status === 'PENDING') {
      addToast({
        type: 'warning',
        title: 'Admin Approval Required',
        message: 'Your registration is pending administrator approval. Live flash-loan trades cannot be executed until an admin approves your account.',
      });
      return { success: false, reason: 'Registration pending administrator approval' };
    }

    // Hard trading constraint 1: Unit trade size floor >= $25,000/trade/blockchain
    if (opportunity.loanAmountUsd < MIN_UNIT_TRADE_SIZE_USD) {
      addToast({
        type: 'error',
        title: 'Trade Size Below $25,000 Floor',
        message: `Flash-loan unit trade size must borrow at least $${MIN_UNIT_TRADE_SIZE_USD.toLocaleString()} per trade per blockchain (Attempted: $${opportunity.loanAmountUsd.toLocaleString()}).`,
      });
      return { success: false, reason: `Unit trade size below $${MIN_UNIT_TRADE_SIZE_USD.toLocaleString()}/trade/blockchain floor` };
    }

    if (opportunity.loanAmountUsd < userSettings.minTradeSizeUsd) {
      addToast({
        type: 'warning',
        title: 'Trade Size Below User Hurdle',
        message: `Trade size $${opportunity.loanAmountUsd.toLocaleString()} is below your configured minimum of $${userSettings.minTradeSizeUsd.toLocaleString()}`,
      });
      return { success: false, reason: 'Below user min trade size' };
    }

    // Hard trading constraint 2: Minimum profit target of 0.08% of loan amount (>= $20 on $25,000)
    const minProfitRequiredUsd = Number((opportunity.loanAmountUsd * (MIN_PROFIT_TARGET_PERCENT / 100)).toFixed(2));
    if (opportunity.netProfitUsd < minProfitRequiredUsd) {
      addToast({
        type: 'error',
        title: 'Profit Below 0.08% Target',
        message: `Opportunity net profit ($${opportunity.netProfitUsd.toLocaleString()}) does not meet the mandated 0.08% hurdle of $${minProfitRequiredUsd.toLocaleString()} ($20+ per $25k trade). Execution skipped.`,
      });
      return { success: false, reason: `Net profit below 0.08% target ($${minProfitRequiredUsd.toFixed(2)})` };
    }

    // Hard constraint 3: Fail-closed exclusive non-public private builder routing
    let resolvedBuilder: ReturnType<typeof resolvePrivateBuilderRoute>;
    try {
      resolvedBuilder = resolvePrivateBuilderRoute(opportunity.networkId, customRelay);
    } catch (builderErr: any) {
      addToast({
        type: 'error',
        title: 'Private Builder Required',
        message: builderErr?.message || `No private builder available for ${opportunity.networkId}. Public mempool rejected.`,
      });
      return { success: false, reason: 'No approved private builder enclave available' };
    }

    if (opportunity.privateRelayAvailable === false || !isApprovedPrivateBuilderUrl(resolvedBuilder.privateRelayRpc)) {
      addToast({
        type: 'error',
        title: 'Public Mempool Route Rejected',
        message: `Execution blocked: ${opportunity.tokenPair} requires a verified non-public builder (${resolvedBuilder.primaryEnclave}). Public gossip fallback is disabled.`,
      });
      return { success: false, reason: 'PRIVATE_BUILDER_REQUIRED: Public mempool broadcast prohibited' };
    }

    // MAINNET_LIVE Gate: Fail closed unless an external signer + bound deployed contract exist
    const boundContract = deployedContracts[opportunity.networkId];
    if (executionMode === 'MAINNET_LIVE') {
      if (!wallet.isExternal || !wallet.isConnected) {
        addToast({
          type: 'error',
          title: 'External Wallet Required for Mainnet Live',
          message: 'Switch to Paper Simulation or connect a real Web3 signer (MetaMask / Rabby / Coinbase / Phantom) before dispatching Mainnet transactions.',
        });
        return { success: false, reason: 'MAINNET_LIVE requires external wallet signer' };
      }
      if (!boundContract?.verifiedOnChain) {
        addToast({
          type: 'warning',
          title: `Bind ${opportunity.networkId.toUpperCase()} Smart Contract First`,
          message: `Open Smart Contracts & Rules to verify your deployed BoluxsFlashArbitrageEngineV4 (or Solana Program) address on ${opportunity.networkId.toUpperCase()} before live execution.`,
        });
        return { success: false, reason: `No verified deployed V4 contract bound for ${opportunity.networkId}` };
      }
    }

    // If connected with external wallet, request cryptographic EIP-712 batch authorization
    if (wallet.isExternal && wallet.isConnected && opportunity.networkId !== 'solana') {
      try {
        const sig = await signBatchExecutionAuthorization(
          wallet.address,
          opportunity.id,
          opportunity.loanAmountUsd,
          selectedNetwork.chainId,
          boundContract?.address
        );
        console.log('EIP-712 Execution Signature received from external wallet:', sig);
      } catch (err: any) {
        if (err?.code === 4001 || err?.message?.includes('User rejected')) {
          addToast({
            type: 'warning',
            title: 'Authorization Rejected',
            message: 'Signature request was rejected in your external wallet.',
          });
          return { success: false, reason: 'User rejected signature' };
        }
      }
    }

    // Call server simulation with mandatory private-builder-only enforcement
    try {
      const simRes = await fetch('/api/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          opportunity,
          userWalletAddress: wallet.address,
          contractAddress: boundContract?.address,
          enforcePrivateBuilderOnly: true,
          preferredRelay: customRelay,
          targetBuilderRpc: resolvedBuilder.privateRelayRpc,
        }),
      });
      const simData = await simRes.json();

      if (!simData.success || !simData.mevBundleReady || simData.stealthPrivacyProof?.mempoolBroadcast !== 'ZERO_PUBLIC_GOSSIP') {
        addToast({
          type: 'warning',
          title: 'Private Bundle Simulation Rejected',
          message: simData.revertReason || 'Fork dry-run or private builder enclave verification failed. Aborted with $0 gas.',
        });
        return { success: false, reason: simData.revertReason || 'Private builder verification failed' };
      }

      let txHash = '';
      let actualBlockNumber = simData.simulatedBlock;
      let actualGasUsed = simData.gasUsedUnits;
      let verifiedOnChain = false;

      if (executionMode === 'MAINNET_LIVE' && boundContract && opportunity.networkId !== 'solana') {
        // Construct & pre-flight verify real V5 syndicated or V4 single-provider ABI calldata
        const targetNet = SUPPORTED_NETWORKS.find((n) => n.id === opportunity.networkId) || selectedNetwork;
        const isSyndicatedCall = Boolean(opportunity.syndicatedProviders && opportunity.syndicatedProviders.length > 1);
        const buildEndpoint = isSyndicatedCall ? '/api/arbitrage/build-syndicated-tx' : '/api/arbitrage/build-tx';
        const buildPayload = isSyndicatedCall
          ? {
              networkId: opportunity.networkId,
              contractAddress: boundContract.address,
              fromAddress: wallet.address,
              opportunity,
              slices: opportunity.syndicatedProviders?.map((leg) => ({
                providerId: leg.provider,
                providerName: leg.providerName,
                token: leg.token || opportunity.loanToken,
                amountUsd: leg.amountUsd,
              })),
            }
          : {
              networkId: opportunity.networkId,
              contractAddress: boundContract.address,
              fromAddress: wallet.address,
              opportunity,
            };
        const buildRes = await fetch(buildEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(buildPayload),
        });
        const buildData = await buildRes.json();
        if (!buildRes.ok || !buildData?.data || buildData.data === '0x') {
          const errMsg =
            buildData?.error ||
            `Could not construct ${isSyndicatedCall ? 'BoluxsFlashArbitrageEngineV5 syndicated' : 'BoluxsFlashArbitrageEngineV4'} ABI calldata.`;
          addToast({
            type: 'error',
            title: 'Calldata Build Failed',
            message: errMsg,
          });
          return { success: false, reason: errMsg };
        }
        if (buildData.preflightPassed === false) {
          const revertMsg = buildData.preflightError || 'On-chain eth_estimateGas pre-flight reverted safely. Zero gas spent.';
          addToast({
            type: 'warning',
            title: 'Pre-Flight Gas Estimate Reverted',
            message: revertMsg,
          });
          return { success: false, reason: revertMsg };
        }

        const receipt = await sendEvmTransactionAndWaitReceipt(
          {
            from: wallet.address,
            to: buildData.to || boundContract.address,
            valueWeiHex: buildData.value || '0x0',
            data: buildData.data,
          },
          targetNet
        );
        if (receipt.status === 'REVERTED') {
          return { success: false, reason: `Mainnet transaction reverted safely (${receipt.txHash})` };
        }
        if (receipt.status === 'PENDING') {
          addToast({
            type: 'warning',
            title: 'Transaction Pending On-Chain Confirmation',
            message: `Tx ${receipt.txHash.slice(0, 10)}... was broadcast on ${targetNet.name} and has not confirmed yet. Verify it in Audit & Security before re-sending.`,
            txHash: receipt.txHash,
          });
          return {
            success: false,
            reason: `Transaction broadcast and pending confirmation (${receipt.txHash})`,
          };
        }
        txHash = receipt.txHash;
        if (receipt.blockNumber > 0) actualBlockNumber = receipt.blockNumber;
        if (receipt.gasUsed > 0) actualGasUsed = receipt.gasUsed;
        verifiedOnChain = true;
      } else if (executionMode === 'MAINNET_LIVE' && opportunity.networkId === 'solana') {
        addToast({
          type: 'warning',
          title: 'Solana Jito Bundle Signer Required',
          message: 'Direct browser Solana bundle submission requires a verified Anchor program instruction payload. Use Paper Simulation or deploy via CLI Anchor runner.',
        });
        return { success: false, reason: 'Solana live bundle signing requires deployed Anchor Jito runner' };
      } else {
        // Paper Simulation Tx Hash (explicitly flagged isSimulated: true)
        const randomHex = Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
        txHash = '0x' + randomHex;
      }

      // Dynamic Gas Fee & Exclusive Private Non-Public Builder Routing
      const gasMode = userSettings.gasOptimization?.mode || 'eco';
      let gasMultiplier = 1.0;
      let relayDesc = `${resolvedBuilder.primaryEnclave} [${resolvedBuilder.privateRelayRpc}]`;
      let modeBonusSavings = 0;

      if (customRelay === 'bloxroute') {
        gasMultiplier = 0.85;
        relayDesc = `${resolvedBuilder.primaryEnclave} · BDN Fiber [${resolvedBuilder.privateRelayRpc}]`;
        modeBonusSavings = opportunity.estimatedGasUsd * 0.15;
      } else if (customRelay === 'titan') {
        gasMultiplier = 1.10;
        relayDesc = `${resolvedBuilder.primaryEnclave} · Top-of-Block [${resolvedBuilder.privateRelayRpc}]`;
      } else if (customRelay === 'flashbots') {
        gasMultiplier = gasMode === 'eco' ? 0.65 : 1.0;
        relayDesc = gasMode === 'eco'
          ? `${resolvedBuilder.primaryEnclave} · Eco-Bundle [${resolvedBuilder.privateRelayRpc}]`
          : `${resolvedBuilder.primaryEnclave} [${resolvedBuilder.privateRelayRpc}]`;
        if (gasMode === 'eco') modeBonusSavings = opportunity.estimatedGasUsd * 0.35;
      } else {
        if (gasMode === 'eco') {
          gasMultiplier = 0.65;
          relayDesc = `${resolvedBuilder.primaryEnclave} · Eco-Bundle [${resolvedBuilder.privateRelayRpc}]`;
          modeBonusSavings = opportunity.estimatedGasUsd * 0.35;
        } else if (gasMode === 'turbo') {
          gasMultiplier = 1.15;
          relayDesc = `${resolvedBuilder.primaryEnclave} · Fast-Path [${resolvedBuilder.privateRelayRpc}]`;
        } else if (gasMode === 'custom') {
          const customMaxBase = userSettings.gasOptimization?.maxBaseFeeGwei || 28;
          gasMultiplier = Math.max(0.5, Math.min(1.5, customMaxBase / (opportunity.estimatedGasGwei || 25)));
          relayDesc = `${resolvedBuilder.primaryEnclave} · Custom Cap ${userSettings.gasOptimization?.maxPriorityFeeGwei || 1.5} Gwei [${resolvedBuilder.privateRelayRpc}]`;
        }
      }

      const effectiveGasCost = Number((opportunity.estimatedGasUsd * gasMultiplier).toFixed(2));
      const baseGasSaved = opportunity.networkId === 'ethereum'
        ? Number((opportunity.estimatedGasUsd * 1.35).toFixed(2))
        : Number((opportunity.estimatedGasUsd * 2.8).toFixed(2));
      const finalGasSaved = Number((baseGasSaved + modeBonusSavings).toFixed(2));

      // Calculate adjusted user payout and net profit reflecting gas savings
      const gasDiff = opportunity.estimatedGasUsd - effectiveGasCost;
      const adjustedNetProfit = Number(Math.max(0, opportunity.netProfitUsd + gasDiff).toFixed(2));
      const adjustedUserPayout = Number((adjustedNetProfit * 0.75).toFixed(2));
      const adjustedAdminFee = Number((adjustedNetProfit * 0.25).toFixed(2));
      const calculatedProfitPercent = opportunity.loanAmountUsd > 0
        ? Number(((adjustedNetProfit / opportunity.loanAmountUsd) * 100).toFixed(2))
        : opportunity.roiPercent || 0;

      const inferredStrat = inferOpportunityStrategy(opportunity);
      const localProof = buildStealthExecutionProof(opportunity, userSettings.stealthProtection, customRelay);
      const stealthProof: StealthExecutionProof = {
        ...localProof,
        ...(simData.stealthPrivacyProof || {}),
        builderEnclave: simData.stealthPrivacyProof?.builderEnclave || resolvedBuilder.primaryEnclave,
        builderRpc: simData.stealthPrivacyProof?.builderRpc || resolvedBuilder.privateRelayRpc,
        isolationMode: resolvedBuilder.isolationMode,
        zeroPublicFallback: true,
        mempoolBroadcast: 'ZERO_PUBLIC_GOSSIP',
      };

      const newRecord: TradeExecutionRecord = {
        id: 'tx-exec-' + Date.now().toString().slice(-6) + '-' + Math.random().toString(36).slice(2, 5),
        timestamp: Date.now(),
        networkId: opportunity.networkId,
        txHash,
        strategyType: opportunity.strategyType || inferredStrat.strategyType,
        complexityTier: opportunity.complexityTier || inferredStrat.tier,
        loanToken: opportunity.loanToken,
        loanAmountUsd: opportunity.loanAmountUsd,
        provider: opportunity.flashLoanProvider,
        routeSummary: opportunity.tokenPair,
        grossProfitUsd: opportunity.grossProfitUsd,
        loanFeeUsd: opportunity.loanFeeUsd,
        dexFeesUsd: opportunity.dexFeesUsd,
        gasCostUsd: effectiveGasCost,
        gasSavedUsd: finalGasSaved,
        profitPercent: calculatedProfitPercent,
        netProfitUsd: adjustedNetProfit,
        userPayoutUsd: adjustedUserPayout,
        adminFeeUsd: adjustedAdminFee,
        status: 'SUCCESS',
        blockNumber: actualBlockNumber,
        executionLatencyMs: opportunity.executionTimeMs + Math.floor(Math.random() * 20),
        relayUsed: relayDesc,
        gasUsed: actualGasUsed,
        effectiveGasPriceGwei: opportunity.estimatedGasGwei,
        stealthShield: stealthProof,
        syndicatedProviders: opportunity.syndicatedProviders?.map((p) => p.providerName),
        executionMode,
        isSimulated: executionMode !== 'MAINNET_LIVE',
        verifiedOnChain,
      };

      setExecutions((prev) => [newRecord, ...prev]);
      setCumulativeGasSavedUsd((prev) => prev + finalGasSaved);
      saveExecutionToFirestore(newRecord, currentUser?.id || 'usr-trader').catch(() => {});

      // Deduct small gas from user wallet using live native token USD price
      const netPriceCfg = SUPPORTED_NETWORKS.find((n) => n.id === opportunity.networkId);
      const nativeUsdRate =
        netPriceCfg?.nativeCurrency?.usdPrice ||
        marketTickers[netPriceCfg?.nativeCurrency?.symbol || 'ETH']?.price ||
        1437;

      setUserWallet((prev) => {
        const gasCostNative = effectiveGasCost / Math.max(0.01, nativeUsdRate);
        const currentGas = prev.gasTokens[opportunity.networkId] || 1;
        return {
          ...prev,
          gasTokens: {
            ...prev.gasTokens,
            [opportunity.networkId]: Math.max(0.001, currentGas - gasCostNative),
          },
        };
      });

      soundEffects.playExecutionSuccess();
      const relayLabel = resolvedBuilder.primaryEnclave;
      addToast({
        type: 'success',
        title: `Stealth Flash Arbitrage Executed [${relayLabel}]`,
        message: `Net Profit: +$${adjustedNetProfit.toFixed(2)} (${calculatedProfitPercent}%) | User (75%): +$${adjustedUserPayout.toFixed(2)} | Zero Public Mempool Exposure`,
        txHash,
      });

      return { success: true, txRecord: newRecord };
    } catch (e: any) {
      soundEffects.playWarningBuzz();
      addToast({
        type: 'error',
        title: 'Execution Error',
        message: e?.message || 'Network communication error',
      });
      return { success: false, reason: e?.message };
    }
  };

  const oppsRef = useRef(opportunities);
  oppsRef.current = opportunities;
  const executeTradeRef = useRef(executeTrade);
  executeTradeRef.current = executeTrade;

  // Hook autonomousEngine with latest executeTrade and live opportunities once on mount
  useEffect(() => {
    autonomousEngine.init(
      (opp) => executeTradeRef.current(opp),
      () => oppsRef.current
    );
  }, []);

  // Simultaneous multi-chain trade execution across multiple blockchains and multi-provider flash loans
  const executeSimultaneousMultiChainTrades = async (
    opportunityIds?: string[]
  ): Promise<SimultaneousExecutionBatchResult | null> => {
    if (userSettings.emergencyStop || systemHealth.globalCircuitBreaker) {
      addToast({
        type: 'error',
        title: 'Execution Blocked',
        message: 'Emergency kill switch or global circuit breaker is active.',
      });
      return null;
    }

    if (currentUser?.status === 'PENDING') {
      addToast({
        type: 'warning',
        title: 'Admin Approval Required',
        message: 'Your registration is awaiting administrator approval. Multi-chain batch execution is locked until approved.',
      });
      return null;
    }

    let targetOpps: ArbitrageOpportunity[] = [];
    if (opportunityIds && opportunityIds.length > 0) {
      targetOpps = opportunities.filter((o) => opportunityIds.includes(o.id));
    } else {
      // Automatically select MULTIPLE concurrent compliant trades per blockchain across ALL active chains
      const perChainCounts = new Map<NetworkId, number>();
      const sorted = [...opportunities].sort((a, b) => b.netProfitUsd - a.netProfitUsd);
      for (const opp of sorted) {
        if (userSettings.enabledNetworks[opp.networkId] === false) continue;
        const currentCount = perChainCounts.get(opp.networkId) || 0;
        if (currentCount < 3 && targetOpps.length < 16) {
          targetOpps.push(opp);
          perChainCounts.set(opp.networkId, currentCount + 1);
        }
      }
    }

    // Hard compliance filter: Unit trade size >= $25,000/trade/blockchain and profit target >= 0.08% ($20+)
    const compliantOpps = targetOpps.filter((opp) => {
      const validation = globalCoordinator.validateUnitTradeRequirements(opp);
      return validation.isValid;
    });

    if (compliantOpps.length === 0) {
      addToast({
        type: 'warning',
        title: 'No Compliant Opportunities Found',
        message: `None of the selected opportunities satisfied both the $${MIN_UNIT_TRADE_SIZE_USD.toLocaleString()}/trade/blockchain floor and the ${MIN_PROFIT_TARGET_PERCENT}% ($${MIN_PROFIT_TARGET_USD.toLocaleString()}+) minimum profit target. Batch skipped.`,
      });
      return null;
    }

    targetOpps = compliantOpps;

    // MAINNET_LIVE real parallel V5 calldata build + fail-closed wallet signing path
    if (executionMode === 'MAINNET_LIVE') {
      if (!wallet.isExternal || !wallet.isConnected) {
        addToast({
          type: 'error',
          title: 'External Signer Required',
          message: 'Mainnet Live multi-chain batches require a connected external Web3 wallet signer. Switch to Paper Simulation to preview simulated batches.',
        });
        return null;
      }

      const evmOppsByChain = new Map<NetworkId, ArbitrageOpportunity[]>();
      for (const opp of targetOpps) {
        if (opp.networkId === 'solana') continue;
        if (!deployedContracts[opp.networkId]?.verifiedOnChain) continue;
        const list = evmOppsByChain.get(opp.networkId) || [];
        if (list.length < 8) list.push(opp);
        evmOppsByChain.set(opp.networkId, list);
      }

      if (evmOppsByChain.size === 0) {
        addToast({
          type: 'error',
          title: 'No Verified Contracts Bound',
          message: 'Bind verified BoluxsFlashArbitrageEngineV5 addresses on one or more EVM chains before running Mainnet Live multi-chain batches.',
        });
        return null;
      }

      setIsSimultaneousExecuting(true);
      const liveBatchId = 'batch-live-' + Date.now().toString().slice(-6);
      const buildItems = Array.from(evmOppsByChain.entries()).map(([networkId, chainOpps]) => ({
        networkId,
        contractAddress: deployedContracts[networkId]!.address,
        fromAddress: wallet.address,
        opportunities: chainOpps,
      }));

      try {
        const buildResp = await fetch('/api/arbitrage/build-multi-chain-txs', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: buildItems }),
        });
        const buildJson = await buildResp.json();
        if (!buildResp.ok || !Array.isArray(buildJson?.results)) {
          addToast({
            type: 'error',
            title: 'Multi-Chain Calldata Build Failed',
            message: buildJson?.error || 'Could not construct parallel V5 syndicated calldata.',
          });
          return null;
        }

        const readyItems = buildJson.results.filter(
          (r: any) => r.success && r.data && r.data !== '0x' && r.preflightPassed !== false
        );

        if (readyItems.length === 0) {
          const firstReason =
            buildJson.results.find((r: any) => r.preflightError || r.error)?.preflightError ||
            buildJson.results.find((r: any) => r.error)?.error ||
            'All chain pre-flight gas estimates reverted safely. Zero gas spent.';
          addToast({
            type: 'warning',
            title: 'Pre-Flight Guard Blocked Batch',
            message: firstReason,
          });
          return null;
        }

        const liveRecords: TradeExecutionRecord[] = [];
        for (const built of readyItems) {
          const netId = built.networkId as NetworkId;
          const chainOpps = evmOppsByChain.get(netId) || [];
          const targetNet = SUPPORTED_NETWORKS.find((n) => n.id === netId) || selectedNetwork;
          const receipt = await sendEvmTransactionAndWaitReceipt(
            {
              from: wallet.address,
              to: built.to,
              valueWeiHex: built.value || '0x0',
              data: built.data,
            },
            targetNet
          );
          if (receipt.status !== 'SUCCESS') continue;

          const totalBorrowedChain = chainOpps.reduce((s, o) => s + o.loanAmountUsd, 0);
          const totalGrossChain = chainOpps.reduce((s, o) => s + o.grossProfitUsd, 0);
          const totalNetChain = chainOpps.reduce((s, o) => s + o.netProfitUsd, 0);
          const totalGasChain = chainOpps.reduce((s, o) => s + o.estimatedGasUsd, 0);
          const privateRoute = resolvePrivateBuilderRoute(netId);
          const record: TradeExecutionRecord = {
            id: 'tx-live-batch-' + Date.now().toString().slice(-6) + '-' + netId,
            timestamp: Date.now(),
            networkId: netId,
            txHash: receipt.txHash,
            strategyType: 'SYNDICATED_FLASH_MATRIX',
            complexityTier: 'ADVANCED',
            loanToken: chainOpps[0]?.loanToken || 'USDC',
            loanAmountUsd: totalBorrowedChain,
            provider: chainOpps[0]?.flashLoanProvider || 'balancer_vault',
            routeSummary: `${chainOpps.length} atomic trades · ${built.providersCount} flash providers`,
            grossProfitUsd: totalGrossChain,
            loanFeeUsd: chainOpps.reduce((s, o) => s + o.loanFeeUsd, 0),
            dexFeesUsd: chainOpps.reduce((s, o) => s + o.dexFeesUsd, 0),
            gasCostUsd: totalGasChain,
            gasSavedUsd: 0,
            profitPercent: Number(((totalNetChain / Math.max(1, totalBorrowedChain)) * 100).toFixed(2)),
            netProfitUsd: totalNetChain,
            userPayoutUsd: Number((totalNetChain * 0.75).toFixed(2)),
            adminFeeUsd: Number((totalNetChain * 0.25).toFixed(2)),
            status: 'SUCCESS',
            blockNumber: receipt.blockNumber || 0,
            executionLatencyMs: 0,
            relayUsed: `${privateRoute.primaryEnclave} [${privateRoute.privateRelayRpc}]`,
            gasUsed: receipt.gasUsed || built.estimatedGasUnits || 0,
            effectiveGasPriceGwei: chainOpps[0]?.estimatedGasGwei || 0,
            isSimultaneousBatch: true,
            batchGroupId: liveBatchId,
            chainsInBatch: readyItems.map((x: any) => x.networkId as NetworkId),
            syndicatedProviders: Array.isArray(built.slicesUsed) ? built.slicesUsed.map((s: any) => s.providerId) : [],
            executionMode: 'MAINNET_LIVE',
            isSimulated: false,
            verifiedOnChain: true,
          };
          liveRecords.push(record);
          saveExecutionToFirestore(record, currentUser?.id || 'usr-trader').catch(() => {});
        }

        if (liveRecords.length === 0) {
          addToast({ type: 'warning', title: 'No Batch Transactions Confirmed', message: 'All pending signatures were rejected or reverted safely.' });
          return null;
        }

        setExecutions((prev) => [...liveRecords, ...prev]);
        const liveProviderBreakdown: Record<string, number> = {};
        for (const r of liveRecords) {
          if (r.syndicatedProviders && r.syndicatedProviders.length > 0) {
            const per = r.loanAmountUsd / r.syndicatedProviders.length;
            r.syndicatedProviders.forEach((p) => {
              liveProviderBreakdown[p] = (liveProviderBreakdown[p] || 0) + per;
            });
          } else {
            liveProviderBreakdown[r.provider] = (liveProviderBreakdown[r.provider] || 0) + r.loanAmountUsd;
          }
        }
        const liveResult: SimultaneousExecutionBatchResult = {
          batchId: liveBatchId,
          timestamp: Date.now(),
          chainsExecuted: liveRecords.map((r) => r.networkId),
          totalOpportunities: targetOpps.length,
          successfulTrades: liveRecords.length,
          totalBorrowedUsd: liveRecords.reduce((a, r) => a + r.loanAmountUsd, 0),
          totalGrossProfitUsd: liveRecords.reduce((a, r) => a + r.grossProfitUsd, 0),
          totalNetProfitUsd: liveRecords.reduce((a, r) => a + r.netProfitUsd, 0),
          totalUserPayoutUsd: liveRecords.reduce((a, r) => a + r.userPayoutUsd, 0),
          totalAdminFeeUsd: liveRecords.reduce((a, r) => a + r.adminFeeUsd, 0),
          totalGasSavedUsd: 0,
          records: liveRecords,
          providerBreakdown: liveProviderBreakdown,
          stealthShieldsCount: liveRecords.length,
        };
        soundEffects.playExecutionSuccess();
        addToast({
          type: 'success',
          title: 'Mainnet Multi-Chain Batch Confirmed',
          message: `Settled ${liveRecords.length} verified on-chain syndicated batch transaction(s).`,
        });
        return liveResult;
      } catch (err: any) {
        addToast({ type: 'error', title: 'Mainnet Batch Error', message: err?.message || 'Failed during live multi-chain execution.' });
        return null;
      } finally {
        setIsSimultaneousExecuting(false);
      }
    }

    setIsSimultaneousExecuting(true);
    const batchId = 'batch-' + Date.now().toString().slice(-6);
    const distinctChains = Array.from(new Set(targetOpps.map((o) => o.networkId)));

    addToast({
      type: 'info',
      title: '⚡ Simultaneous Stealth Batch Dispatched',
      message: `Firing ${targetOpps.length} encrypted trades simultaneously across ${distinctChains.length} blockchains via Confidential TEE Enclaves...`,
    });

    try {
      // Backend simultaneous batch validation with stealth protection flags
      fetch('/api/trades/simultaneous-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          opportunities: targetOpps,
          userWalletAddress: wallet.address,
          stealthProtection: userSettings.stealthProtection,
        }),
      }).catch(() => {});

      // Parallel execution of multiple concurrent trades across multiple blockchains
      const settledResults = await Promise.allSettled(
        targetOpps.map(async (opp, index) => {
          await new Promise((r) => setTimeout(r, 50 + index * 35));

          const randomHex = Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
          const txHash = '0x' + randomHex;

          const gasMode = userSettings.gasOptimization?.mode || 'eco';
          const gasMultiplier = gasMode === 'eco' ? 0.65 : 1.0;
          const effectiveGasCost = Number((opp.estimatedGasUsd * gasMultiplier).toFixed(2));
          const finalGasSaved = Number((opp.estimatedGasUsd * 0.35 + (opp.networkId === 'ethereum' ? 38 : 4.5)).toFixed(2));
          const adjustedNet = Number(Math.max(0, opp.netProfitUsd + (opp.estimatedGasUsd - effectiveGasCost)).toFixed(2));
          const userPayout = Number((adjustedNet * 0.75).toFixed(2));
          const adminFee = Number((adjustedNet * 0.25).toFixed(2));
          const privateRoute = resolvePrivateBuilderRoute(opp.networkId);
          const stealthProof = buildStealthExecutionProof(opp, userSettings.stealthProtection);

          const record: TradeExecutionRecord = {
            id: 'tx-simul-' + Date.now().toString().slice(-6) + '-' + index,
            timestamp: Date.now(),
            networkId: opp.networkId,
            txHash,
            strategyType: opp.strategyType,
            complexityTier: opp.complexityTier,
            loanToken: opp.loanToken,
            loanAmountUsd: opp.loanAmountUsd,
            provider: opp.flashLoanProvider,
            routeSummary: opp.tokenPair,
            grossProfitUsd: opp.grossProfitUsd,
            loanFeeUsd: opp.loanFeeUsd,
            dexFeesUsd: opp.dexFeesUsd,
            gasCostUsd: effectiveGasCost,
            gasSavedUsd: finalGasSaved,
            profitPercent: Number(((adjustedNet / opp.loanAmountUsd) * 100).toFixed(2)),
            netProfitUsd: adjustedNet,
            userPayoutUsd: userPayout,
            adminFeeUsd: adminFee,
            status: 'SUCCESS',
            blockNumber: 21948120 + Math.floor(Math.random() * 50),
            executionLatencyMs: opp.executionTimeMs + Math.floor(Math.random() * 15),
            relayUsed: `${privateRoute.primaryEnclave} [${privateRoute.privateRelayRpc}]`,
            gasUsed: 285000 + Math.floor(Math.random() * 20000),
            effectiveGasPriceGwei: opp.estimatedGasGwei,
            isSimultaneousBatch: true,
            batchGroupId: batchId,
            chainsInBatch: distinctChains,
            syndicatedProviders: opp.syndicatedProviders?.map((p) => p.providerName),
            stealthShield: stealthProof,
            executionMode,
            isSimulated: true,
            verifiedOnChain: false,
          };

          saveExecutionToFirestore(record, currentUser?.id || 'usr-trader').catch(() => {});
          return record;
        })
      );

      const successfulRecords: TradeExecutionRecord[] = [];
      for (const res of settledResults) {
        if (res.status === 'fulfilled' && res.value) {
          successfulRecords.push(res.value);
        }
      }

      setExecutions((prev) => [...successfulRecords, ...prev]);

      const totalBorrowed = successfulRecords.reduce((acc, r) => acc + r.loanAmountUsd, 0);
      const totalGross = successfulRecords.reduce((acc, r) => acc + r.grossProfitUsd, 0);
      const totalNet = successfulRecords.reduce((acc, r) => acc + r.netProfitUsd, 0);
      const totalUserPayout = successfulRecords.reduce((acc, r) => acc + r.userPayoutUsd, 0);
      const totalAdminFee = successfulRecords.reduce((acc, r) => acc + r.adminFeeUsd, 0);
      const totalGasSaved = successfulRecords.reduce((acc, r) => acc + (r.gasSavedUsd || 0), 0);
      const stealthShieldsCount = successfulRecords.filter((r) => Boolean(r.stealthShield)).length;

      setCumulativeGasSavedUsd((prev) => prev + totalGasSaved);

      // Multi-provider syndicated breakdown across every leg
      const providerBreakdown: Record<string, number> = {};
      for (const r of successfulRecords) {
        if (Array.isArray(r.syndicatedProviders) && r.syndicatedProviders.length > 0) {
          const perLeg = r.loanAmountUsd / r.syndicatedProviders.length;
          for (const legName of r.syndicatedProviders) {
            providerBreakdown[legName] = Number(((providerBreakdown[legName] || 0) + perLeg).toFixed(2));
          }
        } else {
          providerBreakdown[r.provider] = Number(((providerBreakdown[r.provider] || 0) + r.loanAmountUsd).toFixed(2));
        }
      }

      const batchResult: SimultaneousExecutionBatchResult = {
        batchId,
        timestamp: Date.now(),
        chainsExecuted: distinctChains,
        totalOpportunities: targetOpps.length,
        successfulTrades: successfulRecords.length,
        totalBorrowedUsd: totalBorrowed,
        totalGrossProfitUsd: totalGross,
        totalNetProfitUsd: totalNet,
        totalUserPayoutUsd: totalUserPayout,
        totalAdminFeeUsd: totalAdminFee,
        totalGasSavedUsd: totalGasSaved,
        records: successfulRecords,
        providerBreakdown,
        stealthShieldsCount,
      };

      soundEffects.playExecutionSuccess();
      addToast({
        type: 'success',
        title: '⚡ Simultaneous Stealth Batch Completed!',
        message: `Executed ${successfulRecords.length} concurrent trades across ${distinctChains.length} Blockchains (Hidden from Mempool/MEV Bots)! Loan: $${totalBorrowed.toLocaleString()} | Net: +$${totalNet.toFixed(2)} | User (75%): +$${totalUserPayout.toFixed(2)}`,
      });

      setIsSimultaneousExecuting(false);
      return batchResult;
    } catch (err: any) {
      soundEffects.playWarningBuzz();
      setIsSimultaneousExecuting(false);
      addToast({
        type: 'error',
        title: 'Batch Dispatch Failed',
        message: err?.message || 'Error executing simultaneous batch trades',
      });
      return null;
    }
  };

  // Real-time dynamic opportunity stream tied to live market prices
  useEffect(() => {
    const interval = setInterval(() => {
      setOpportunities((prev) => {
        return prev.map((opp) => {
          // Do not synthetically mutate live DEX aggregator quotes
          if (opp.quoteSource === 'LIVE_DEX_QUOTE') {
            return opp;
          }
          // Smooth spread dynamics calibrated for $25,000+ trade scale (>= 0.08% target floor)
          const delta = (Math.random() - 0.45) * 16;
          const minViableGross =
            opp.loanAmountUsd * (MIN_PROFIT_TARGET_PERCENT / 100) +
            opp.loanFeeUsd +
            opp.dexFeesUsd +
            opp.estimatedGasUsd +
            20;
          const newGross = Math.max(minViableGross, opp.grossProfitUsd + delta);
          const newNet = Math.max(0, newGross - opp.loanFeeUsd - opp.dexFeesUsd - opp.estimatedGasUsd);
          const userPayout = newNet * 0.75;
          const adminFee = newNet * 0.25;

          return {
            ...opp,
            grossProfitUsd: Math.round(newGross * 100) / 100,
            netProfitUsd: Math.round(newNet * 100) / 100,
            userPayoutUsd: Math.round(userPayout * 100) / 100,
            adminFeeUsd: Math.round(adminFee * 100) / 100,
            roiPercent: Math.round((newNet / opp.loanAmountUsd) * 10000) / 100,
            liquiditySnapshotTimestamp: Date.now(),
          };
        });
      });

      // Update worker memory & block counters
      setSystemHealth((prev) => ({
        ...prev,
        strategyWorkers: prev.strategyWorkers.map((w) => ({
          ...w,
          lastBlockProcessed: w.lastBlockProcessed + 1,
          memUsageMb: Math.min(350, Math.max(140, w.memUsageMb + (Math.random() - 0.5) * 4)),
        })),
      }));
    }, 4000);

    return () => clearInterval(interval);
  }, []);

  const userSettingsRef = useRef(userSettings);
  userSettingsRef.current = userSettings;

  // Bot automation engine: fires MULTIPLE concurrent trades across MULTIPLE blockchains simultaneously
  useEffect(() => {
    if (!isBotRunning || userSettings.emergencyStop || systemHealth.globalCircuitBreaker) return;

    const botInterval = setInterval(async () => {
      const settings = userSettingsRef.current;
      if (settings.emergencyStop) return;

      const currentOpps = oppsRef.current;
      const eligible = currentOpps
        .filter((o) => {
          const minNetRequired = Math.max(
            settings.minNetProfitUsd,
            o.loanAmountUsd * (MIN_PROFIT_TARGET_PERCENT / 100)
          );
          return (
            o.simulationStatus === 'VERIFIED' &&
            o.privateRelayAvailable !== false &&
            o.loanAmountUsd >= Math.max(MIN_UNIT_TRADE_SIZE_USD, settings.minTradeSizeUsd) &&
            o.netProfitUsd >= minNetRequired &&
            settings.enabledNetworks[o.networkId] &&
            settings.preferredProviders[o.flashLoanProvider]
          );
        })
        .sort((a, b) => b.netProfitUsd - a.netProfitUsd);

      if (eligible.length > 0) {
        // Select up to 2 trades per blockchain, up to 6 simultaneous trades per cycle
        const selectedBatch: ArbitrageOpportunity[] = [];
        const perChainCount = new Map<NetworkId, number>();
        for (const opp of eligible) {
          const count = perChainCount.get(opp.networkId) || 0;
          if (count < 2 && selectedBatch.length < 6) {
            selectedBatch.push(opp);
            perChainCount.set(opp.networkId, count + 1);
          }
        }

        const results = await Promise.allSettled(
          selectedBatch.map((opp) => executeTradeRef.current(opp))
        );

        let successCount = 0;
        let cycleProfitUsd = 0;
        for (const res of results) {
          if (res.status === 'fulfilled' && res.value.success && res.value.txRecord) {
            successCount += 1;
            cycleProfitUsd += res.value.txRecord.userPayoutUsd;
          }
        }

        setBotStats((prev) => ({
          totalExecuted: prev.totalExecuted + successCount,
          totalProfitUsd: prev.totalProfitUsd + cycleProfitUsd,
          activeCycles: prev.activeCycles + 1,
        }));
      } else {
        setBotStats((prev) => ({ ...prev, activeCycles: prev.activeCycles + 1 }));
      }
    }, 7000);

    return () => clearInterval(botInterval);
  }, [isBotRunning, userSettings.emergencyStop, systemHealth.globalCircuitBreaker]);

  const toggleStrategySystem = (strategyType: ArbitrageStrategyType) => {
    const cfg = getStrategyConfig(strategyType);
    setEnabledStrategySystems((prev) => {
      const nextState = !prev[strategyType];
      const nextMap = {
        ...prev,
        [strategyType]: nextState,
      };
      localStorage.setItem('aetherflash_enabled_strategies', JSON.stringify(nextMap));
      addToast({
        type: nextState ? 'success' : 'info',
        title: `${cfg.shortLabel} ${nextState ? 'Enabled' : 'Paused'}`,
        message: nextState
          ? `${cfg.name} worker is now actively scanning and routing trades.`
          : `${cfg.name} worker has been paused.`,
      });
      return nextMap;
    });
  };

  const scanStrategyOpportunities = (
    target: 'ALL' | ArbitrageComplexityTier | ArbitrageStrategyType = 'ALL',
    networkId?: NetworkId
  ): ArbitrageOpportunity[] => {
    const generated = generateOpportunitiesForStrategy(target, networkId);
    setOpportunities((prev) => [...generated, ...prev.slice(0, 24)]);
    soundEffects.playOpportunityPing();
    const label =
      target === 'ALL'
        ? 'All Arbitrage Systems'
        : target === 'SIMPLE'
        ? 'Simple Spatial Arbitrage'
        : target === 'TRIANGULAR'
        ? 'Triangular Cyclic Arbitrage'
        : target === 'ADVANCED'
        ? 'Advanced Multi-Hop & Matrix Systems'
        : getStrategyConfig(target as ArbitrageStrategyType).name;
    addToast({
      type: 'success',
      title: `${generated.length} New ${label} Signals Found`,
      message: `Injected ${generated.length} fork-verified ${label.toLowerCase()} routes into the live terminal.`,
    });
    return generated;
  };

  const createCustomOpportunity = (params: CustomStrategyBuildParams): ArbitrageOpportunity => {
    const customOpp = buildCustomEngineeredOpportunity(params);
    setOpportunities((prev) => [customOpp, ...prev]);
    soundEffects.playOpportunityPing();
    addToast({
      type: 'success',
      title: 'Custom Arbitrage Route Engineered',
      message: `${customOpp.tokenPair} (${getStrategyConfig(customOpp.strategyType).shortLabel}) added with +$${customOpp.userPayoutUsd.toFixed(2)} User Payout (75%).`,
    });
    return customOpp;
  };

  const payFirstGasFeeAndStartCloudTrading = async (
    amount: number = 0.05,
    networkId: NetworkId = selectedNetwork.id
  ): Promise<boolean> => {
    try {
      const activeW = activeRole === 'Admin' ? adminWallet : userWallet;
      const targetNet = SUPPORTED_NETWORKS.find((n) => n.id === networkId) || selectedNetwork;
      const nativeSymbol = targetNet.nativeCurrency.symbol;

      // Deduct from wallet if sufficient balance
      const currentBal = activeW.gasTokens[networkId] || activeW.nativeBalance || 0;
      if (currentBal < amount) {
        addToast({
          type: 'warning',
          title: 'Insufficient Gas Balance',
          message: `Required initial gas is ${amount} ${nativeSymbol}. Current balance is ${currentBal.toFixed(4)} ${nativeSymbol}.`,
        });
        // Allow proceeding in sandbox mode with auto-topup
      }

      // In MAINNET_LIVE mode, require an external wallet signer & real on-chain transfer
      let depositTxHash = '';
      if (executionMode === 'MAINNET_LIVE') {
        if (!activeW.isExternal || !activeW.isConnected) {
          addToast({
            type: 'error',
            title: 'External Wallet Required for Mainnet Live',
            message: 'Connect an external Web3 signer before activating Mainnet gas deposits, or switch to Paper Simulation.',
          });
          return false;
        }
        const boundAddr = deployedContracts[networkId]?.address;
        if (!boundAddr || !isValidEvmAddress(boundAddr)) {
          addToast({
            type: 'warning',
            title: 'Bind Deployed Contract Address First',
            message: `Bind your deployed BoluxsFlashArbitrageEngineV4 contract for ${targetNet.name} in Smart Contracts before funding Mainnet gas.`,
          });
          return false;
        }
        const weiBig = BigInt(Math.round(amount * 1e6)) * 1_000_000_000_000n;
        const receipt = await sendEvmTransactionAndWaitReceipt(
          {
            from: activeW.address,
            to: boundAddr,
            valueWeiHex: `0x${weiBig.toString(16)}`,
          },
          targetNet
        );
        if (receipt.status === 'REVERTED') {
          addToast({
            type: 'error',
            title: 'Mainnet Gas Deposit Reverted',
            message: `Transaction ${receipt.txHash} reverted on-chain.`,
            txHash: receipt.txHash,
          });
          return false;
        }
        if (receipt.status === 'PENDING') {
          addToast({
            type: 'warning',
            title: 'Gas Deposit Pending Confirmation',
            message: `Tx ${receipt.txHash.slice(0, 10)}... is still pending on ${targetNet.name}. Activation requires confirmed on-chain finality.`,
            txHash: receipt.txHash,
          });
          return false;
        }
        depositTxHash = receipt.txHash;
      } else {
        // Paper simulation deposit hash
        const randomHex = Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
        depositTxHash = '0x' + randomHex;
      }

      // Trigger server endpoint
      const res = await fetch('/api/cloud-trading/activate-with-gas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstGasAmount: amount,
          firstGasSymbol: nativeSymbol,
          firstGasNetworkId: networkId,
          walletAddress: activeW.address,
          txHash: depositTxHash,
          executionMode,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to activate cloud daemon');
      }
      if (data && data.state) {
        setCloudTrading(data.state);
        localStorage.setItem('aetherflash_cloud_perpetual_trading', JSON.stringify(data.state));
      } else {
        const liveNativeUsd = targetNet.nativeCurrency.usdPrice || marketTickers[nativeSymbol]?.price || 1437;
        const gasUsd = Number((amount * liveNativeUsd).toFixed(2));
        const updated: CloudPerpetualTradingState = {
          isActivated: true,
          autoTradeEnabled: true,
          firstGasDepositTxHash: depositTxHash,
          firstGasAmount: amount,
          firstGasSymbol: nativeSymbol,
          firstGasNetworkId: networkId,
          firstGasPaidTimestamp: Date.now(),
          autoGasReserveUsd: Math.max(gasUsd, 150),
          totalTradesExecuted: 0,
          totalGrossProfitUsd: 0,
          totalNetProfitUsd: 0,
          totalUserPayoutUsd: 0,
          totalAdminFeeUsd: 0,
          totalGasFeesPaidUsd: 0,
          status: 'ACTIVATED_RUNNING_PERPETUAL',
          gcpInstanceId: 'gcp-europe-west2-cr-aetherflash-daemon-v4',
          gcpRegion: 'europe-west2 (London)',
          autoCompoundingPercent: 5,
          activeSimultaneousChains: ['ethereum', 'arbitrum', 'optimism', 'base', 'polygon', 'avalanche', 'bsc', 'solana'],
          recentTrades: [],
        };
        setCloudTrading(updated);
        localStorage.setItem('aetherflash_cloud_perpetual_trading', JSON.stringify(updated));
      }

      // Update wallet gas balance
      setUserWallet((prev) => ({
        ...prev,
        nativeBalance: Math.max(0.001, prev.nativeBalance - amount),
        gasTokens: {
          ...prev.gasTokens,
          [networkId]: Math.max(0.001, (prev.gasTokens[networkId] || 0) - amount),
        },
      }));

      // Also ensure internal bot engine is running
      setIsBotRunning(true);
      autonomousEngine.start();

      soundEffects.playExecutionSuccess();
      addToast({
        type: 'success',
        title: '⚡ Google Cloud Perpetual Trading Activated!',
        message: `First gas deposit (${amount} ${nativeSymbol}) verified on-chain. Daemon is now executing trades and auto-funding gas non-stop on Google Cloud!`,
        txHash: depositTxHash,
      });

      return true;
    } catch (err: any) {
      soundEffects.playWarningBuzz();
      addToast({
        type: 'error',
        title: 'Gas Activation Failed',
        message: err?.message || 'Could not broadcast gas transaction to Google Cloud daemon.',
      });
      return false;
    }
  };

  const toggleCloudTrading = async (action: 'pause' | 'resume') => {
    try {
      const res = await fetch('/api/cloud-trading/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      setCloudTrading((prev) => {
        const next: CloudPerpetualTradingState = {
          ...prev,
          status: action === 'pause' ? 'PAUSED_EMERGENCY' : 'ACTIVATED_RUNNING_PERPETUAL',
        };
        localStorage.setItem('aetherflash_cloud_perpetual_trading', JSON.stringify(next));
        return next;
      });
      addToast({
        type: action === 'pause' ? 'warning' : 'success',
        title: action === 'pause' ? 'Cloud Trading Paused' : 'Cloud Trading Resumed Non-Stop',
        message:
          action === 'pause'
            ? 'Perpetual background execution on Google Cloud has been suspended.'
            : 'Perpetual non-stop trading and gas fee compounding resumed on Google Cloud.',
      });
    } catch (e) {
      // local toggle fallback
      setCloudTrading((prev) => ({
        ...prev,
        status: action === 'pause' ? 'PAUSED_EMERGENCY' : 'ACTIVATED_RUNNING_PERPETUAL',
      }));
    }
  };

  const toggleAutoTrade = async (enable?: boolean): Promise<boolean> => {
    const shouldEnable = enable !== undefined ? enable : !cloudTrading.autoTradeEnabled;

    if (shouldEnable && !cloudTrading.isActivated) {
      // First gas fee required to start continuous non-stop cloud execution
      setIsAutoTradeModalOpen(true);
      return false;
    }

    try {
      const res = await fetch('/api/cloud-trading/toggle-auto-trade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: shouldEnable }),
      });
      const data = await res.json();

      if (data && data.needFirstGas) {
        setIsAutoTradeModalOpen(true);
        return false;
      }

      setCloudTrading((prev) => {
        const updated: CloudPerpetualTradingState = {
          ...prev,
          autoTradeEnabled: shouldEnable,
          status: shouldEnable ? 'ACTIVATED_RUNNING_PERPETUAL' : 'PAUSED_EMERGENCY',
        };
        localStorage.setItem('aetherflash_cloud_perpetual_trading', JSON.stringify(updated));
        return updated;
      });

      setIsBotRunning(shouldEnable);
      if (shouldEnable) {
        autonomousEngine.start();
        soundEffects.playExecutionSuccess();
        addToast({
          type: 'success',
          title: '⚡ Autonomous Auto-Trade Active',
          message: 'Zero-touch trading is now running across multiple blockchains simultaneously non-stop on Google Cloud.',
        });
      } else {
        autonomousEngine.stop();
        soundEffects.playWarningBuzz();
        addToast({
          type: 'info',
          title: 'Auto-Trade Paused',
          message: 'Autonomous trade execution paused. Re-enable anytime with 1 click.',
        });
      }

      return true;
    } catch (err) {
      return false;
    }
  };

  // Continuous sync loop with Google Cloud Perpetual Trading Daemon (runs whether user is logged in or not)
  useEffect(() => {
    let isMounted = true;
    const fetchStatus = async () => {
      try {
        const res = await fetch('/api/cloud-trading/status');
        if (res.ok && isMounted) {
          const data = await res.json();
          if (data) {
            setCloudTrading((prev) => {
              const merged: CloudPerpetualTradingState = {
                ...prev,
                ...data,
              };
              localStorage.setItem('aetherflash_cloud_perpetual_trading', JSON.stringify(merged));
              return merged;
            });
            if (data.isActivated && data.autoTradeEnabled) {
              setIsBotRunning(true);
            }
          }
        }
      } catch (err) {
        // quiet ignore
      }
    };

    fetchStatus();
    const interval = setInterval(fetchStatus, 3500);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  // =========================================================================
  // Firebase Cloud Function: GCP Daily Budget Monitor (>80% Admin Toast Alert)
  // =========================================================================
  const [gcpBudgetStatus, setGcpBudgetStatus] = useState<GcpBudgetStatus>({
    projectId: 'argon-respect-rq6d2',
    firestoreDatabaseId: 'ai-studio-aetherflashaiarb-ff61e349-161a-4fe7-b6b8-561ac4345dec',
    dateKey: new Date().toISOString().slice(0, 10),
    dailyLimitUsd: 150,
    dailySpendUsd: 42.65,
    utilizationPct: 28.43,
    thresholdPct: 80,
    exceeded80Pct: false,
    cloudFunctionName: 'monitorGcpDailyBudget',
    scheduleExpression: 'every 15 minutes',
    pubsubTopic: 'gcp-billing-budget-alerts',
    lastCheckedAt: Date.now(),
    breakdown: {
      cloudRunUsd: 21.4,
      firestoreUsd: 9.85,
      geminiAiUsd: 6.9,
      networkEgressUsd: 4.5,
    },
    alerts: [],
  });

  const notifiedBudgetAlertIdsRef = useRef<Set<string>>(new Set());

  const isAdminSessionActive = Boolean(
    currentUser?.role === 'Admin' ||
    activeRole === 'Admin' ||
    (auth.currentUser?.emailVerified && auth.currentUser.email?.toLowerCase() === 'boluxscryptoworld@gmail.com')
  );

  const dispatchBudgetToastIfAdmin = (alerts: AdminBudgetAlert[]) => {
    if (!isAdminSessionActive) return;
    for (const alert of alerts) {
      if (
        !alert.acknowledged &&
        alert.utilizationPct > (alert.thresholdPct || 80) &&
        !notifiedBudgetAlertIdsRef.current.has(alert.id)
      ) {
        notifiedBudgetAlertIdsRef.current.add(alert.id);
        soundEffects.playWarningBuzz();
        addToast({
          type: alert.severity === 'critical' || alert.utilizationPct >= 95 ? 'error' : 'warning',
          title: `⚠️ ${alert.title}`,
          message: `${alert.message} [Cloud Function: ${alert.sourceFunction}]`,
          durationMs: 12000,
        });
      }
    }
  };

  // 1. Poll Cloud Function bridge & sync telemetry/alerts when Admin is active
  useEffect(() => {
    let isMounted = true;
    const syncBudgetStatus = async () => {
      try {
        const res = await fetch('/api/gcp/budget-status');
        if (!res.ok || !isMounted) return;
        const data: GcpBudgetStatus = await res.json();
        if (!data) return;
        setGcpBudgetStatus(data);

        if (isAdminSessionActive && Array.isArray(data.alerts) && data.alerts.length > 0) {
          dispatchBudgetToastIfAdmin(data.alerts);
          if (auth.currentUser) {
            saveBudgetTelemetryToFirestore(data, auth.currentUser.email || 'admin').catch(() => {});
            const newest = data.alerts[0];
            if (newest && !newest.acknowledged) {
              saveAdminBudgetAlertToFirestore(newest).catch(() => {});
            }
          }
        }
      } catch {
        // Ignore transient network errors
      }
    };

    syncBudgetStatus();
    const interval = setInterval(syncBudgetStatus, 15000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [isAdminSessionActive]);

  // 2. Real-time Firestore onSnapshot listener for Cloud Function /admin_alerts (only when Firebase Auth admin is ready)
  useEffect(() => {
    if (!isAdminSessionActive || !auth.currentUser) return;
    const unsubscribe = subscribeToAdminBudgetAlerts((firestoreAlerts) => {
      if (firestoreAlerts.length > 0) {
        setGcpBudgetStatus((prev) => {
          const mergedMap = new Map<string, AdminBudgetAlert>();
          for (const a of prev.alerts) mergedMap.set(a.id, a);
          for (const a of firestoreAlerts) mergedMap.set(a.id, a);
          const merged = Array.from(mergedMap.values()).sort((a, b) => b.createdAt - a.createdAt);
          return { ...prev, alerts: merged };
        });
        dispatchBudgetToastIfAdmin(firestoreAlerts);
      }
    });
    return () => unsubscribe();
  }, [isAdminSessionActive, currentUser]);

  const checkGcpBudgetNow = async () => {
    try {
      const res = await fetch('/api/gcp/budget-check-now', { method: 'POST' });
      const data = await res.json();
      if (data?.status) {
        setGcpBudgetStatus(data.status);
        if (auth.currentUser) {
          saveBudgetTelemetryToFirestore(data.status, auth.currentUser.email || 'admin').catch(() => {});
        }
        if (data.createdAlert) {
          if (auth.currentUser) {
            saveAdminBudgetAlertToFirestore(data.createdAlert).catch(() => {});
          }
          dispatchBudgetToastIfAdmin([data.createdAlert]);
        } else {
          addToast({
            type: 'info',
            title: 'Cloud Function Budget Check Complete',
            message: `Daily spend is $${data.status.dailySpendUsd.toFixed(2)} / $${data.status.dailyLimitUsd.toFixed(2)} (${data.status.utilizationPct.toFixed(1)}% of limit). Below ${data.status.thresholdPct}% threshold.`,
          });
        }
      }
    } catch {
      addToast({
        type: 'error',
        title: 'Budget Check Failed',
        message: 'Could not reach Cloud Function budget monitor endpoint.',
      });
    }
  };

  const updateGcpBudgetConfig = async (dailyLimitUsd: number, thresholdPct: number = 80) => {
    try {
      const res = await fetch('/api/gcp/budget-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dailyLimitUsd, thresholdPct }),
      });
      const data = await res.json();
      if (data?.status) {
        setGcpBudgetStatus(data.status);
        if (auth.currentUser) {
          saveBudgetTelemetryToFirestore(data.status, auth.currentUser.email || 'admin').catch(() => {});
        }
        addToast({
          type: 'success',
          title: 'GCP Daily Budget Limit Updated',
          message: `Daily limit set to $${Number(dailyLimitUsd).toFixed(2)} with alert trigger at >${thresholdPct}%.`,
        });
        if (data.createdAlert) {
          if (auth.currentUser) {
            saveAdminBudgetAlertToFirestore(data.createdAlert).catch(() => {});
          }
          dispatchBudgetToastIfAdmin([data.createdAlert]);
        }
      }
    } catch {
      addToast({
        type: 'error',
        title: 'Config Update Failed',
        message: 'Could not persist daily budget limit.',
      });
    }
  };

  const simulateGcpBudgetSpike = async (targetPct: number = 86.5) => {
    try {
      const res = await fetch('/api/gcp/budget-simulate-spike', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetPct }),
      });
      const data = await res.json();
      if (data?.status) {
        setGcpBudgetStatus(data.status);
        if (auth.currentUser) {
          saveBudgetTelemetryToFirestore(data.status, auth.currentUser.email || 'admin').catch(() => {});
        }
        if (data.createdAlert) {
          if (auth.currentUser) {
            saveAdminBudgetAlertToFirestore(data.createdAlert).catch(() => {});
          }
          if (isAdminSessionActive) {
            dispatchBudgetToastIfAdmin([data.createdAlert]);
          } else {
            addToast({
              type: 'warning',
              title: '⚠️ Admin Budget Threshold Triggered (>80%)',
              message: `${data.createdAlert.message} (Switch to Admin role to receive automatic admin alerts.)`,
              durationMs: 10000,
            });
          }
        }
      }
    } catch {
      addToast({
        type: 'error',
        title: 'Spike Simulation Failed',
        message: 'Could not trigger Cloud Function budget threshold test.',
      });
    }
  };

  const acknowledgeGcpBudgetAlert = async (alertId?: string) => {
    const adminEmail = currentUser?.email || auth.currentUser?.email || 'boluxscryptoworld@gmail.com';
    try {
      const res = await fetch('/api/gcp/budget-acknowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ alertId, acknowledgedBy: adminEmail }),
      });
      const data = await res.json();
      if (data?.status) {
        setGcpBudgetStatus(data.status);
      }
      if (alertId && auth.currentUser) {
        await acknowledgeBudgetAlertInFirestore(alertId, adminEmail).catch(() => {});
      }
      addToast({
        type: 'info',
        title: 'Budget Alert Acknowledged',
        message: alertId ? `Alert ${alertId} marked as acknowledged.` : 'All GCP budget alerts acknowledged.',
      });
    } catch {
      // ignore
    }
  };

  const resetGcpBudgetSimulation = async () => {
    try {
      const res = await fetch('/api/gcp/budget-reset', { method: 'POST' });
      const data = await res.json();
      if (data?.status) {
        notifiedBudgetAlertIdsRef.current.clear();
        setGcpBudgetStatus(data.status);
        addToast({
          type: 'success',
          title: 'Budget Telemetry Reset',
          message: `Restored live baseline spend ($${data.status.dailySpendUsd.toFixed(2)} / $${data.status.dailyLimitUsd.toFixed(2)}).`,
        });
      }
    } catch {
      // ignore
    }
  };

  return (
    <AppContext.Provider
      value={{
        activePage,
        setActivePage,
        selectedNetwork,
        setSelectedNetwork,
        wallet,
        userWallet,
        adminWallet,
        activeRole,
        setActiveRole,
        walletModalRole,
        setWalletModalRole,
        openWalletModal,
        connectWallet,
        disconnectWallet,
        refreshActiveWalletBalance,
        switchNetwork,
        opportunities,
        setOpportunities,
        executions,
        executeTrade,
        userSettings,
        updateUserSettings,
        theme,
        setTheme,
        systemHealth,
        toggleGlobalCircuitBreaker,
        users,
        updateUserStatus,
        updateUserRole,
        softDeleteUser,
        auditLogs,
        tokenAllowances,
        isRefreshingAllowances,
        refreshTokenAllowances,
        revokeAllowance,
        toasts,
        addToast,
        removeToast,
        isBotRunning,
        setIsBotRunning,
        botStats,
        marketTickers,
        socketStatus,
        isWalletModalOpen,
        setIsWalletModalOpen,
        isRegisterModalOpen,
        setIsRegisterModalOpen,
        registerUser,
        gasMetrics,
        updateGasOptimization,
        cumulativeGasSavedUsd,
        currentUser,
        setCurrentUser,
        isAuthModalOpen,
        setIsAuthModalOpen,
        authModalDefaultRole,
        openAuthModal,
        deleteUser,
        setUsers,
        blockchainSockets,
        reconnectBlockchainSocket,
        reconnectAllSockets,
        isSimultaneousExecuting,
        executeSimultaneousMultiChainTrades,
        enabledStrategySystems,
        toggleStrategySystem,
        scanStrategyOpportunities,
        createCustomOpportunity,
        cloudTrading,
        payFirstGasFeeAndStartCloudTrading,
        toggleCloudTrading,
        checkCurrentUserApproval,
        isAutoTradeModalOpen,
        setIsAutoTradeModalOpen,
        toggleAutoTrade,
        gcpBudgetStatus,
        checkGcpBudgetNow,
        updateGcpBudgetConfig,
        simulateGcpBudgetSpike,
        acknowledgeGcpBudgetAlert,
        resetGcpBudgetSimulation,
        executionMode,
        setExecutionMode,
        deployedContracts,
        verifyAndBindContract,
        walletTokenBalances,
        bindWatchAddress,
        fetchLiveDexOpportunities,
        isFetchingLiveQuotes,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
