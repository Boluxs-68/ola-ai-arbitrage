// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import "./BoluxsFlashArbitrageEngineV4.sol";
import "./ChainDeployConfigs.sol";

/**
 * @title DeployAllChainsV4
 * @notice Foundry multi-chain deployment script. Automatically detects block.chainid
 *         and configures canonical pools, routers, and L2 sequencer feeds for all 7 EVM networks.
 *
 * Usage (Strictly via Private MEV Builder RPCs — never public mempool):
 *   forge script contracts/evm/DeployAllChainsV4.s.sol:DeployAllChainsV4 --rpc-url <PRIVATE_BUILDER_RPC> --broadcast --verify --slow
 */
interface VmSafe {
    function envUint(string calldata name) external returns (uint256 value);
    function envAddress(string calldata name) external returns (address value);
    function startBroadcast(uint256 privateKey) external;
    function stopBroadcast() external;
}

contract DeployAllChainsV4 {
    VmSafe constant vm = VmSafe(address(uint160(uint256(keccak256("hevm cheat code")))));
    bytes32 constant DEPLOY_SALT = keccak256("BOLUXS_FLASH_ARBITRAGE_V4_PROD");

    function run() external returns (BoluxsFlashArbitrageEngineV4 engine) {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address protocolFeeWallet = vm.envAddress("PROTOCOL_FEE_WALLET");
        require(protocolFeeWallet != address(0), "PROTOCOL_FEE_WALLET_ZERO");

        ChainDeployConfigs.ChainParams memory cfg = ChainDeployConfigs.getParams(block.chainid);

        vm.startBroadcast(deployerPrivateKey);

        engine = new BoluxsFlashArbitrageEngineV4{salt: DEPLOY_SALT}(
            protocolFeeWallet,
            cfg.aavePool,
            cfg.balancerVault,
            cfg.makerDssFlash,
            cfg.morphoBlue,
            cfg.uniswapV3Factory,
            cfg.pancakeV3Factory,
            cfg.sequencerUptimeFeed,
            cfg.initialRouters
        );

        vm.stopBroadcast();
    }
}
