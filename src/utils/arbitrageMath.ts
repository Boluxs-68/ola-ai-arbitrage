import { FlashLoanProviderId, NetworkId, SwapRouteStep } from '../types';

export const MIN_TRADE_SIZE_USD = 25000;
export const ADMIN_FEE_RATE = 0.25;
export const USER_PAYOUT_RATE = 0.75;

export interface ArbitrageCalculationResult {
  grossProfitUsd: number;
  loanFeeUsd: number;
  dexFeesUsd: number;
  gasCostUsd: number;
  netProfitUsd: number;
  userPayoutUsd: number;
  adminFeeUsd: number;
  roiPercent: number;
  isProfitable: boolean;
  revertConditionMet: boolean;
}

export function calculateLoanFee(
  provider: FlashLoanProviderId,
  loanAmountUsd: number,
  customBps?: number
): number {
  if (
    provider === 'balancer_vault' ||
    provider === 'maker_dss_flash' ||
    provider === 'morpho_blue' ||
    provider === 'euler_v2'
  ) {
    return 0; // Zero-fee flash loan protocols
  }
  if (provider === 'aave_v3' || provider === 'uniswap_v3' || provider === 'pancakeswap_v3') {
    return loanAmountUsd * (customBps ? customBps / 10000 : 0.0005); // 0.05%
  }
  if (provider === 'radiant_capital') {
    return loanAmountUsd * (customBps ? customBps / 10000 : 0.0009); // 0.09%
  }
  return loanAmountUsd * (customBps ? customBps / 10000 : 0.0005);
}

export function calculateRouteProfitability(params: {
  loanAmountUsd: number;
  provider: FlashLoanProviderId;
  route: SwapRouteStep[];
  gasPriceGwei: number;
  nativeTokenPriceUsd: number;
  networkId: NetworkId;
}): ArbitrageCalculationResult {
  const { loanAmountUsd, provider, route, gasPriceGwei, nativeTokenPriceUsd, networkId } = params;

  // 1. Flash loan premium
  const loanFeeUsd = calculateLoanFee(provider, loanAmountUsd);

  // 2. DEX swap fees and price impacts across route
  let currentAmountUsd = loanAmountUsd;
  let totalDexFeesUsd = 0;
  let totalGasUnits = 240000; // Base flash-loan execution contract gas

  for (const step of route) {
    const feeRate = (step.poolFeePercent ?? 0.3) / 100;
    const stepDexFee = currentAmountUsd * feeRate;
    totalDexFeesUsd += stepDexFee;

    // Price impact slippage
    const priceImpactFactor = 1 - (step.priceImpactPercent / 100);
    const amountAfterFeeAndImpact = (currentAmountUsd - stepDexFee) * priceImpactFactor;

    // Price multiplier from swap action
    if (step.amountOut && step.amountIn) {
      const stepGainRatio = step.amountOut / step.amountIn;
      currentAmountUsd = amountAfterFeeAndImpact * stepGainRatio;
    } else {
      currentAmountUsd = amountAfterFeeAndImpact;
    }

    totalGasUnits += step.gasEstimated || 85000;
  }

  // 3. Compute Gross Profit (Value returned - initial principal)
  const grossProfitUsd = Math.max(0, currentAmountUsd - loanAmountUsd);

  // 4. Gas Cost in USD
  // Layer 2 networks (Arbitrum, Base, Optimism) have lower execution costs + small L1 calldata fee
  let networkGasMultiplier = 1.0;
  if (networkId === 'arbitrum' || networkId === 'base' || networkId === 'optimism') {
    networkGasMultiplier = 0.05;
  } else if (networkId === 'polygon') {
    networkGasMultiplier = 0.15;
  } else if (networkId === 'bsc') {
    networkGasMultiplier = 0.20;
  }

  const gasCostEth = (totalGasUnits * gasPriceGwei * 1e-9) * networkGasMultiplier;
  const gasCostUsd = gasCostEth * nativeTokenPriceUsd;

  // 5. Net Profit after all overheads
  const totalDeductions = loanFeeUsd + totalDexFeesUsd + gasCostUsd;
  const rawNetProfit = grossProfitUsd - totalDeductions;
  const netProfitUsd = Math.max(0, rawNetProfit);

  // 6. 25% Admin Fee & 75% User Payout (strictly enforced smart contract fee splitter)
  const adminFeeUsd = netProfitUsd > 0 ? netProfitUsd * ADMIN_FEE_RATE : 0;
  const userPayoutUsd = netProfitUsd > 0 ? netProfitUsd * USER_PAYOUT_RATE : 0;

  const roiPercent = loanAmountUsd > 0 ? (netProfitUsd / loanAmountUsd) * 100 : 0;
  const isProfitable = rawNetProfit > 0;
  const revertConditionMet = !isProfitable; // On-chain atomic contract reverts if net output < initial + fees

  return {
    grossProfitUsd: Math.round(grossProfitUsd * 100) / 100,
    loanFeeUsd: Math.round(loanFeeUsd * 100) / 100,
    dexFeesUsd: Math.round(totalDexFeesUsd * 100) / 100,
    gasCostUsd: Math.round(gasCostUsd * 100) / 100,
    netProfitUsd: Math.round(netProfitUsd * 100) / 100,
    userPayoutUsd: Math.round(userPayoutUsd * 100) / 100,
    adminFeeUsd: Math.round(adminFeeUsd * 100) / 100,
    roiPercent: Math.round(roiPercent * 1000) / 1000,
    isProfitable,
    revertConditionMet,
  };
}

export function formatUsd(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatGwei(gwei: number): string {
  if (gwei < 0.1) return gwei.toFixed(3) + ' Gwei';
  if (gwei < 1) return gwei.toFixed(2) + ' Gwei';
  return gwei.toFixed(1) + ' Gwei';
}

export function truncateAddress(address: string, start = 6, end = 4): string {
  if (!address) return '';
  if (address.length <= start + end) return address;
  return `${address.slice(0, start)}...${address.slice(-end)}`;
}
