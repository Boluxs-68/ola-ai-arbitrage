// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import "forge-std/Script.sol";
import "./BoluxsFlashArbitrageEngineV5.sol";
import "./ChainDeployConfigs.sol";

/**
 * @title DeployAllChainsV5
 * @notice Deterministic CREATE2 deployment script for BoluxsFlashArbitrageEngineV5
 *         across ALL 7 supported EVM blockchains simultaneously:
 *           Ethereum (1), Arbitrum (42161), Optimism (10), Base (8453),
 *           Polygon (137), Avalanche (43114), BNB Smart Chain (56).
 *
 * Usage (via private builder RPCs only — NEVER public mempools):
 *   forge script DeployAllChainsV5.s.sol:DeployAllChainsV5 \
 *     --rpc-url "$PRIVATE_BUILDER_RPC" --broadcast --verify
 */
contract DeployAllChainsV5 is Script {
    bytes32 public constant CREATE2_SALT = keccak256("BOLUXS_FLASH_ARB_ENGINE_V5_ALL_CHAINS");

    function run() external returns (BoluxsFlashArbitrageEngineV5 deployed) {
        address protocolFeeRecipient = vm.envAddress("PROTOCOL_FEE_RECIPIENT");
        address multisigOwner = vm.envOr("MULTISIG_SAFE_OWNER", address(0));
        uint256 deployerPrivateKey = vm.envUint("DEPLOYER_PRIVATE_KEY");
        uint256 minProfitBpsGlobal = vm.envOr("MIN_PROFIT_BPS_GLOBAL", uint256(8));

        require(protocolFeeRecipient != address(0), "ZERO_PROTOCOL_FEE_RECIPIENT");
        require(minProfitBpsGlobal >= 8, "MIN_PROFIT_FLOOR_BELOW_8_BPS");

        ChainDeployConfigs.ChainParams memory cfg = ChainDeployConfigs.getParams(block.chainid);

        vm.startBroadcast(deployerPrivateKey);

        deployed = new BoluxsFlashArbitrageEngineV5{salt: CREATE2_SALT}(
            cfg.aavePool,
            cfg.balancerVault,
            cfg.makerDssFlash,
            cfg.morphoBlue,
            cfg.uniswapV3Factory,
            cfg.pancakeV3Factory,
            cfg.sequencerUptimeFeed,
            protocolFeeRecipient,
            minProfitBpsGlobal,
            cfg.initialRouters
        );

        if (multisigOwner != address(0)) {
            deployed.transferOwnership(multisigOwner);
        }

        vm.stopBroadcast();

        console2.log("=========================================================");
        console2.log("Deployed BoluxsFlashArbitrageEngineV5");
        console2.log("Chain:", cfg.chainName);
        console2.log("Chain ID:", block.chainid);
        console2.log("Contract Address:", address(deployed));
        console2.log("Protocol Fee Recipient:", protocolFeeRecipient);
        console2.log("Global Min Profit BPS:", minProfitBpsGlobal);
        console2.log("Initial Routers Seeded:", cfg.initialRouters.length);
        console2.log("=========================================================");
    }
}
