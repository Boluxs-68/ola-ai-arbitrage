// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import "./BoluxsFlashArbitrageEngineV4.sol";

/**
 * @title ChainDeployConfigs
 * @notice Canonical Mainnet Pool, Factory, L2 Sequencer Feed & Router Registry for all 7 EVM Blockchains
 */
library ChainDeployConfigs {
    struct ChainParams {
        string chainName;
        address aavePool;
        address balancerVault;
        address makerDssFlash;
        address morphoBlue;
        address uniswapV3Factory;
        address pancakeV3Factory;
        address sequencerUptimeFeed;
        address[] initialRouters;
    }

    function getParams(uint256 chainId) internal pure returns (ChainParams memory cfg) {
        if (chainId == 1) {
            // Ethereum Mainnet
            cfg.chainName = "Ethereum Mainnet";
            cfg.aavePool = 0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2;
            cfg.balancerVault = 0xBA12222222228d8Ba445958a75a0704d566BF2C8;
            cfg.makerDssFlash = 0x1EB4CF3A948E7D72A198fe073cCb8C7a948cD853;
            cfg.morphoBlue = 0xBBBBBbbBBb9cC5e90e3b3Af64bdAF66C3799C285;
            cfg.uniswapV3Factory = 0x1F98431c8aD98523631AE4a59f267346ea31F984;
            cfg.pancakeV3Factory = 0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865;
            cfg.sequencerUptimeFeed = address(0);
            cfg.initialRouters = new address[](3);
            cfg.initialRouters[0] = 0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45; // Uniswap SwapRouter02
            cfg.initialRouters[1] = 0xDEF171Fe48CF0115B1d80b88dc8eAB59176FEe57; // ParaSwap Augustus v5
            cfg.initialRouters[2] = 0x6131B5fae19EA4f9D964eAc0408E4408b66337b5; // KyberSwap MetaAggregationRouterV2
            return cfg;
        }
        if (chainId == 42161) {
            // Arbitrum One
            cfg.chainName = "Arbitrum One";
            cfg.aavePool = 0x794a61358D6845594F94dc1DB02A252b5b4814aD;
            cfg.balancerVault = 0xBA12222222228d8Ba445958a75a0704d566BF2C8;
            cfg.makerDssFlash = address(0);
            cfg.morphoBlue = address(0);
            cfg.uniswapV3Factory = 0x1F98431c8aD98523631AE4a59f267346ea31F984;
            cfg.pancakeV3Factory = 0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865;
            cfg.sequencerUptimeFeed = 0xFdB631F5EE196F0ed6FAa767959853A9F217697D;
            cfg.initialRouters = new address[](4);
            cfg.initialRouters[0] = 0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45; // Uniswap SwapRouter02
            cfg.initialRouters[1] = 0xc873fEcbd354f5A56E00E710B90EF4201db2448d; // Camelot Router
            cfg.initialRouters[2] = 0xDEF171Fe48CF0115B1d80b88dc8eAB59176FEe57; // ParaSwap Augustus v5
            cfg.initialRouters[3] = 0x6131B5fae19EA4f9D964eAc0408E4408b66337b5; // KyberSwap MetaAggregationRouterV2
            return cfg;
        }
        if (chainId == 10) {
            // OP Mainnet
            cfg.chainName = "OP Mainnet";
            cfg.aavePool = 0x794a61358D6845594F94dc1DB02A252b5b4814aD;
            cfg.balancerVault = 0xBA12222222228d8Ba445958a75a0704d566BF2C8;
            cfg.makerDssFlash = address(0);
            cfg.morphoBlue = address(0);
            cfg.uniswapV3Factory = 0x1F98431c8aD98523631AE4a59f267346ea31F984;
            cfg.pancakeV3Factory = address(0);
            cfg.sequencerUptimeFeed = 0x371EAD81c9102C9BF4874A9075FFFf170F2Ee389;
            cfg.initialRouters = new address[](4);
            cfg.initialRouters[0] = 0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45; // Uniswap SwapRouter02
            cfg.initialRouters[1] = 0xa062aE8A9c5e11aaA026fc2670B0D65cCc8B2858; // Velodrome V2 Router
            cfg.initialRouters[2] = 0xDEF171Fe48CF0115B1d80b88dc8eAB59176FEe57; // ParaSwap Augustus v5
            cfg.initialRouters[3] = 0x6131B5fae19EA4f9D964eAc0408E4408b66337b5; // KyberSwap MetaAggregationRouterV2
            return cfg;
        }
        if (chainId == 8453) {
            // Base Network
            cfg.chainName = "Base Network";
            cfg.aavePool = 0xA238Dd80C259a72e81d7e4664a9801593F98d1c5;
            cfg.balancerVault = 0xBA12222222228d8Ba445958a75a0704d566BF2C8;
            cfg.makerDssFlash = address(0);
            cfg.morphoBlue = 0xBBBBBbbBBb9cC5e90e3b3Af64bdAF66C3799C285;
            cfg.uniswapV3Factory = 0x33128a8fC17869897dcE68Ed026d694621f6FDfD;
            cfg.pancakeV3Factory = 0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865;
            cfg.sequencerUptimeFeed = 0xBCF85224fc075639Fa455a71cF4A9B486C20d130;
            cfg.initialRouters = new address[](4);
            cfg.initialRouters[0] = 0x2626664c2603336E57B271c5C0b26F421741e481; // Uniswap SwapRouter02 Base
            cfg.initialRouters[1] = 0xcF77a3Ba9A5CA399B7c97c74d54e5b1Beb874E43; // Aerodrome Router
            cfg.initialRouters[2] = 0xDEF171Fe48CF0115B1d80b88dc8eAB59176FEe57; // ParaSwap Augustus v5
            cfg.initialRouters[3] = 0x6131B5fae19EA4f9D964eAc0408E4408b66337b5; // KyberSwap MetaAggregationRouterV2
            return cfg;
        }
        if (chainId == 137) {
            // Polygon PoS
            cfg.chainName = "Polygon PoS";
            cfg.aavePool = 0x794a61358D6845594F94dc1DB02A252b5b4814aD;
            cfg.balancerVault = 0xBA12222222228d8Ba445958a75a0704d566BF2C8;
            cfg.makerDssFlash = address(0);
            cfg.morphoBlue = address(0);
            cfg.uniswapV3Factory = 0x1F98431c8aD98523631AE4a59f267346ea31F984;
            cfg.pancakeV3Factory = address(0);
            cfg.sequencerUptimeFeed = address(0);
            cfg.initialRouters = new address[](4);
            cfg.initialRouters[0] = 0x68b3465833fb72A70ecDF485E0e4C7bD8665Fc45; // Uniswap SwapRouter02
            cfg.initialRouters[1] = 0xf5b509bB0909a69B1c207E495f687a596C168E12; // QuickSwap V3 Algebra Router
            cfg.initialRouters[2] = 0xDEF171Fe48CF0115B1d80b88dc8eAB59176FEe57; // ParaSwap Augustus v5
            cfg.initialRouters[3] = 0x6131B5fae19EA4f9D964eAc0408E4408b66337b5; // KyberSwap MetaAggregationRouterV2
            return cfg;
        }
        if (chainId == 43114) {
            // Avalanche C-Chain
            cfg.chainName = "Avalanche C-Chain";
            cfg.aavePool = 0x794a61358D6845594F94dc1DB02A252b5b4814aD;
            cfg.balancerVault = address(0);
            cfg.makerDssFlash = address(0);
            cfg.morphoBlue = address(0);
            cfg.uniswapV3Factory = 0x740b1c1de25031C31FF4fC9A62f554A55cdC1baD;
            cfg.pancakeV3Factory = address(0);
            cfg.sequencerUptimeFeed = address(0);
            cfg.initialRouters = new address[](3);
            cfg.initialRouters[0] = 0xb4315e873dBcf96Ffd0acd8EA43f689D8c20fB30; // Trader Joe LB V2.1 Router
            cfg.initialRouters[1] = 0xDEF171Fe48CF0115B1d80b88dc8eAB59176FEe57; // ParaSwap Augustus v5
            cfg.initialRouters[2] = 0x6131B5fae19EA4f9D964eAc0408E4408b66337b5; // KyberSwap MetaAggregationRouterV2
            return cfg;
        }
        if (chainId == 56) {
            // BNB Smart Chain
            cfg.chainName = "BNB Smart Chain";
            cfg.aavePool = 0x6807dc923806fE8Fd134338EABCA509979a7e0cB;
            cfg.balancerVault = address(0);
            cfg.makerDssFlash = address(0);
            cfg.morphoBlue = address(0);
            cfg.uniswapV3Factory = 0xdB1d10011AD0Ff90774D0C6Bb92e5C5c8b4461F7;
            cfg.pancakeV3Factory = 0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865;
            cfg.sequencerUptimeFeed = address(0);
            cfg.initialRouters = new address[](3);
            cfg.initialRouters[0] = 0x13f4EA83D0bd40E75C8222255bc855a974568Dd4; // PancakeSwap V3 SmartRouter
            cfg.initialRouters[1] = 0xDEF171Fe48CF0115B1d80b88dc8eAB59176FEe57; // ParaSwap Augustus v5
            cfg.initialRouters[2] = 0x6131B5fae19EA4f9D964eAc0408E4408b66337b5; // KyberSwap MetaAggregationRouterV2
            return cfg;
        }
        revert("UNSUPPORTED_EVM_CHAIN_ID");
    }
}
