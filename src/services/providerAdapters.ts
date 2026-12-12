import {
  FlashLoanProviderId,
  FlashLoanProviderAdapter,
  CombinedProviderLoanPlan,
  NetworkId,
  SyndicatedFlashLoanLeg,
  MIN_UNIT_TRADE_SIZE_USD,
  MIN_PROFIT_TARGET_PERCENT,
  MIN_PROFIT_TARGET_USD,
} from '../types';

export const FLASH_LOAN_PROVIDER_ADAPTERS: Record<FlashLoanProviderId, FlashLoanProviderAdapter> = {
  balancer_vault: {
    id: 'balancer_vault',
    name: 'Balancer V2 Vault Adapter',
    protocol: 'Balancer V2',
    adapterContract: '0xBA12222222228d8Ba445958a75a0704d566BF2C8',
    feeBps: 0,
    feePercent: 0.0,
    maxLiquidityUsd: 125000000,
    availableLiquidityUsd: 84000000,
    supportedChains: ['ethereum', 'arbitrum', 'optimism', 'polygon', 'base', 'avalanche'],
    isCompatibleWithMultiBorrow: true,
    repaymentCallback: 'receiveFlashLoan(IERC20[],uint256[],uint256[],bytes)',
  },
  maker_dss_flash: {
    id: 'maker_dss_flash',
    name: 'MakerDAO DSS Flash Mint Adapter',
    protocol: 'MakerDAO',
    adapterContract: '0x60744434d6339a6B27d73d9Eda62b6F66a0a04FA',
    feeBps: 0,
    feePercent: 0.0,
    maxLiquidityUsd: 500000000,
    availableLiquidityUsd: 250000000,
    supportedChains: ['ethereum'],
    isCompatibleWithMultiBorrow: true,
    repaymentCallback: 'onFlashLoan(address,address,uint256,uint256,bytes)',
  },
  morpho_blue: {
    id: 'morpho_blue',
    name: 'Morpho Blue Flash Adapter',
    protocol: 'Morpho Blue',
    adapterContract: '0xBBBBBbbBBb9cC5e90e3b3Af64bdAF62C37EEFFCb',
    feeBps: 0,
    feePercent: 0.0,
    maxLiquidityUsd: 95000000,
    availableLiquidityUsd: 62000000,
    supportedChains: ['ethereum', 'base'],
    isCompatibleWithMultiBorrow: true,
    repaymentCallback: 'onMorphoFlashLoan(uint256,bytes)',
  },
  euler_v2: {
    id: 'euler_v2',
    name: 'Euler V2 Vault Adapter',
    protocol: 'Euler V2',
    adapterContract: '0x27182842E0F9f538e12d46e96C9B02FE89669642',
    feeBps: 0,
    feePercent: 0.0,
    maxLiquidityUsd: 65000000,
    availableLiquidityUsd: 41000000,
    supportedChains: ['ethereum', 'arbitrum', 'optimism', 'base'],
    isCompatibleWithMultiBorrow: true,
    repaymentCallback: 'onEulerFlashLoan(bytes)',
  },
  aave_v3: {
    id: 'aave_v3',
    name: 'Aave V3 Pool Adapter',
    protocol: 'Aave V3',
    adapterContract: '0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2',
    feeBps: 5, // 0.05% on L2s, 0.09% on L1
    feePercent: 0.05,
    maxLiquidityUsd: 420000000,
    availableLiquidityUsd: 195000000,
    supportedChains: ['ethereum', 'arbitrum', 'optimism', 'polygon', 'avalanche', 'base', 'bsc'],
    isCompatibleWithMultiBorrow: true,
    repaymentCallback: 'executeOperation(address[],uint256[],uint256[],address,bytes)',
  },
  uniswap_v3: {
    id: 'uniswap_v3',
    name: 'Uniswap V3 Flash Swap Callback Adapter',
    protocol: 'Uniswap V3',
    adapterContract: '0x1F98431c8aD98523631AE4a59f267346ea31F984',
    feeBps: 5, // pool specific: 5 bps to 30 bps
    feePercent: 0.05,
    maxLiquidityUsd: 180000000,
    availableLiquidityUsd: 92000000,
    supportedChains: ['ethereum', 'arbitrum', 'optimism', 'polygon', 'base', 'bsc'],
    isCompatibleWithMultiBorrow: true,
    repaymentCallback: 'uniswapV3FlashCallback(uint256,uint256,bytes)',
  },
  pancakeswap_v3: {
    id: 'pancakeswap_v3',
    name: 'PancakeSwap V3 Flash Adapter',
    protocol: 'PancakeSwap V3',
    adapterContract: '0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865',
    feeBps: 5,
    feePercent: 0.05,
    maxLiquidityUsd: 75000000,
    availableLiquidityUsd: 45000000,
    supportedChains: ['bsc', 'ethereum', 'arbitrum', 'base'],
    isCompatibleWithMultiBorrow: true,
    repaymentCallback: 'pancakeV3FlashCallback(uint256,uint256,bytes)',
  },
  radiant_capital: {
    id: 'radiant_capital',
    name: 'Radiant V2 Lending Adapter',
    protocol: 'Radiant Capital',
    adapterContract: '0x2032b9A8e9F7e76768CA1270E8333035666b3333',
    feeBps: 9,
    feePercent: 0.09,
    maxLiquidityUsd: 35000000,
    availableLiquidityUsd: 18000000,
    supportedChains: ['arbitrum', 'bsc', 'ethereum'],
    isCompatibleWithMultiBorrow: true,
    repaymentCallback: 'executeOperation(address[],uint256[],uint256[],address,bytes)',
  },
};

/**
 * Multi-Provider Flash Loan Router & Sizing Planner
 * Enforces the $25,000 per-trade/blockchain floor and 0.8% ($200+) profit target.
 * Combines zero-fee and low-fee providers where compatible, tracking each provider loan separately.
 */
export class ProviderAdaptersManager {
  private adapters = FLASH_LOAN_PROVIDER_ADAPTERS;

  public getAdapter(id: FlashLoanProviderId): FlashLoanProviderAdapter {
    return this.adapters[id] || this.adapters.balancer_vault;
  }

  public getSupportedAdaptersForChain(chain: NetworkId): FlashLoanProviderAdapter[] {
    return Object.values(this.adapters).filter((a) => a.supportedChains.includes(chain));
  }

  /**
   * Plans flash loan borrowing across single or multiple providers for a unit trade.
   * Enforces:
   * 1. Total borrowed >= $25,000 per trade/blockchain (rounds up to meet floor if needed).
   * 2. Separately tracks each provider loan leg, fee, and repayment rules.
   * 3. Calculates expected net profit and verifies compliance with 0.8% ($200 on $25k).
   */
  public planUnitTradeBorrow(
    requestedBorrowUsd: number,
    token: string,
    networkId: NetworkId,
    grossProfitUsd: number,
    estimatedGasUsd: number,
    slippageUsd: number,
    forceMultiProvider = false
  ): CombinedProviderLoanPlan {
    // 1. Enforce $25,000 minimum unit trade size floor (Round up if below)
    const effectiveBorrowUsd = Math.max(MIN_UNIT_TRADE_SIZE_USD, requestedBorrowUsd);

    const availableAdapters = this.getSupportedAdaptersForChain(networkId);
    // Sort adapters: prefer zero-fee providers first (feeBps ascending)
    const sorted = [...availableAdapters].sort((a, b) => a.feeBps - b.feeBps);

    const legs: SyndicatedFlashLoanLeg[] = [];

    if (forceMultiProvider || effectiveBorrowUsd >= 75000 || networkId === 'ethereum') {
      // Combine 2 to 3 compatible providers (e.g. MakerDAO + Balancer or Balancer + Aave)
      const primary = sorted[0] || this.adapters.balancer_vault;
      const secondary = sorted[1] || this.adapters.aave_v3;

      const leg1Amount = Math.round(effectiveBorrowUsd * 0.55);
      const leg2Amount = effectiveBorrowUsd - leg1Amount;

      const fee1Usd = (leg1Amount * primary.feeBps) / 10000;
      const fee2Usd = (leg2Amount * secondary.feeBps) / 10000;

      legs.push({
        provider: primary.id,
        providerName: primary.name,
        amountUsd: leg1Amount,
        feePercent: primary.feePercent,
        feeUsd: Number(fee1Usd.toFixed(2)),
        token,
      });

      legs.push({
        provider: secondary.id,
        providerName: secondary.name,
        amountUsd: leg2Amount,
        feePercent: secondary.feePercent,
        feeUsd: Number(fee2Usd.toFixed(2)),
        token,
      });
    } else {
      // Single optimal zero-fee or lowest-fee provider
      const selected = sorted[0] || this.adapters.balancer_vault;
      const feeUsd = (effectiveBorrowUsd * selected.feeBps) / 10000;

      legs.push({
        provider: selected.id,
        providerName: selected.name,
        amountUsd: effectiveBorrowUsd,
        feePercent: selected.feePercent,
        feeUsd: Number(feeUsd.toFixed(2)),
        token,
      });
    }

    const totalBorrowed = legs.reduce((acc, l) => acc + l.amountUsd, 0);
    const totalLoanFees = legs.reduce((acc, l) => acc + l.feeUsd, 0);
    const blendedBps = totalBorrowed > 0 ? (totalLoanFees / totalBorrowed) * 10000 : 0;

    const netProfitUsd = grossProfitUsd - totalLoanFees - estimatedGasUsd - slippageUsd;
    const profitPct = totalBorrowed > 0 ? (netProfitUsd / totalBorrowed) * 100 : 0;

    const unitTradeCompliant = totalBorrowed >= MIN_UNIT_TRADE_SIZE_USD;
    const profitTargetCompliant = profitPct >= MIN_PROFIT_TARGET_PERCENT && netProfitUsd >= MIN_PROFIT_TARGET_USD;

    return {
      totalBorrowedUsd: totalBorrowed,
      unitTradeCompliant,
      profitTargetCompliant,
      expectedNetProfitUsd: Number(netProfitUsd.toFixed(2)),
      expectedProfitPct: Number(profitPct.toFixed(2)),
      providersUsed: legs,
      aggregateFlashLoanFeeUsd: Number(totalLoanFees.toFixed(2)),
      blendedFlashFeeBps: Number(blendedBps.toFixed(2)),
    };
  }
}

export const providerAdapters = new ProviderAdaptersManager();
