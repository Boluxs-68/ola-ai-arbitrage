// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/**
 * @title BoluxsFlashArbitrageEngineV4
 * @notice Hardened Non-Custodial Multi-Chain, Multi-Provider Flash Loan Arbitrage Router
 * @dev Supported EVM Networks:
 *      - Ethereum Mainnet (1)    - Arbitrum One (42161)     - OP Mainnet (10)
 *      - Base Mainnet (8453)     - Polygon PoS (137)      - Avalanche C-Chain (43114)
 *      - BNB Smart Chain (56)
 *
 * Security Architecture:
 *      - Strict callback caller pinning (AAVE_POOL, BALANCER_VAULT, MAKER_DSS_FLASH, MORPHO_BLUE,
 *        UNISWAP_V3_FACTORY, PANCAKE_V3_FACTORY)
 *      - Zero tx.origin dependency: explicit verified beneficiary address enforced in SealedArbitrageParams
 *      - Custom nonReentrant mutex + Pausable emergency circuit breaker + Ownable2Step
 *      - L2 Chainlink Sequencer Uptime Feed guard on rollups (Arbitrum, Optimism, Base)
 *      - 24-hour Timelock governance for approvedRouters, authorizedExecutors & protocolFeeRecipient
 *      - SafeERC20 zero-reset allowance lifecycle (safe for USDT & non-standard tokens; zero dangling approvals)
 *      - Commit-Reveal bundle seal + anti-replay nonce + block.timestamp deadline + >=8 bps (0.08%) profit floor
 *      - Multi-hop atomic routing (2 to 6 SwapLegs) with 75% beneficiary / 25% protocol payout split
 */

interface IERC20 {
    function balanceOf(address account) external view returns (uint256);
    function allowance(address owner, address spender) external view returns (uint256);
    function approve(address spender, uint256 amount) external returns (bool);
    function transfer(address recipient, uint256 amount) external returns (bool);
    function transferFrom(address sender, address recipient, uint256 amount) external returns (bool);
}

interface IAaveV3Pool {
    function flashLoanSimple(
        address receiverAddress,
        address asset,
        uint256 amount,
        bytes calldata params,
        uint16 referralCode
    ) external;
}

interface IBalancerVault {
    function flashLoan(
        address recipient,
        address[] memory tokens,
        uint256[] memory amounts,
        bytes memory userData
    ) external;
}

interface IERC3156FlashLender {
    function flashLoan(
        address receiver,
        address token,
        uint256 amount,
        bytes calldata data
    ) external returns (bool);
}

interface IMorphoBlue {
    function flashLoan(address token, uint256 assets, bytes calldata data) external;
}

interface IUniswapV3Pool {
    function token0() external view returns (address);
    function token1() external view returns (address);
    function fee() external view returns (uint24);
    function flash(address recipient, uint256 amount0, uint256 amount1, bytes calldata data) external;
}

interface IFlashLoanSimpleReceiver {
    function executeOperation(
        address asset,
        uint256 amount,
        uint256 premium,
        address initiator,
        bytes calldata params
    ) external returns (bool);
}

interface IERC3156FlashBorrower {
    function onFlashLoan(
        address initiator,
        address token,
        uint256 amount,
        uint256 fee,
        bytes calldata data
    ) external returns (bytes32);
}

interface IV3Factory {
    function getPool(address tokenA, address tokenB, uint24 fee) external view returns (address pool);
}

interface IAggregatorV2V3 {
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

contract BoluxsFlashArbitrageEngineV4 is IFlashLoanSimpleReceiver, IERC3156FlashBorrower {
    // =========================================================================
    // CUSTOM ERRORS (Gas-Efficient Fail-Closed Guards)
    // =========================================================================
    error Unauthorized();
    error PendingOwnerRequired();
    error ReentrancyGuard();
    error ContractPaused();
    error ContractNotPaused();
    error UntrustedPool();
    error UntrustedInitiator();
    error RouterNotApproved(address router);
    error InvalidMultiHopRoute();
    error SwapFailed(uint256 legIndex);
    error BundleExpired();
    error NonceAlreadyUsed(uint256 nonce);
    error CommitMismatch();
    error ProfitBelow8Bps(uint256 minProfitBps);
    error InsufficientArbitrageProfit(uint256 balance, uint256 requiredTotal);
    error TimelockNotElapsed(uint256 readyAt);
    error TimelockNotQueued();
    error SequencerDown();
    error SequencerGracePeriodNotOver();
    error ZeroAddress();
    error TransferFailed();
    error ApproveFailed();

    // =========================================================================
    // DATA STRUCTURES
    // =========================================================================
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

    // =========================================================================
    // IMMUTABLES & CONSTANTS
    // =========================================================================
    uint256 public constant USER_PAYOUT_BPS = 7500;       // 75.00%
    uint256 public constant PROTOCOL_FEE_BPS = 2500;      // 25.00%
    uint256 public constant BPS_DENOMINATOR = 10000;
    uint256 public constant MIN_PROFIT_BPS = 8;           // 0.08% floor
    uint256 public constant TIMELOCK_DELAY = 24 hours;
    uint256 public constant SEQUENCER_GRACE_PERIOD = 3600;
    bytes32 private constant ERC3156_CALLBACK_SUCCESS = keccak256("ERC3156FlashBorrower.onFlashLoan");

    address public immutable AAVE_POOL;
    address public immutable BALANCER_VAULT;
    address public immutable MAKER_DSS_FLASH;
    address public immutable MORPHO_BLUE;
    address public immutable UNISWAP_V3_FACTORY;
    address public immutable PANCAKE_V3_FACTORY;
    address public immutable SEQUENCER_UPTIME_FEED;

    // =========================================================================
    // STORAGE STATE
    // =========================================================================
    address public owner;
    address public pendingOwner;
    address public protocolFeeRecipient;
    bool public paused;
    uint256 private _locked = 1;

    mapping(address => bool) public approvedRouters;
    mapping(address => bool) public authorizedExecutors;
    mapping(uint256 => bool) public usedNonces;
    mapping(bytes32 => uint256) public queuedActions;

    // =========================================================================
    // EVENTS
    // =========================================================================
    event FlashArbitrageExecuted(
        address indexed beneficiary,
        address indexed token,
        uint256 indexed nonce,
        uint256 loanAmount,
        uint256 netProfit,
        uint256 userPayout,
        uint256 protocolFee
    );
    event RouterUpdated(address indexed router, bool approved);
    event ExecutorUpdated(address indexed executor, bool approved);
    event FeeRecipientUpdated(address indexed oldRecipient, address indexed newRecipient);
    event ActionQueued(bytes32 indexed actionId, uint256 readyAt);
    event ActionCancelled(bytes32 indexed actionId);
    event OwnershipTransferStarted(address indexed previousOwner, address indexed newOwner);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);
    event PausedStateChanged(bool isPaused);
    event StuckTokensRescued(address indexed token, address indexed to, uint256 amount);

    // =========================================================================
    // MODIFIERS
    // =========================================================================
    modifier onlyOwner() {
        if (msg.sender != owner) revert Unauthorized();
        _;
    }

    modifier onlyCallerOrBeneficiary(address beneficiary) {
        if (msg.sender != owner && !authorizedExecutors[msg.sender] && msg.sender != beneficiary) {
            revert Unauthorized();
        }
        _;
    }

    modifier whenNotPaused() {
        if (paused) revert ContractPaused();
        _;
    }

    modifier whenPaused() {
        if (!paused) revert ContractNotPaused();
        _;
    }

    modifier nonReentrant() {
        if (_locked != 1) revert ReentrancyGuard();
        _locked = 2;
        _;
        _locked = 1;
    }

    // =========================================================================
    // CONSTRUCTOR
    // =========================================================================
    constructor(
        address _protocolFeeRecipient,
        address _aavePool,
        address _balancerVault,
        address _makerDssFlash,
        address _morphoBlue,
        address _uniswapV3Factory,
        address _pancakeV3Factory,
        address _sequencerUptimeFeed,
        address[] memory _initialRouters
    ) {
        if (_protocolFeeRecipient == address(0)) revert ZeroAddress();
        owner = msg.sender;
        authorizedExecutors[msg.sender] = true;
        protocolFeeRecipient = _protocolFeeRecipient;

        AAVE_POOL = _aavePool;
        BALANCER_VAULT = _balancerVault;
        MAKER_DSS_FLASH = _makerDssFlash;
        MORPHO_BLUE = _morphoBlue;
        UNISWAP_V3_FACTORY = _uniswapV3Factory;
        PANCAKE_V3_FACTORY = _pancakeV3Factory;
        SEQUENCER_UPTIME_FEED = _sequencerUptimeFeed;

        for (uint256 i = 0; i < _initialRouters.length; i++) {
            address r = _initialRouters[i];
            if (r == address(0)) revert ZeroAddress();
            approvedRouters[r] = true;
            emit RouterUpdated(r, true);
        }
    }

    // =========================================================================
    // INITIATORS (CALLABLE ENTRYPOINTS ACROSS ALL 7 EVM CHAINS)
    // =========================================================================

    function initiateAaveFlashArbitrage(
        address asset,
        uint256 amount,
        SealedArbitrageParams calldata arb
    ) external whenNotPaused onlyCallerOrBeneficiary(arb.beneficiary) {
        if (AAVE_POOL == address(0)) revert UntrustedPool();
        _checkSequencerHealthy();
        IAaveV3Pool(AAVE_POOL).flashLoanSimple(address(this), asset, amount, abi.encode(arb), 0);
    }

    function initiateBalancerFlashArbitrage(
        address token,
        uint256 amount,
        SealedArbitrageParams calldata arb
    ) external whenNotPaused onlyCallerOrBeneficiary(arb.beneficiary) {
        if (BALANCER_VAULT == address(0)) revert UntrustedPool();
        _checkSequencerHealthy();
        address[] memory tokens = new address[](1);
        uint256[] memory amounts = new uint256[](1);
        tokens[0] = token;
        amounts[0] = amount;
        IBalancerVault(BALANCER_VAULT).flashLoan(address(this), tokens, amounts, abi.encode(arb));
    }

    function initiateMakerFlashArbitrage(
        address token,
        uint256 amount,
        SealedArbitrageParams calldata arb
    ) external whenNotPaused onlyCallerOrBeneficiary(arb.beneficiary) {
        if (MAKER_DSS_FLASH == address(0)) revert UntrustedPool();
        _checkSequencerHealthy();
        IERC3156FlashLender(MAKER_DSS_FLASH).flashLoan(address(this), token, amount, abi.encode(arb));
    }

    function initiateMorphoFlashArbitrage(
        address token,
        uint256 amount,
        SealedArbitrageParams calldata arb
    ) external whenNotPaused onlyCallerOrBeneficiary(arb.beneficiary) {
        if (MORPHO_BLUE == address(0)) revert UntrustedPool();
        _checkSequencerHealthy();
        IMorphoBlue(MORPHO_BLUE).flashLoan(token, amount, abi.encode(token, amount, arb));
    }

    function initiateV3FlashArbitrage(
        address v3Pool,
        address borrowedAsset,
        uint256 amount0,
        uint256 amount1,
        SealedArbitrageParams calldata arb
    ) external whenNotPaused onlyCallerOrBeneficiary(arb.beneficiary) {
        if (v3Pool == address(0)) revert UntrustedPool();
        _checkSequencerHealthy();

        IUniswapV3Pool pool = IUniswapV3Pool(v3Pool);
        address t0 = pool.token0();
        address t1 = pool.token1();
        uint24 fee = pool.fee();
        _verifyV3PoolAuthenticity(v3Pool, t0, t1, fee);

        uint256 borrowedAmount = borrowedAsset == t0 ? amount0 : amount1;
        bytes memory payload = abi.encode(t0, t1, fee, borrowedAsset, borrowedAmount, arb);
        pool.flash(address(this), amount0, amount1, payload);
    }

    // =========================================================================
    // FLASH LOAN CALLBACKS (PINNED TO TRUSTED PROTOCOLS ONLY)
    // =========================================================================

    /// @notice Aave V3 Flash Loan Callback
    function executeOperation(
        address asset,
        uint256 amount,
        uint256 premium,
        address initiator,
        bytes calldata params
    ) external override whenNotPaused nonReentrant returns (bool) {
        if (AAVE_POOL == address(0) || msg.sender != AAVE_POOL) revert UntrustedPool();
        if (initiator != address(this)) revert UntrustedInitiator();

        SealedArbitrageParams memory arb = abi.decode(params, (SealedArbitrageParams));
        uint256 totalRepayment = amount + premium;

        _executeVerifiedArbitrage(asset, amount, totalRepayment, arb);
        _forceApproveZero(IERC20(asset), msg.sender, totalRepayment);
        return true;
    }

    /// @notice Balancer V2/V3 Flash Loan Callback (0.00% loan fee)
    function receiveFlashLoan(
        IERC20[] memory tokens,
        uint256[] memory amounts,
        uint256[] memory feeAmounts,
        bytes memory userData
    ) external whenNotPaused nonReentrant {
        if (BALANCER_VAULT == address(0) || msg.sender != BALANCER_VAULT) revert UntrustedPool();
        if (tokens.length == 0 || amounts.length == 0 || feeAmounts.length == 0) {
            revert InvalidMultiHopRoute();
        }

        SealedArbitrageParams memory arb = abi.decode(userData, (SealedArbitrageParams));
        address asset = address(tokens[0]);
        uint256 loanAmount = amounts[0];
        uint256 totalRepayment = loanAmount + feeAmounts[0];

        _executeVerifiedArbitrage(asset, loanAmount, totalRepayment, arb);
        _safeTransfer(tokens[0], msg.sender, totalRepayment);
    }

    /// @notice ERC-3156 / MakerDAO DssFlash Callback
    function onFlashLoan(
        address initiator,
        address token,
        uint256 amount,
        uint256 fee,
        bytes calldata data
    ) external override whenNotPaused nonReentrant returns (bytes32) {
        if (MAKER_DSS_FLASH == address(0) || msg.sender != MAKER_DSS_FLASH) revert UntrustedPool();
        if (initiator != address(this)) revert UntrustedInitiator();

        SealedArbitrageParams memory arb = abi.decode(data, (SealedArbitrageParams));
        uint256 totalRepayment = amount + fee;

        _executeVerifiedArbitrage(token, amount, totalRepayment, arb);
        _forceApproveZero(IERC20(token), msg.sender, totalRepayment);
        return ERC3156_CALLBACK_SUCCESS;
    }

    /// @notice Morpho Blue Zero-Fee Flash Loan Callback
    function onMorphoFlashLoan(uint256 assets, bytes calldata data) external whenNotPaused nonReentrant {
        if (MORPHO_BLUE == address(0) || msg.sender != MORPHO_BLUE) revert UntrustedPool();

        (address token, , SealedArbitrageParams memory arb) = abi.decode(
            data,
            (address, uint256, SealedArbitrageParams)
        );

        _executeVerifiedArbitrage(token, assets, assets, arb);
        _forceApproveZero(IERC20(token), msg.sender, assets);
    }

    /// @notice Uniswap V3 Flash Swap Callback (verifies pool authenticity against Factory)
    function uniswapV3FlashCallback(
        uint256 fee0,
        uint256 fee1,
        bytes calldata data
    ) external whenNotPaused nonReentrant {
        _handleV3FlashCallback(fee0, fee1, data);
    }

    /// @notice PancakeSwap V3 Flash Swap Callback (BNB Smart Chain / Arbitrum / Base / Ethereum)
    function pancakeV3FlashCallback(
        uint256 fee0,
        uint256 fee1,
        bytes calldata data
    ) external whenNotPaused nonReentrant {
        _handleV3FlashCallback(fee0, fee1, data);
    }

    function _handleV3FlashCallback(uint256 fee0, uint256 fee1, bytes calldata data) internal {
        (
            address token0,
            address token1,
            uint24 poolFee,
            address asset,
            uint256 borrowedAmount,
            SealedArbitrageParams memory arb
        ) = abi.decode(data, (address, address, uint24, address, uint256, SealedArbitrageParams));

        _verifyV3PoolAuthenticity(msg.sender, token0, token1, poolFee);

        uint256 flashFee = asset == token0 ? fee0 : fee1;
        uint256 totalRepayment = borrowedAmount + flashFee;

        _executeVerifiedArbitrage(asset, borrowedAmount, totalRepayment, arb);
        _safeTransfer(IERC20(asset), msg.sender, totalRepayment);
    }

    function _verifyV3PoolAuthenticity(
        address callerPool,
        address token0,
        address token1,
        uint24 poolFee
    ) internal view {
        address uniPool = UNISWAP_V3_FACTORY != address(0)
            ? IV3Factory(UNISWAP_V3_FACTORY).getPool(token0, token1, poolFee)
            : address(0);
        address cakePool = PANCAKE_V3_FACTORY != address(0)
            ? IV3Factory(PANCAKE_V3_FACTORY).getPool(token0, token1, poolFee)
            : address(0);

        bool validUni = uniPool != address(0) && callerPool == uniPool;
        bool validCake = cakePool != address(0) && callerPool == cakePool;
        if (!validUni && !validCake) revert UntrustedPool();
    }

    function _checkSequencerHealthy() internal view {
        if (SEQUENCER_UPTIME_FEED == address(0)) return;
        (, int256 answer, uint256 startedAt, , ) = IAggregatorV2V3(SEQUENCER_UPTIME_FEED).latestRoundData();
        // answer == 0 means sequencer is UP
        if (answer != 0) revert SequencerDown();
        if (block.timestamp - startedAt <= SEQUENCER_GRACE_PERIOD) {
            revert SequencerGracePeriodNotOver();
        }
    }

    // =========================================================================
    // CORE ATOMIC MULTI-HOP ARBITRAGE & SEALED COMMIT VERIFIER
    // =========================================================================
    function _executeVerifiedArbitrage(
        address asset,
        uint256 principal,
        uint256 totalRepayment,
        SealedArbitrageParams memory arb
    ) internal {
        if (arb.beneficiary == address(0)) revert ZeroAddress();
        if (block.timestamp > arb.deadline) revert BundleExpired();
        if (usedNonces[arb.nonce]) revert NonceAlreadyUsed(arb.nonce);
        if (arb.minProfitBps < MIN_PROFIT_BPS) revert ProfitBelow8Bps(arb.minProfitBps);
        if (arb.legs.length < 2 || arb.legs.length > 6) revert InvalidMultiHopRoute();

        bytes32 computedCommit = keccak256(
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

        // Consume nonce strictly before external swap calls
        usedNonces[arb.nonce] = true;

        // Execute verified multi-hop swaps with explicit router allowlist & zero-reset approvals
        for (uint256 i = 0; i < arb.legs.length; i++) {
            SwapLeg memory leg = arb.legs[i];
            if (!approvedRouters[leg.router]) revert RouterNotApproved(leg.router);

            IERC20 hopToken = IERC20(leg.tokenIn);
            uint256 spendCap = leg.maxSpend == 0
                ? hopToken.balanceOf(address(this))
                : leg.maxSpend;

            _forceApproveZero(hopToken, leg.router, spendCap);

            (bool ok, ) = leg.router.call(leg.callData);
            if (!ok) revert SwapFailed(i);

            _forceApproveZero(hopToken, leg.router, 0);
        }

        // Verify post-swap balance satisfies Principal + Loan Fee + >=8 bps Minimum Net Profit
        uint256 currentBalance = IERC20(asset).balanceOf(address(this));
        uint256 bpsProfitFloor = (principal * arb.minProfitBps) / BPS_DENOMINATOR;
        uint256 requiredProfit = arb.minProfitAmount > bpsProfitFloor
            ? arb.minProfitAmount
            : bpsProfitFloor;
        uint256 requiredTotal = totalRepayment + requiredProfit;

        if (currentBalance < requiredTotal) {
            revert InsufficientArbitrageProfit(currentBalance, requiredTotal);
        }

        uint256 netProfit = currentBalance - totalRepayment;
        uint256 userPayout = (netProfit * USER_PAYOUT_BPS) / BPS_DENOMINATOR;
        uint256 protocolFee = netProfit - userPayout;

        if (userPayout > 0) {
            _safeTransfer(IERC20(asset), arb.beneficiary, userPayout);
        }
        if (protocolFee > 0) {
            _safeTransfer(IERC20(asset), protocolFeeRecipient, protocolFee);
        }

        emit FlashArbitrageExecuted(
            arb.beneficiary,
            asset,
            arb.nonce,
            principal,
            netProfit,
            userPayout,
            protocolFee
        );
    }

    // =========================================================================
    // HELPER: COMPUTE EXPECTED COMMIT HASH OFF-CHAIN OR ON-CHAIN
    // =========================================================================
    function computeBundleCommit(
        address beneficiary,
        uint256 nonce,
        uint256 deadline,
        uint256 minProfitBps,
        uint256 minProfitAmount,
        bytes32 bundleSalt,
        uint256 legCount
    ) external view returns (bytes32) {
        return keccak256(
            abi.encode(
                block.chainid,
                address(this),
                beneficiary,
                nonce,
                deadline,
                minProfitBps,
                minProfitAmount,
                bundleSalt,
                legCount
            )
        );
    }

    // =========================================================================
    // 24-HOUR TIMELOCK GOVERNANCE & OWNABLE2STEP + CIRCUIT BREAKER
    // =========================================================================
    function queueRouterUpdate(address router, bool approved) external onlyOwner returns (bytes32 actionId) {
        if (router == address(0)) revert ZeroAddress();
        actionId = keccak256(abi.encode("SET_ROUTER", router, approved));
        uint256 readyAt = block.timestamp + TIMELOCK_DELAY;
        queuedActions[actionId] = readyAt;
        emit ActionQueued(actionId, readyAt);
    }

    function executeRouterUpdate(address router, bool approved) external onlyOwner {
        bytes32 actionId = keccak256(abi.encode("SET_ROUTER", router, approved));
        uint256 readyAt = queuedActions[actionId];
        if (readyAt == 0) revert TimelockNotQueued();
        if (block.timestamp < readyAt) revert TimelockNotElapsed(readyAt);
        delete queuedActions[actionId];
        approvedRouters[router] = approved;
        emit RouterUpdated(router, approved);
    }

    function queueExecutorUpdate(address executor, bool approved) external onlyOwner returns (bytes32 actionId) {
        if (executor == address(0)) revert ZeroAddress();
        actionId = keccak256(abi.encode("SET_EXECUTOR", executor, approved));
        uint256 readyAt = block.timestamp + TIMELOCK_DELAY;
        queuedActions[actionId] = readyAt;
        emit ActionQueued(actionId, readyAt);
    }

    function executeExecutorUpdate(address executor, bool approved) external onlyOwner {
        bytes32 actionId = keccak256(abi.encode("SET_EXECUTOR", executor, approved));
        uint256 readyAt = queuedActions[actionId];
        if (readyAt == 0) revert TimelockNotQueued();
        if (block.timestamp < readyAt) revert TimelockNotElapsed(readyAt);
        delete queuedActions[actionId];
        authorizedExecutors[executor] = approved;
        emit ExecutorUpdated(executor, approved);
    }

    function queueFeeRecipientUpdate(address newRecipient) external onlyOwner returns (bytes32 actionId) {
        if (newRecipient == address(0)) revert ZeroAddress();
        actionId = keccak256(abi.encode("SET_FEE_RECIPIENT", newRecipient));
        uint256 readyAt = block.timestamp + TIMELOCK_DELAY;
        queuedActions[actionId] = readyAt;
        emit ActionQueued(actionId, readyAt);
    }

    function executeFeeRecipientUpdate(address newRecipient) external onlyOwner {
        if (newRecipient == address(0)) revert ZeroAddress();
        bytes32 actionId = keccak256(abi.encode("SET_FEE_RECIPIENT", newRecipient));
        uint256 readyAt = queuedActions[actionId];
        if (readyAt == 0) revert TimelockNotQueued();
        if (block.timestamp < readyAt) revert TimelockNotElapsed(readyAt);
        delete queuedActions[actionId];
        address old = protocolFeeRecipient;
        protocolFeeRecipient = newRecipient;
        emit FeeRecipientUpdated(old, newRecipient);
    }

    function cancelQueuedAction(bytes32 actionId) external onlyOwner {
        if (queuedActions[actionId] == 0) revert TimelockNotQueued();
        delete queuedActions[actionId];
        emit ActionCancelled(actionId);
    }

    function pause() external onlyOwner {
        paused = true;
        emit PausedStateChanged(true);
    }

    function unpause() external onlyOwner {
        paused = false;
        emit PausedStateChanged(false);
    }

    function transferOwnership(address newOwner) external onlyOwner {
        if (newOwner == address(0)) revert ZeroAddress();
        pendingOwner = newOwner;
        emit OwnershipTransferStarted(owner, newOwner);
    }

    function acceptOwnership() external {
        if (msg.sender != pendingOwner) revert PendingOwnerRequired();
        address prev = owner;
        owner = msg.sender;
        pendingOwner = address(0);
        emit OwnershipTransferred(prev, owner);
    }

    function rescueStuckToken(address token, address to, uint256 amount)
        external
        onlyOwner
        whenPaused
        nonReentrant
    {
        if (to == address(0)) revert ZeroAddress();
        if (token == address(0)) {
            (bool ok, ) = payable(to).call{value: amount}("");
            if (!ok) revert TransferFailed();
        } else {
            _safeTransfer(IERC20(token), to, amount);
        }
        emit StuckTokensRescued(token, to, amount);
    }

    // =========================================================================
    // SAFE ERC20 INTERNAL HELPERS (ZERO-RESET FOR USDT COMPATIBILITY)
    // =========================================================================
    function _safeTransfer(IERC20 token, address to, uint256 amount) internal {
        (bool ok, bytes memory ret) = address(token).call(
            abi.encodeWithSelector(IERC20.transfer.selector, to, amount)
        );
        if (!ok || (ret.length > 0 && !abi.decode(ret, (bool)))) revert TransferFailed();
    }

    function _forceApproveZero(IERC20 token, address spender, uint256 amount) internal {
        uint256 currentAllowance = token.allowance(address(this), spender);
        if (currentAllowance != 0) {
            (bool resetOk, bytes memory resetRet) = address(token).call(
                abi.encodeWithSelector(IERC20.approve.selector, spender, 0)
            );
            if (!resetOk || (resetRet.length > 0 && !abi.decode(resetRet, (bool)))) {
                revert ApproveFailed();
            }
        }
        if (amount > 0) {
            (bool ok, bytes memory ret) = address(token).call(
                abi.encodeWithSelector(IERC20.approve.selector, spender, amount)
            );
            if (!ok || (ret.length > 0 && !abi.decode(ret, (bool)))) {
                revert ApproveFailed();
            }
        }
    }

    receive() external payable {}
}
