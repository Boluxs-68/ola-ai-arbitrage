// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/* ============================================================================
 *  BoluxsFlashArbitrageEngineV5 — Unified All-Chain Syndicated & Batch Engine
 *  Deploys deterministically (CREATE2) across ALL 7 EVM Blockchains:
 *    Ethereum (1) · Arbitrum (42161) · Optimism (10) · Base (8453)
 *    Polygon (137) · Avalanche (43114) · BNB Smart Chain (56)
 *
 *  Key Capabilities:
 *    1. Simultaneous Multi-Provider Syndicated Flash-Loan Waterfall
 *       (Aave V3 + Balancer Vault + MakerDAO DssFlash + Morpho Blue +
 *        Uniswap V3 / PancakeSwap V3 in ONE atomic transaction)
 *    2. Simultaneous Multi-Trade Atomic Batching inside one transaction
 *       (1–8 independent arbitrage trades sharing syndicated liquidity)
 *    3. Full backwards compatibility with V4 single-provider entrypoints
 *    4. Hardened Security:
 *       - Zero tx.origin anywhere
 *       - Session-bound callback caller pinning (LIFO recursion guard)
 *       - Ownable2Step + 24-hour Timelock Governance + Pausable
 *       - USDT-safe zero-reset ERC-20 approvals (_forceApproveZero)
 *       - Commit-reveal anti-replay nonces + L2 Sequencer Uptime Feed
 *       - Enforced >= 8 bps (0.08%) net profit floor
 *       - Atomic 75.00% Beneficiary / 25.00% Protocol Fee split
 * ========================================================================== */

interface IERC20 {
    function balanceOf(address account) external view returns (uint256);
    function allowance(address owner, address spender) external view returns (uint256);
    function approve(address spender, uint256 value) external returns (bool);
    function transfer(address to, uint256 value) external returns (bool);
}

interface IAaveV3Pool {
    function flashLoanSimple(
        address receiverAddress,
        address asset,
        uint256 amount,
        bytes calldata params,
        uint16 referralCode
    ) external;

    function flashLoan(
        address receiverAddress,
        address[] calldata assets,
        uint256[] calldata amounts,
        uint256[] calldata interestRateModes,
        address onBehalfOf,
        bytes calldata params,
        uint16 referralCode
    ) external;
}

interface IBalancerVault {
    function flashLoan(
        address recipient,
        IERC20[] calldata tokens,
        uint256[] calldata amounts,
        bytes calldata userData
    ) external;
}

interface IMakerDssFlash {
    function flashLoan(
        address receiver,
        address token,
        uint256 amount,
        bytes calldata data
    ) external returns (bool);
}

interface IMorphoBlue {
    function flashLoan(
        address token,
        uint256 assets,
        bytes calldata data
    ) external;
}

interface IUniswapV3Factory {
    function getPool(address tokenA, address tokenB, uint24 fee) external view returns (address pool);
}

interface IUniswapV3Pool {
    function token0() external view returns (address);
    function token1() external view returns (address);
    function fee() external view returns (uint24);
    function flash(address recipient, uint256 amount0, uint256 amount1, bytes calldata data) external;
}

interface IAggregatorV3Interface {
    function latestRoundData()
        external
        view
        returns (
            uint80 roundId,
            int256 answer,
            uint256 startedAt,
            uint256 updatedAt,
            uint80 answeredInRound
        );
}

contract BoluxsFlashArbitrageEngineV5 {
    // -------------------------------------------------------------------------
    // Constants & Immutable Chain Wiring
    // -------------------------------------------------------------------------
    uint256 public constant USER_PAYOUT_BPS = 7500; // 75.00% user beneficiary payout
    uint256 public constant PROTOCOL_FEE_BPS = 2500; // 25.00% protocol treasury fee
    uint256 public constant BPS_DENOMINATOR = 10000;
    uint256 public constant MIN_PROFIT_BPS = 8; // 0.08% mandatory net profit floor
    uint256 public constant TIMELOCK_DELAY = 24 hours;
    uint256 public constant MAX_SWAP_LEGS = 6;
    uint256 public constant MAX_SYNDICATED_SLICES = 5;
    uint256 public constant MAX_BATCH_TRADES = 8;
    uint256 public constant MAX_COMMIT_WINDOW = 10 minutes;
    uint256 public constant SEQUENCER_GRACE_PERIOD = 3600;
    bytes32 private constant ERC3156_CALLBACK_SUCCESS = keccak256("ERC3156FlashBorrower.onFlashLoan");

    string public constant ENGINE_VERSION = "BoluxsFlashArbitrageEngineV5";

    address public immutable AAVE_POOL;
    address public immutable BALANCER_VAULT;
    address public immutable MAKER_DSS_FLASH;
    address public immutable MORPHO_BLUE;
    address public immutable UNISWAP_V3_FACTORY;
    address public immutable PANCAKE_V3_FACTORY;
    address public immutable SEQUENCER_UPTIME_FEED;

    // -------------------------------------------------------------------------
    // Governance, Pausing & Router Allowlist
    // -------------------------------------------------------------------------
    address public owner;
    address public pendingOwner;
    address public protocolFeeRecipient;
    bool public paused;
    uint256 public minProfitBpsGlobal;

    mapping(address => bool) public approvedRouters;
    mapping(address => bool) public usedNonces;
    mapping(address => bool) public usedBundleSalts; // Reserved optional salt tracking
    mapping(bytes32 => uint256) public timelockEta;

    // -------------------------------------------------------------------------
    // Session-Bound Waterfall Reentrancy State
    // -------------------------------------------------------------------------
    enum FlashProvider {
        AAVE_V3,
        BALANCER_VAULT,
        MAKER_DSS_FLASH,
        MORPHO_BLUE,
        UNISWAP_V3,
        PANCAKE_V3
    }

    struct FlashLoanSlice {
        FlashProvider provider;
        address token;
        uint256 amount;
        address v3Pool; // Required only for UNISWAP_V3 or PANCAKE_V3
    }

    struct SwapLeg {
        address router;
        address tokenIn;
        bytes callData;
        uint256 maxSpend;
    }

    struct SealedArbitrageParams {
        address beneficiary;
        uint256 nonce;
        uint256 deadline;
        uint256 minProfitBps;
        uint256 minProfitAmount;
        bytes32 bundleSalt;
        bytes32 expectedCommit;
        SwapLeg[] legs;
    }

    struct TradeBatchItem {
        address settlementToken;
        uint256 principalAmount;
        uint256 minProfitBps;
        uint256 minProfitAmount;
        SwapLeg[] legs;
    }

    // Active atomic session guard (replaces binary _locked inside nested waterfall)
    bool private _sessionActive;
    uint256 private _outerGuard = 1;
    address private _expectedCallbackCaller;
    FlashProvider private _expectedProvider;
    uint256 private _sliceCursor;
    bool private _isMultiTradeBatch;
    address private _sessionBeneficiary;
    uint256 private _sessionMinProfitBps;
    uint256 private _sessionMinProfitAmount;

    FlashLoanSlice[] private _activeSlices;
    address[] private _uniqueAssets;
    mapping(address => uint256) private _preBalanceByAsset;
    mapping(address => uint256) private _borrowedByAsset;
    mapping(address => uint256) private _feeByAsset;
    mapping(address => bool) private _assetTracked;
    SwapLeg[] private _activeSingleLegs;
    TradeBatchItem[] private _activeBatchTrades;
    uint256 private _currentSliceRepaymentAmount;
    address private _currentSliceRepaymentToken;

    // -------------------------------------------------------------------------
    // Events
    // -------------------------------------------------------------------------
    event OwnershipTransferStarted(address indexed previousOwner, address indexed newOwner);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);
    event PausedStateChanged(bool paused);
    event TimelockQueued(bytes32 indexed actionId, uint256 eta);
    event TimelockCancelled(bytes32 indexed actionId);
    event RouterAllowlistUpdated(address indexed router, bool allowed);
    event ProtocolFeeRecipientUpdated(address indexed recipient);
    event GlobalMinProfitBpsUpdated(uint256 minProfitBps);
    event SyndicatedFlashArbitrageExecuted(
        address indexed beneficiary,
        uint256 providerSliceCount,
        uint256 tradesExecuted,
        uint256 indexed nonce,
        bytes32 commitHash
    );
    event AssetProfitSettled(
        address indexed beneficiary,
        address indexed asset,
        uint256 borrowedPrincipal,
        uint256 totalFees,
        uint256 netProfit,
        uint256 userPayout,
        uint256 protocolFee
    );
    event EmergencyTokenRescued(address indexed token, address indexed to, uint256 amount);

    // -------------------------------------------------------------------------
    // Errors
    // -------------------------------------------------------------------------
    error OnlyOwner();
    error OnlyPendingOwner();
    error ZeroAddress();
    error ContractPaused();
    error ReentrancyBlocked();
    error UnauthorizedCallback();
    error InvalidSlices();
    error TooManySlices();
    error ProviderNotConfigured(FlashProvider provider);
    error InvalidPoolFactoryMatch();
    error InvalidLegs();
    error InvalidBatchSize();
    error RouterNotApproved(address router);
    error BundleExpired();
    error NonceAlreadyUsed();
    error CommitMismatch();
    error ProfitFloorViolation();
    error InsufficientArbitrageProfit(address asset, uint256 netProfit, uint256 required);
    error SwapLegFailed(uint256 legIndex);
    error TimelockNotQueued();
    error TimelockNotMature();
    error SequencerDown();
    error SequencerGracePeriod();
    error TransferFailed();
    error ApproveFailed();

    // -------------------------------------------------------------------------
    // Modifiers
    // -------------------------------------------------------------------------
    modifier onlyOwner() {
        if (msg.sender != owner) revert OnlyOwner();
        _;
    }

    modifier whenNotPaused() {
        if (paused) revert ContractPaused();
        _;
    }

    modifier nonReentrant() {
        if (_outerGuard != 1 || _sessionActive) revert ReentrancyBlocked();
        _outerGuard = 2;
        _;
        _outerGuard = 1;
    }

    // -------------------------------------------------------------------------
    // Constructor
    // -------------------------------------------------------------------------
    constructor(
        address _aavePool,
        address _balancerVault,
        address _makerDssFlash,
        address _morphoBlue,
        address _uniswapV3Factory,
        address _pancakeV3Factory,
        address _sequencerUptimeFeed,
        address _protocolFeeRecipient,
        uint256 _minProfitBpsGlobal,
        address[] memory _initialRouters
    ) {
        if (_protocolFeeRecipient == address(0)) revert ZeroAddress();
        if (_minProfitBpsGlobal < MIN_PROFIT_BPS) revert ProfitFloorViolation();

        owner = msg.sender;
        AAVE_POOL = _aavePool;
        BALANCER_VAULT = _balancerVault;
        MAKER_DSS_FLASH = _makerDssFlash;
        MORPHO_BLUE = _morphoBlue;
        UNISWAP_V3_FACTORY = _uniswapV3Factory;
        PANCAKE_V3_FACTORY = _pancakeV3Factory;
        SEQUENCER_UPTIME_FEED = _sequencerUptimeFeed;
        protocolFeeRecipient = _protocolFeeRecipient;
        minProfitBpsGlobal = _minProfitBpsGlobal;

        for (uint256 i = 0; i < _initialRouters.length; i++) {
            if (_initialRouters[i] != address(0)) {
                approvedRouters[_initialRouters[i]] = true;
                emit RouterAllowlistUpdated(_initialRouters[i], true);
            }
        }
        emit OwnershipTransferred(address(0), msg.sender);
    }

    // -------------------------------------------------------------------------
    // 1. SIMULTANEOUS MULTI-PROVIDER SYNDICATED FLASH LOAN (SINGLE ROUTE)
    // -------------------------------------------------------------------------
    function initiateSyndicatedFlashArbitrage(
        FlashLoanSlice[] calldata slices,
        SealedArbitrageParams calldata arb
    ) external nonReentrant whenNotPaused {
        _checkSequencerUptime();
        _validateSlices(slices);
        _validateSealedParams(arb, slices.length);

        _beginSession(arb.beneficiary, arb.minProfitBps, arb.minProfitAmount, false, slices);
        for (uint256 i = 0; i < arb.legs.length; i++) {
            _activeSingleLegs.push(arb.legs[i]);
        }

        _dispatchNextSlice();

        emit SyndicatedFlashArbitrageExecuted(
            arb.beneficiary,
            slices.length,
            1,
            arb.nonce,
            arb.expectedCommit
        );
        _clearSession();
    }

    // -------------------------------------------------------------------------
    // 2. SIMULTANEOUS MULTI-PROVIDER + MULTI-TRADE ATOMIC BATCH
    // -------------------------------------------------------------------------
    function initiateMultiTradeSyndicatedBatch(
        FlashLoanSlice[] calldata slices,
        address beneficiary,
        uint256 nonce,
        uint256 deadline,
        bytes32 bundleSalt,
        bytes32 expectedCommit,
        TradeBatchItem[] calldata trades
    ) external nonReentrant whenNotPaused {
        _checkSequencerUptime();
        _validateSlices(slices);
        if (beneficiary == address(0)) revert ZeroAddress();
        if (deadline < block.timestamp || deadline > block.timestamp + MAX_COMMIT_WINDOW) revert BundleExpired();
        if (usedNonces[nonceAddressKey(nonce)]) revert NonceAlreadyUsed();
        if (trades.length == 0 || trades.length > MAX_BATCH_TRADES) revert InvalidBatchSize();

        bytes32 computedCommit = keccak256(
            abi.encode(
                block.chainid,
                address(this),
                beneficiary,
                nonce,
                deadline,
                bundleSalt,
                slices.length,
                trades.length
            )
        );
        if (computedCommit != expectedCommit) revert CommitMismatch();

        uint256 highestMinBps = minProfitBpsGlobal;
        for (uint256 t = 0; t < trades.length; t++) {
            TradeBatchItem calldata item = trades[t];
            if (item.minProfitBps < MIN_PROFIT_BPS || item.minProfitBps < minProfitBpsGlobal) {
                revert ProfitFloorViolation();
            }
            if (item.minProfitBps > highestMinBps) highestMinBps = item.minProfitBps;
            if (item.legs.length < 2 || item.legs.length > MAX_SWAP_LEGS) revert InvalidLegs();
            for (uint256 l = 0; l < item.legs.length; l++) {
                if (!approvedRouters[item.legs[l].router]) revert RouterNotApproved(item.legs[l].router);
            }
        }

        usedNonces[nonceAddressKey(nonce)] = true;
        _beginSession(beneficiary, highestMinBps, 0, true, slices);

        for (uint256 t = 0; t < trades.length; t++) {
            TradeBatchItem storage dst = _activeBatchTrades.push();
            dst.settlementToken = trades[t].settlementToken;
            dst.principalAmount = trades[t].principalAmount;
            dst.minProfitBps = trades[t].minProfitBps;
            dst.minProfitAmount = trades[t].minProfitAmount;
            for (uint256 l = 0; l < trades[t].legs.length; l++) {
                dst.legs.push(trades[t].legs[l]);
            }
        }

        _dispatchNextSlice();

        emit SyndicatedFlashArbitrageExecuted(
            beneficiary,
            slices.length,
            trades.length,
            nonce,
            expectedCommit
        );
        _clearSession();
    }

    // -------------------------------------------------------------------------
    // 3. BACKWARDS-COMPATIBLE V4 SINGLE-PROVIDER ENTRYPOINTS
    // -------------------------------------------------------------------------
    function initiateAaveFlashArbitrage(
        address asset,
        uint256 amount,
        SealedArbitrageParams calldata arb
    ) external nonReentrant whenNotPaused {
        _initiateSingleSlice(FlashProvider.AAVE_V3, asset, amount, address(0), arb);
    }

    function initiateBalancerFlashArbitrage(
        address token,
        uint256 amount,
        SealedArbitrageParams calldata arb
    ) external nonReentrant whenNotPaused {
        _initiateSingleSlice(FlashProvider.BALANCER_VAULT, token, amount, address(0), arb);
    }

    function initiateMakerFlashArbitrage(
        address token,
        uint256 amount,
        SealedArbitrageParams calldata arb
    ) external nonReentrant whenNotPaused {
        _initiateSingleSlice(FlashProvider.MAKER_DSS_FLASH, token, amount, address(0), arb);
    }

    function initiateMorphoFlashArbitrage(
        address token,
        uint256 amount,
        SealedArbitrageParams calldata arb
    ) external nonReentrant whenNotPaused {
        _initiateSingleSlice(FlashProvider.MORPHO_BLUE, token, amount, address(0), arb);
    }

    function initiateV3FlashArbitrage(
        address pool,
        address token,
        uint256 amount,
        bool isPancakeV3,
        SealedArbitrageParams calldata arb
    ) external nonReentrant whenNotPaused {
        _initiateSingleSlice(
            isPancakeV3 ? FlashProvider.PANCAKE_V3 : FlashProvider.UNISWAP_V3,
            token,
            amount,
            pool,
            arb
        );
    }

    function _initiateSingleSlice(
        FlashProvider provider,
        address token,
        uint256 amount,
        address v3Pool,
        SealedArbitrageParams calldata arb
    ) internal {
        _checkSequencerUptime();
        if (token == address(0) || amount == 0) revert InvalidSlices();
        _validateSealedParams(arb, 0); // V4 commit compatibility: legs.length used in hash

        FlashLoanSlice[] memory slices = new FlashLoanSlice[](1);
        slices[0] = FlashLoanSlice({
            provider: provider,
            token: token,
            amount: amount,
            v3Pool: v3Pool
        });

        _verifySingleSliceProvider(slices[0]);
        _beginSessionFromMemory(arb.beneficiary, arb.minProfitBps, arb.minProfitAmount, false, slices);
        for (uint256 i = 0; i < arb.legs.length; i++) {
            _activeSingleLegs.push(arb.legs[i]);
        }

        _dispatchNextSlice();

        emit SyndicatedFlashArbitrageExecuted(
            arb.beneficiary,
            1,
            1,
            arb.nonce,
            arb.expectedCommit
        );
        _clearSession();
    }

    // -------------------------------------------------------------------------
    // 4. WATERFALL DISPATCH & FLASH LOAN PROVIDER CALLBACKS
    // -------------------------------------------------------------------------
    function _dispatchNextSlice() internal {
        if (_sliceCursor >= _activeSlices.length) {
            _executeAndSettleAllTrades();
            return;
        }

        FlashLoanSlice memory slice = _activeSlices[_sliceCursor];
        _expectedProvider = slice.provider;
        uint256 idx = _sliceCursor;

        if (slice.provider == FlashProvider.AAVE_V3) {
            _expectedCallbackCaller = AAVE_POOL;
            IAaveV3Pool(AAVE_POOL).flashLoanSimple(
                address(this),
                slice.token,
                slice.amount,
                abi.encode(idx),
                0
            );
        } else if (slice.provider == FlashProvider.BALANCER_VAULT) {
            _expectedCallbackCaller = BALANCER_VAULT;
            IERC20[] memory tokens = new IERC20[](1);
            uint256[] memory amounts = new uint256[](1);
            tokens[0] = IERC20(slice.token);
            amounts[0] = slice.amount;
            IBalancerVault(BALANCER_VAULT).flashLoan(
                address(this),
                tokens,
                amounts,
                abi.encode(idx)
            );
        } else if (slice.provider == FlashProvider.MAKER_DSS_FLASH) {
            _expectedCallbackCaller = MAKER_DSS_FLASH;
            IMakerDssFlash(MAKER_DSS_FLASH).flashLoan(
                address(this),
                slice.token,
                slice.amount,
                abi.encode(idx)
            );
        } else if (slice.provider == FlashProvider.MORPHO_BLUE) {
            _expectedCallbackCaller = MORPHO_BLUE;
            IMorphoBlue(MORPHO_BLUE).flashLoan(
                slice.token,
                slice.amount,
                abi.encode(idx)
            );
        } else if (slice.provider == FlashProvider.UNISWAP_V3 || slice.provider == FlashProvider.PANCAKE_V3) {
            address pool = slice.v3Pool;
            address token0 = IUniswapV3Pool(pool).token0();
            uint256 amt0 = slice.token == token0 ? slice.amount : 0;
            uint256 amt1 = slice.token == token0 ? 0 : slice.amount;
            _expectedCallbackCaller = pool;
            IUniswapV3Pool(pool).flash(address(this), amt0, amt1, abi.encode(idx));
        } else {
            revert ProviderNotConfigured(slice.provider);
        }
    }

    // Aave V3 callback (pinned strictly to AAVE_POOL)
    function executeOperation(
        address asset,
        uint256 amount,
        uint256 premium,
        address initiator,
        bytes calldata /* params */
    ) external returns (bool) {
        if (!_sessionActive || msg.sender != AAVE_POOL || msg.sender != _expectedCallbackCaller) {
            revert UnauthorizedCallback();
        }
        if (initiator != address(this) || _expectedProvider != FlashProvider.AAVE_V3) {
            revert UnauthorizedCallback();
        }

        _feeByAsset[asset] += premium;
        _sliceCursor += 1;
        _dispatchNextSlice();

        uint256 owed = amount + premium;
        _forceApproveZero(asset, AAVE_POOL, owed);
        return true;
    }

    // Balancer Vault callback (0% flash loan fee)
    function receiveFlashLoan(
        IERC20[] calldata tokens,
        uint256[] calldata amounts,
        uint256[] calldata feeAmounts,
        bytes calldata /* userData */
    ) external {
        if (!_sessionActive || msg.sender != BALANCER_VAULT || msg.sender != _expectedCallbackCaller) {
            revert UnauthorizedCallback();
        }
        if (_expectedProvider != FlashProvider.BALANCER_VAULT) revert UnauthorizedCallback();

        address token = address(tokens[0]);
        uint256 fee = feeAmounts[0];
        _feeByAsset[token] += fee;
        _sliceCursor += 1;
        _dispatchNextSlice();

        _safeTransfer(token, BALANCER_VAULT, amounts[0] + fee);
    }

    // MakerDAO / ERC-3156 DssFlash callback
    function onFlashLoan(
        address initiator,
        address token,
        uint256 amount,
        uint256 fee,
        bytes calldata /* data */
    ) external returns (bytes32) {
        if (!_sessionActive || msg.sender != MAKER_DSS_FLASH || msg.sender != _expectedCallbackCaller) {
            revert UnauthorizedCallback();
        }
        if (initiator != address(this) || _expectedProvider != FlashProvider.MAKER_DSS_FLASH) {
            revert UnauthorizedCallback();
        }

        _feeByAsset[token] += fee;
        _sliceCursor += 1;
        _dispatchNextSlice();

        _forceApproveZero(token, MAKER_DSS_FLASH, amount + fee);
        return ERC3156_CALLBACK_SUCCESS;
    }

    // Morpho Blue callback (0% flash loan fee)
    function onMorphoFlashLoan(uint256 assets, bytes calldata data) external {
        if (!_sessionActive || msg.sender != MORPHO_BLUE || msg.sender != _expectedCallbackCaller) {
            revert UnauthorizedCallback();
        }
        if (_expectedProvider != FlashProvider.MORPHO_BLUE) revert UnauthorizedCallback();

        uint256 idx = abi.decode(data, (uint256));
        address token = _activeSlices[idx].token;

        _sliceCursor += 1;
        _dispatchNextSlice();

        _forceApproveZero(token, MORPHO_BLUE, assets);
    }

    // Uniswap V3 callback
    function uniswapV3FlashCallback(uint256 fee0, uint256 fee1, bytes calldata data) external {
        _handleV3Callback(FlashProvider.UNISWAP_V3, fee0, fee1, data);
    }

    // PancakeSwap V3 callback
    function pancakeV3FlashCallback(uint256 fee0, uint256 fee1, bytes calldata data) external {
        _handleV3Callback(FlashProvider.PANCAKE_V3, fee0, fee1, data);
    }

    function _handleV3Callback(
        FlashProvider expectedProv,
        uint256 fee0,
        uint256 fee1,
        bytes calldata data
    ) internal {
        if (!_sessionActive || msg.sender != _expectedCallbackCaller || _expectedProvider != expectedProv) {
            revert UnauthorizedCallback();
        }

        uint256 idx = abi.decode(data, (uint256));
        FlashLoanSlice memory slice = _activeSlices[idx];
        address token0 = IUniswapV3Pool(msg.sender).token0();
        uint256 fee = slice.token == token0 ? fee0 : fee1;

        _feeByAsset[slice.token] += fee;
        _sliceCursor += 1;
        _dispatchNextSlice();

        _safeTransfer(slice.token, msg.sender, slice.amount + fee);
    }

    // -------------------------------------------------------------------------
    // 5. ATOMIC TRADE EXECUTION, >=80 BPS PROFIT CHECK & 75/25 SPLIT
    // -------------------------------------------------------------------------
    function _executeAndSettleAllTrades() internal {
        if (_isMultiTradeBatch) {
            for (uint256 t = 0; t < _activeBatchTrades.length; t++) {
                _runSwapLegs(_activeBatchTrades[t].legs);
            }
        } else {
            _runSwapLegs(_activeSingleLegs);
        }

        // Verify post-trade balances, enforce >= 8 bps net profit on borrowed principal,
        // and split net surplus 75% beneficiary / 25% protocolFeeRecipient per asset.
        for (uint256 i = 0; i < _uniqueAssets.length; i++) {
            address asset = _uniqueAssets[i];
            uint256 borrowed = _borrowedByAsset[asset];
            uint256 fees = _feeByAsset[asset];
            uint256 preBal = _preBalanceByAsset[asset];
            uint256 requiredBase = preBal + borrowed + fees;
            uint256 currentBal = IERC20(asset).balanceOf(address(this));

            uint256 bpsProfit = (borrowed * _sessionMinProfitBps) / BPS_DENOMINATOR;
            uint256 requiredProfit = bpsProfit;
            if (i == 0 && _sessionMinProfitAmount > requiredProfit) {
                requiredProfit = _sessionMinProfitAmount;
            }

            if (currentBal < requiredBase + requiredProfit) {
                uint256 realized = currentBal > requiredBase ? currentBal - requiredBase : 0;
                revert InsufficientArbitrageProfit(asset, realized, requiredProfit);
            }

            uint256 netProfit = currentBal - requiredBase;
            uint256 userPayout = (netProfit * USER_PAYOUT_BPS) / BPS_DENOMINATOR;
            uint256 protocolFee = netProfit - userPayout;

            if (userPayout > 0) _safeTransfer(asset, _sessionBeneficiary, userPayout);
            if (protocolFee > 0) _safeTransfer(asset, protocolFeeRecipient, protocolFee);

            emit AssetProfitSettled(
                _sessionBeneficiary,
                asset,
                borrowed,
                fees,
                netProfit,
                userPayout,
                protocolFee
            );
        }
    }

    function _runSwapLegs(SwapLeg[] storage legs) internal {
        for (uint256 i = 0; i < legs.length; i++) {
            SwapLeg storage leg = legs[i];
            if (!approvedRouters[leg.router]) revert RouterNotApproved(leg.router);

            if (leg.tokenIn != address(0) && leg.maxSpend > 0) {
                _forceApproveZero(leg.tokenIn, leg.router, leg.maxSpend);
            }

            (bool ok, ) = leg.router.call(leg.callData);
            if (!ok) revert SwapLegFailed(i);

            // Immediately revoke residual allowance back to zero
            if (leg.tokenIn != address(0) && leg.maxSpend > 0) {
                _forceApproveZero(leg.tokenIn, leg.router, 0);
            }
        }
    }

    // -------------------------------------------------------------------------
    // 6. VALIDATION & SESSION HELPERS
    // -------------------------------------------------------------------------
    function _validateSlices(FlashLoanSlice[] calldata slices) internal view {
        if (slices.length == 0) revert InvalidSlices();
        if (slices.length > MAX_SYNDICATED_SLICES) revert TooManySlices();
        for (uint256 i = 0; i < slices.length; i++) {
            _verifySingleSliceProvider(slices[i]);
        }
    }

    function _verifySingleSliceProvider(FlashLoanSlice memory slice) internal view {
        if (slice.token == address(0) || slice.amount == 0) revert InvalidSlices();
        if (slice.provider == FlashProvider.AAVE_V3 && AAVE_POOL == address(0)) {
            revert ProviderNotConfigured(FlashProvider.AAVE_V3);
        }
        if (slice.provider == FlashProvider.BALANCER_VAULT && BALANCER_VAULT == address(0)) {
            revert ProviderNotConfigured(FlashProvider.BALANCER_VAULT);
        }
        if (slice.provider == FlashProvider.MAKER_DSS_FLASH && MAKER_DSS_FLASH == address(0)) {
            revert ProviderNotConfigured(FlashProvider.MAKER_DSS_FLASH);
        }
        if (slice.provider == FlashProvider.MORPHO_BLUE && MORPHO_BLUE == address(0)) {
            revert ProviderNotConfigured(FlashProvider.MORPHO_BLUE);
        }
        if (slice.provider == FlashProvider.UNISWAP_V3) {
            if (UNISWAP_V3_FACTORY == address(0) || slice.v3Pool == address(0)) {
                revert ProviderNotConfigured(FlashProvider.UNISWAP_V3);
            }
            address t0 = IUniswapV3Pool(slice.v3Pool).token0();
            address t1 = IUniswapV3Pool(slice.v3Pool).token1();
            uint24 fee = IUniswapV3Pool(slice.v3Pool).fee();
            if (IUniswapV3Factory(UNISWAP_V3_FACTORY).getPool(t0, t1, fee) != slice.v3Pool) {
                revert InvalidPoolFactoryMatch();
            }
            if (slice.token != t0 && slice.token != t1) revert InvalidSlices();
        }
        if (slice.provider == FlashProvider.PANCAKE_V3) {
            if (PANCAKE_V3_FACTORY == address(0) || slice.v3Pool == address(0)) {
                revert ProviderNotConfigured(FlashProvider.PANCAKE_V3);
            }
            address t0 = IUniswapV3Pool(slice.v3Pool).token0();
            address t1 = IUniswapV3Pool(slice.v3Pool).token1();
            uint24 fee = IUniswapV3Pool(slice.v3Pool).fee();
            if (IUniswapV3Factory(PANCAKE_V3_FACTORY).getPool(t0, t1, fee) != slice.v3Pool) {
                revert InvalidPoolFactoryMatch();
            }
            if (slice.token != t0 && slice.token != t1) revert InvalidSlices();
        }
    }

    function _validateSealedParams(SealedArbitrageParams calldata arb, uint256 sliceCount) internal {
        if (arb.beneficiary == address(0)) revert ZeroAddress();
        if (arb.deadline < block.timestamp || arb.deadline > block.timestamp + MAX_COMMIT_WINDOW) {
            revert BundleExpired();
        }
        if (usedNonces[nonceAddressKey(arb.nonce)]) revert NonceAlreadyUsed();
        if (arb.minProfitBps < MIN_PROFIT_BPS || arb.minProfitBps < minProfitBpsGlobal) {
            revert ProfitFloorViolation();
        }
        if (arb.legs.length < 2 || arb.legs.length > MAX_SWAP_LEGS) revert InvalidLegs();

        for (uint256 i = 0; i < arb.legs.length; i++) {
            if (!approvedRouters[arb.legs[i].router]) revert RouterNotApproved(arb.legs[i].router);
        }

        bytes32 computedCommit = sliceCount > 0
            ? keccak256(
                abi.encode(
                    block.chainid,
                    address(this),
                    arb.beneficiary,
                    arb.nonce,
                    arb.deadline,
                    arb.minProfitBps,
                    arb.minProfitAmount,
                    arb.bundleSalt,
                    arb.legs.length,
                    sliceCount
                )
            )
            : keccak256(
                abi.encode(
                    block.chainid,
                    address(this),
                    arb.beneficiary,
                    arb.nonce,
                    arb.deadline,
                    arb.minProfitBps,
                    arb.minProfitAmount,
                    arb.bundleSalt,
                    arb.legs.length
                )
            );
        if (computedCommit != arb.expectedCommit) revert CommitMismatch();
        usedNonces[nonceAddressKey(arb.nonce)] = true;
    }

    function _beginSession(
        address beneficiary,
        uint256 minBps,
        uint256 minAmount,
        bool isBatch,
        FlashLoanSlice[] calldata slices
    ) internal {
        _sessionActive = true;
        _sliceCursor = 0;
        _isMultiTradeBatch = isBatch;
        _sessionBeneficiary = beneficiary;
        _sessionMinProfitBps = minBps;
        _sessionMinProfitAmount = minAmount;

        for (uint256 i = 0; i < slices.length; i++) {
            _activeSlices.push(slices[i]);
            _registerSliceAsset(slices[i].token, slices[i].amount);
        }
    }

    function _beginSessionFromMemory(
        address beneficiary,
        uint256 minBps,
        uint256 minAmount,
        bool isBatch,
        FlashLoanSlice[] memory slices
    ) internal {
        _sessionActive = true;
        _sliceCursor = 0;
        _isMultiTradeBatch = isBatch;
        _sessionBeneficiary = beneficiary;
        _sessionMinProfitBps = minBps;
        _sessionMinProfitAmount = minAmount;

        for (uint256 i = 0; i < slices.length; i++) {
            _activeSlices.push(slices[i]);
            _registerSliceAsset(slices[i].token, slices[i].amount);
        }
    }

    function _registerSliceAsset(address token, uint256 amount) internal {
        if (!_assetTracked[token]) {
            _assetTracked[token] = true;
            _uniqueAssets.push(token);
            _preBalanceByAsset[token] = IERC20(token).balanceOf(address(this));
            _feeByAsset[token] = 0;
        }
        _borrowedByAsset[token] += amount;
    }

    function _clearSession() internal {
        for (uint256 i = 0; i < _uniqueAssets.length; i++) {
            address asset = _uniqueAssets[i];
            delete _preBalanceByAsset[asset];
            delete _borrowedByAsset[asset];
            delete _feeByAsset[asset];
            delete _assetTracked[asset];
        }
        delete _uniqueAssets;
        delete _activeSlices;
        delete _activeSingleLegs;
        delete _activeBatchTrades;
        _sessionActive = false;
        _expectedCallbackCaller = address(0);
        _sliceCursor = 0;
        _isMultiTradeBatch = false;
        _sessionBeneficiary = address(0);
        _sessionMinProfitBps = 0;
        _sessionMinProfitAmount = 0;
    }

    function nonceAddressKey(uint256 nonce) internal pure returns (address) {
        return address(uint160(uint256(keccak256(abi.encodePacked("BOLUXS_NONCE_V5", nonce)))));
    }

    function _checkSequencerUptime() internal view {
        if (SEQUENCER_UPTIME_FEED == address(0)) return;
        (, int256 answer, uint256 startedAt, , ) = IAggregatorV3Interface(SEQUENCER_UPTIME_FEED).latestRoundData();
        if (answer != 0) revert SequencerDown();
        if (block.timestamp - startedAt <= SEQUENCER_GRACE_PERIOD) revert SequencerGracePeriod();
    }

    // -------------------------------------------------------------------------
    // 7. USDT-SAFE ZERO-RESET APPROVALS & SAFE TRANSFERS
    // -------------------------------------------------------------------------
    function _forceApproveZero(address token, address spender, uint256 amount) internal {
        uint256 current = IERC20(token).allowance(address(this), spender);
        if (current != 0 && amount != 0) {
            (bool resetOk, bytes memory resetData) = token.call(
                abi.encodeWithSelector(IERC20.approve.selector, spender, 0)
            );
            if (!resetOk || (resetData.length > 0 && !abi.decode(resetData, (bool)))) revert ApproveFailed();
        }
        (bool ok, bytes memory data) = token.call(
            abi.encodeWithSelector(IERC20.approve.selector, spender, amount)
        );
        if (!ok || (data.length > 0 && !abi.decode(data, (bool)))) revert ApproveFailed();
    }

    function _safeTransfer(address token, address to, uint256 amount) internal {
        (bool ok, bytes memory data) = token.call(
            abi.encodeWithSelector(IERC20.transfer.selector, to, amount)
        );
        if (!ok || (data.length > 0 && !abi.decode(data, (bool)))) revert TransferFailed();
    }

    // -------------------------------------------------------------------------
    // 8. 24-HOUR TIMELOCK GOVERNANCE, OWNABLE2STEP, PAUSABLE & RESCUE
    // -------------------------------------------------------------------------
    function setPaused(bool _paused) external onlyOwner {
        paused = _paused;
        emit PausedStateChanged(_paused);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        if (newOwner == address(0)) revert ZeroAddress();
        pendingOwner = newOwner;
        emit OwnershipTransferStarted(owner, newOwner);
    }

    function acceptOwnership() external {
        if (msg.sender != pendingOwner) revert OnlyPendingOwner();
        emit OwnershipTransferred(owner, pendingOwner);
        owner = pendingOwner;
        pendingOwner = address(0);
    }

    function queueRouterUpdate(address router, bool allowed) external onlyOwner returns (bytes32 actionId) {
        if (router == address(0)) revert ZeroAddress();
        actionId = keccak256(abi.encode("ROUTER_UPDATE", router, allowed));
        uint256 eta = block.timestamp + TIMELOCK_DELAY;
        timelockEta[actionId] = eta;
        emit TimelockQueued(actionId, eta);
    }

    function executeRouterUpdate(address router, bool allowed) external onlyOwner {
        bytes32 actionId = keccak256(abi.encode("ROUTER_UPDATE", router, allowed));
        uint256 eta = timelockEta[actionId];
        if (eta == 0) revert TimelockNotQueued();
        if (block.timestamp < eta) revert TimelockNotMature();
        delete timelockEta[actionId];
        approvedRouters[router] = allowed;
        emit RouterAllowlistUpdated(router, allowed);
    }

    function queueFeeRecipientUpdate(address newRecipient) external onlyOwner returns (bytes32 actionId) {
        if (newRecipient == address(0)) revert ZeroAddress();
        actionId = keccak256(abi.encode("FEE_RECIPIENT_UPDATE", newRecipient));
        uint256 eta = block.timestamp + TIMELOCK_DELAY;
        timelockEta[actionId] = eta;
        emit TimelockQueued(actionId, eta);
    }

    function executeFeeRecipientUpdate(address newRecipient) external onlyOwner {
        bytes32 actionId = keccak256(abi.encode("FEE_RECIPIENT_UPDATE", newRecipient));
        uint256 eta = timelockEta[actionId];
        if (eta == 0) revert TimelockNotQueued();
        if (block.timestamp < eta) revert TimelockNotMature();
        delete timelockEta[actionId];
        protocolFeeRecipient = newRecipient;
        emit ProtocolFeeRecipientUpdated(newRecipient);
    }

    function setGlobalMinProfitBps(uint256 newMinProfitBps) external onlyOwner {
        if (newMinProfitBps < MIN_PROFIT_BPS) revert ProfitFloorViolation();
        minProfitBpsGlobal = newMinProfitBps;
        emit GlobalMinProfitBpsUpdated(newMinProfitBps);
    }

    function cancelTimelockAction(bytes32 actionId) external onlyOwner {
        if (timelockEta[actionId] == 0) revert TimelockNotQueued();
        delete timelockEta[actionId];
        emit TimelockCancelled(actionId);
    }

    function rescueStuckToken(address token, address to, uint256 amount) external onlyOwner nonReentrant {
        if (token == address(0) || to == address(0)) revert ZeroAddress();
        _safeTransfer(token, to, amount);
        emit EmergencyTokenRescued(token, to, amount);
    }

    // View helper for off-chain UI/coordinator provider availability introspection
    function getConfiguredProviders()
        external
        view
        returns (
            bool aaveEnabled,
            bool balancerEnabled,
            bool makerEnabled,
            bool morphoEnabled,
            bool uniV3Enabled,
            bool pancakeV3Enabled,
            bool sequencerGuardEnabled
        )
    {
        return (
            AAVE_POOL != address(0),
            BALANCER_VAULT != address(0),
            MAKER_DSS_FLASH != address(0),
            MORPHO_BLUE != address(0),
            UNISWAP_V3_FACTORY != address(0),
            PANCAKE_V3_FACTORY != address(0),
            SEQUENCER_UPTIME_FEED != address(0)
        );
    }
}
