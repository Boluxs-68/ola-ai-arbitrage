import { ethers } from 'ethers';
import { NetworkConfig, NetworkId, TokenAllowance, WalletTokenBalance } from '../types';
import {
  SUPPORTED_NETWORKS,
  isApprovedPrivateBuilderUrl,
  resolvePrivateBuilderRoute,
} from '../data/exchanges';

/**
 * Execution Security Boundary:
 * Atomic flash-loan bundles must never broadcast raw arbitrage calldata to public mempools;
 * private builder endpoints are enforced via assertPrivateBuilderOnly.
 */
export function assertPrivateBuilderOnly(rpcUrl: string, networkId?: NetworkId): string {
  if (!isApprovedPrivateBuilderUrl(rpcUrl)) {
    throw new Error(
      `PRIVATE_BUILDER_REQUIRED: Rejected public mempool RPC endpoint (${rpcUrl}). Bundles must target an approved non-public builder.`
    );
  }
  if (networkId) {
    const resolved = resolvePrivateBuilderRoute(networkId);
    if (!isApprovedPrivateBuilderUrl(resolved.privateRelayRpc)) {
      throw new Error(`PRIVATE_BUILDER_REQUIRED: No approved non-public builder for ${networkId}`);
    }
  }
  return rpcUrl;
}

export function isValidEvmAddress(addr?: string): boolean {
  return typeof addr === 'string' && /^0x[a-fA-F0-9]{40}$/.test(addr.trim());
}

export function isValidSolanaAddress(addr?: string): boolean {
  return typeof addr === 'string' && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr.trim());
}

// Declaring Ethereum & Solana Provider interfaces on window
declare global {
  interface Window {
    ethereum?: {
      isMetaMask?: boolean;
      isCoinbaseWallet?: boolean;
      isRabby?: boolean;
      isPhantom?: boolean;
      isTrust?: boolean;
      isBraveWallet?: boolean;
      providers?: any[];
      request: (args: { method: string; params?: any[] | Record<string, any> }) => Promise<any>;
      on?: (eventName: string, callback: (...args: any[]) => void) => void;
      removeListener?: (eventName: string, callback: (...args: any[]) => void) => void;
    };
    coinbaseWalletExtension?: any;
    solana?: {
      isPhantom?: boolean;
      isConnected?: boolean;
      publicKey?: { toString: () => string; toBase58?: () => string };
      connect: (opts?: { onlyIfTrusted?: boolean }) => Promise<{ publicKey: { toString: () => string } }>;
      disconnect?: () => Promise<void>;
      signMessage?: (msg: Uint8Array, encoding?: string) => Promise<{ signature: Uint8Array }>;
    };
    phantom?: {
      ethereum?: any;
      solana?: any;
    };
  }
}

export interface DetectedWalletInfo {
  id: 'MetaMask' | 'Coinbase' | 'Rabby' | 'Phantom' | 'PhantomSolana' | 'Trust' | 'Brave' | 'Injected';
  name: string;
  icon: string;
  isInstalled: boolean;
  downloadUrl: string;
  chainFamily?: 'EVM' | 'SOLANA';
}

export const getAvailableWallets = (): DetectedWalletInfo[] => {
  const eth = typeof window !== 'undefined' ? window.ethereum : undefined;
  const sol = typeof window !== 'undefined' ? window.phantom?.solana || window.solana : undefined;

  const isMetaMask = Boolean(eth?.isMetaMask && !eth?.isRabby && !eth?.isBraveWallet);
  const isCoinbase = Boolean(eth?.isCoinbaseWallet || window?.coinbaseWalletExtension);
  const isRabby = Boolean(eth?.isRabby);
  const isPhantomEvm = Boolean(window?.phantom?.ethereum?.isPhantom || eth?.isPhantom);
  const isPhantomSol = Boolean(sol?.isPhantom || sol);
  const isTrust = Boolean(eth?.isTrust);
  const isBrave = Boolean(eth?.isBraveWallet);
  const hasAnyInjected = Boolean(eth);

  return [
    {
      id: 'MetaMask',
      name: 'MetaMask',
      icon: '🦊',
      isInstalled: isMetaMask,
      downloadUrl: 'https://metamask.io/download/',
      chainFamily: 'EVM',
    },
    {
      id: 'Coinbase',
      name: 'Coinbase Wallet',
      icon: '🔵',
      isInstalled: isCoinbase,
      downloadUrl: 'https://www.coinbase.com/wallet',
      chainFamily: 'EVM',
    },
    {
      id: 'Rabby',
      name: 'Rabby Wallet',
      icon: '🐰',
      isInstalled: isRabby,
      downloadUrl: 'https://rabby.io/',
      chainFamily: 'EVM',
    },
    {
      id: 'Phantom',
      name: 'Phantom (EVM)',
      icon: '👻',
      isInstalled: isPhantomEvm,
      downloadUrl: 'https://phantom.app/',
      chainFamily: 'EVM',
    },
    {
      id: 'PhantomSolana',
      name: 'Phantom (Solana)',
      icon: '☀️',
      isInstalled: isPhantomSol,
      downloadUrl: 'https://phantom.app/',
      chainFamily: 'SOLANA',
    },
    {
      id: 'Trust',
      name: 'Trust Wallet',
      icon: '🛡️',
      isInstalled: isTrust,
      downloadUrl: 'https://trustwallet.com/',
      chainFamily: 'EVM',
    },
    {
      id: 'Injected',
      name: 'Browser Injected (EIP-1193)',
      icon: '⚡',
      isInstalled: hasAnyInjected || isBrave,
      downloadUrl: 'https://metamask.io/',
      chainFamily: 'EVM',
    },
  ];
};

export function getEthereumProvider(preferredType?: string) {
  if (typeof window === 'undefined') return null;

  let eth: any = window.ethereum;

  if (!eth) {
    try {
      if (window.parent && window.parent !== window && (window.parent as any).ethereum) {
        eth = (window.parent as any).ethereum;
      }
    } catch {
      // Cross-origin iframe security prevents access
    }
  }

  if (eth?.providers && Array.isArray(eth.providers)) {
    if (preferredType === 'MetaMask') {
      return eth.providers.find((p: any) => p.isMetaMask && !p.isRabby) || eth.providers.find((p: any) => p.isMetaMask) || eth.providers[0];
    }
    if (preferredType === 'Coinbase') {
      return eth.providers.find((p: any) => p.isCoinbaseWallet) || eth.providers[0];
    }
    if (preferredType === 'Rabby') {
      return eth.providers.find((p: any) => p.isRabby) || eth.providers[0];
    }
    return eth.providers[0];
  }

  if (preferredType === 'Coinbase' && (window.coinbaseWalletExtension || eth?.isCoinbaseWallet)) {
    return window.coinbaseWalletExtension || eth;
  }
  if (preferredType === 'Phantom' && (window.phantom?.ethereum || eth?.isPhantom)) {
    return window.phantom?.ethereum || eth;
  }

  if (eth) return eth;
  return null;
}

export async function connectSolanaWallet(): Promise<{
  address: string;
  chainId: number;
  balanceSol: number;
}> {
  if (typeof window === 'undefined') throw new Error('NO_SOLANA_WALLET_FOUND');
  const solProvider = window.phantom?.solana || window.solana;
  if (!solProvider || typeof solProvider.connect !== 'function') {
    throw new Error('NO_SOLANA_WALLET_FOUND');
  }
  const resp = await solProvider.connect();
  const address = resp?.publicKey?.toString();
  if (!address) throw new Error('NO_ACCOUNTS_RETURNED');
  const solNet = SUPPORTED_NETWORKS.find((n) => n.id === 'solana');
  const balanceSol = solNet ? await queryRealBalance(address, solNet) : 0;
  return { address, chainId: 101, balanceSol };
}

export async function connectExternalWallet(walletType?: string): Promise<{
  address: string;
  chainId: number;
  balanceEth: number;
  isSolana?: boolean;
}> {
  if (walletType === 'PhantomSolana') {
    const sol = await connectSolanaWallet();
    return {
      address: sol.address,
      chainId: sol.chainId,
      balanceEth: sol.balanceSol,
      isSolana: true,
    };
  }

  const provider = getEthereumProvider(walletType);
  if (!provider) {
    throw new Error('NO_WALLET_FOUND');
  }

  const accounts: string[] = await provider.request({
    method: 'eth_requestAccounts',
  });

  if (!accounts || accounts.length === 0) {
    throw new Error('NO_ACCOUNTS_RETURNED');
  }

  const address = accounts[0];
  const chainIdHex: string = await provider.request({
    method: 'eth_chainId',
  });
  const chainId = parseInt(chainIdHex, 16);

  let balanceEth = 0;
  try {
    const balanceHex: string = await provider.request({
      method: 'eth_getBalance',
      params: [address, 'latest'],
    });
    balanceEth = parseInt(balanceHex, 16) / 1e18;
  } catch (err) {
    console.warn('Could not fetch initial external wallet balance:', err);
  }

  return { address, chainId, balanceEth };
}

export async function getConnectedExternalAccount(): Promise<{
  address: string;
  chainId: number;
  balanceEth: number;
} | null> {
  const provider = getEthereumProvider();
  if (!provider) return null;

  try {
    const accounts: string[] = await provider.request({
      method: 'eth_accounts',
    });
    if (!accounts || accounts.length === 0) return null;

    const address = accounts[0];
    const chainIdHex: string = await provider.request({ method: 'eth_chainId' });
    const chainId = parseInt(chainIdHex, 16);

    let balanceEth = 0;
    try {
      const balanceHex: string = await provider.request({
        method: 'eth_getBalance',
        params: [address, 'latest'],
      });
      balanceEth = parseInt(balanceHex, 16) / 1e18;
    } catch {
      // Ignore fallback
    }

    return { address, chainId, balanceEth };
  } catch {
    return null;
  }
}

export async function switchExternalChain(network: NetworkConfig): Promise<boolean> {
  if (network.id === 'solana') return true;
  const provider = getEthereumProvider();
  if (!provider) return false;

  const chainIdHex = `0x${network.chainId.toString(16)}`;

  try {
    await provider.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: chainIdHex }],
    });
    return true;
  } catch (switchError: any) {
    if (switchError.code === 4902 || switchError?.data?.originalError?.code === 4902) {
      try {
        await provider.request({
          method: 'wallet_addEthereumChain',
          params: [
            {
              chainId: chainIdHex,
              chainName: network.name,
              nativeCurrency: {
                name: network.nativeCurrency.name,
                symbol: network.nativeCurrency.symbol,
                decimals: network.nativeCurrency.decimals,
              },
              rpcUrls: [network.rpcUrl],
              blockExplorerUrls: network.explorerUrl ? [network.explorerUrl.split('/address/')[0]] : [],
            },
          ],
        });
        return true;
      } catch (addError) {
        console.error('Failed to add chain to external wallet:', addError);
        return false;
      }
    }
    console.error('Failed to switch chain in external wallet:', switchError);
    return false;
  }
}

/**
 * Queries real-time native balance for the specified EVM or Solana address and network
 */
export async function queryRealBalance(address: string, network: NetworkConfig): Promise<number> {
  if (!address) return 0;

  if (network.id === 'solana') {
    if (!isValidSolanaAddress(address)) return 0;
    try {
      const res = await fetch(network.rpcUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'getBalance',
          params: [address],
        }),
      });
      const data = await res.json();
      const lamports = Number(data?.result?.value);
      if (Number.isFinite(lamports)) {
        return Math.round((lamports / 1e9) * 10000) / 10000;
      }
    } catch (err) {
      console.warn('Solana getBalance failed:', err);
    }
    return 0;
  }

  if (!isValidEvmAddress(address)) return 0;

  const provider = getEthereumProvider();
  if (provider) {
    try {
      const walletChainHex = await provider.request({ method: 'eth_chainId' });
      const walletChainId = parseInt(walletChainHex, 16);
      if (walletChainId === network.chainId) {
        const balanceHex: string = await provider.request({
          method: 'eth_getBalance',
          params: [address, 'latest'],
        });
        return Math.round((parseInt(balanceHex, 16) / 1e18) * 10000) / 10000;
      }
    } catch {
      // Fallback to target chain RPC below
    }
  }

  try {
    const res = await fetch(network.rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'eth_getBalance',
        params: [address, 'latest'],
      }),
    });
    const data = await res.json();
    if (data?.result) {
      return Math.round((parseInt(data.result, 16) / 1e18) * 10000) / 10000;
    }
  } catch (err) {
    console.warn(`RPC query failed for ${network.name}:`, err);
  }

  return 0;
}

const CHAIN_ERC20_TOKENS: Record<
  string,
  Array<{ symbol: string; address: string; decimals: number; fallbackUsd: number }>
> = {
  ethereum: [
    { symbol: 'USDC', address: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', decimals: 6, fallbackUsd: 1 },
    { symbol: 'USDT', address: '0xdAC17F958D2ee523a2206206994597C13D831ec7', decimals: 6, fallbackUsd: 1 },
    { symbol: 'WETH', address: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2', decimals: 18, fallbackUsd: 1437 },
  ],
  arbitrum: [
    { symbol: 'USDC', address: '0xaf88d065e77c8cC2239327C5EDb3A432268e5831', decimals: 6, fallbackUsd: 1 },
    { symbol: 'USDT', address: '0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9', decimals: 6, fallbackUsd: 1 },
    { symbol: 'WETH', address: '0x82aF49447D8a07e3bd95BD0d56f35241523fBab1', decimals: 18, fallbackUsd: 1437 },
  ],
  optimism: [
    { symbol: 'USDC', address: '0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85', decimals: 6, fallbackUsd: 1 },
    { symbol: 'WETH', address: '0x4200000000000000000000000000000000000006', decimals: 18, fallbackUsd: 1437 },
  ],
  base: [
    { symbol: 'USDC', address: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', decimals: 6, fallbackUsd: 1 },
    { symbol: 'WETH', address: '0x4200000000000000000000000000000000000006', decimals: 18, fallbackUsd: 1437 },
  ],
  polygon: [
    { symbol: 'USDC', address: '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359', decimals: 6, fallbackUsd: 1 },
    { symbol: 'USDT', address: '0xc2132D05D31c914a87C6611C10748AEb04B58e8F', decimals: 6, fallbackUsd: 1 },
  ],
  bsc: [
    { symbol: 'USDC', address: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d', decimals: 18, fallbackUsd: 1 },
    { symbol: 'USDT', address: '0x55d398326f99059fF775485246999027B3197955', decimals: 18, fallbackUsd: 1 },
  ],
  avalanche: [
    { symbol: 'USDC', address: '0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E', decimals: 6, fallbackUsd: 1 },
    { symbol: 'USDT', address: '0x9702230A8Ea53601f5cD2dc00fDBc13d4dF4A8c7', decimals: 6, fallbackUsd: 1 },
  ],
};

/**
 * Queries real-time ERC-20 token balances (balanceOf) on any supported EVM chain
 */
export async function queryErc20Balances(
  address: string,
  network: NetworkConfig,
  ethUsdPrice?: number
): Promise<WalletTokenBalance[]> {
  if (!isValidEvmAddress(address) || network.id === 'solana') return [];
  const tokens = CHAIN_ERC20_TOKENS[network.id] || [];
  if (tokens.length === 0) return [];

  const paddedAddress = address.toLowerCase().replace(/^0x/, '').padStart(64, '0');
  const calldata = `0x70a08231${paddedAddress}`;

  const results = await Promise.all(
    tokens.map(async (tok) => {
      try {
        const res = await fetch(network.rpcUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            jsonrpc: '2.0',
            id: 1,
            method: 'eth_call',
            params: [{ to: tok.address, data: calldata }, 'latest'],
          }),
        });
        const data = await res.json();
        const hexVal = typeof data?.result === 'string' ? data.result : '0x0';
        const rawBig = BigInt(hexVal === '0x' ? '0x0' : hexVal);
        const bal = Number(rawBig) / 10 ** tok.decimals;
        const unitUsd = tok.symbol === 'WETH' && ethUsdPrice ? ethUsdPrice : tok.fallbackUsd;
        return {
          symbol: tok.symbol,
          address: tok.address,
          decimals: tok.decimals,
          balance: Math.round(bal * 10000) / 10000,
          usdValue: Math.round(bal * unitUsd * 100) / 100,
          networkId: network.id,
        } as WalletTokenBalance;
      } catch {
        return {
          symbol: tok.symbol,
          address: tok.address,
          decimals: tok.decimals,
          balance: 0,
          usdValue: 0,
          networkId: network.id,
        } as WalletTokenBalance;
      }
    })
  );

  return results;
}

/**
 * Prompts external wallet to send an on-chain transaction (e.g. gas deposit or deployed arbitrage contract execution)
 * and polls for real block receipt confirmation.
 */
export async function sendEvmTransactionAndWaitReceipt(
  txParams: { from: string; to: string; valueWeiHex?: string; data?: string },
  network: NetworkConfig,
  maxWaitMs = 45000
): Promise<{ txHash: string; blockNumber: number; gasUsed: number; status: 'SUCCESS' | 'REVERTED' | 'PENDING' }> {
  const provider = getEthereumProvider();
  if (!provider) {
    throw new Error('NO_WALLET_FOUND: Connect an external Web3 wallet (MetaMask, Rabby, Coinbase) for Mainnet Live transactions.');
  }

  const switched = await switchExternalChain(network);
  if (!switched) {
    throw new Error(`WRONG_NETWORK: Please switch your wallet to ${network.name} (Chain ID ${network.chainId}) before signing.`);
  }

  const activeChainHex: string = await provider.request({ method: 'eth_chainId' });
  if (parseInt(activeChainHex, 16) !== network.chainId) {
    throw new Error(`WRONG_NETWORK: Wallet is on Chain ID ${parseInt(activeChainHex, 16)}, expected ${network.chainId} (${network.name}).`);
  }

  const txHash: string = await provider.request({
    method: 'eth_sendTransaction',
    params: [
      {
        from: txParams.from,
        to: txParams.to,
        value: txParams.valueWeiHex || '0x0',
        data: txParams.data || '0x',
      },
    ],
  });

  if (!txHash || !/^0x[a-fA-F0-9]{64}$/.test(txHash)) {
    throw new Error('Invalid transaction hash returned by wallet provider.');
  }

  const deadline = Date.now() + maxWaitMs;
  while (Date.now() < deadline) {
    try {
      const receipt = await provider.request({
        method: 'eth_getTransactionReceipt',
        params: [txHash],
      });
      if (receipt) {
        return {
          txHash,
          blockNumber: receipt.blockNumber ? parseInt(receipt.blockNumber, 16) : 0,
          gasUsed: receipt.gasUsed ? parseInt(receipt.gasUsed, 16) : 0,
          status: receipt.status === '0x1' ? 'SUCCESS' : 'REVERTED',
        };
      }
    } catch {
      // keep polling until receipt appears or timeout
    }
    await new Promise((r) => setTimeout(r, 1500));
  }

  // Never falsely mark an unconfirmed transaction as SUCCESS when polling times out
  return {
    txHash,
    blockNumber: 0,
    gasUsed: 0,
    status: 'PENDING',
  };
}

/**
 * Verifies a transaction hash directly against live mainnet JSON-RPC via backend proxy.
 */
export async function verifyChainTransactionReceipt(
  txHash: string,
  networkId: NetworkId
): Promise<{ confirmed: boolean; status: 'SUCCESS' | 'REVERTED' | 'PENDING' | 'NOT_FOUND'; blockNumber: number; gasUsed: number }> {
  const res = await fetch('/api/tx/verify-receipt', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ txHash, networkId }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Could not verify on-chain receipt.');
  }
  return {
    confirmed: Boolean(data.confirmed),
    status: data.status || 'NOT_FOUND',
    blockNumber: Number(data.blockNumber || 0),
    gasUsed: Number(data.gasUsed || 0),
  };
}

/**
 * Prompts user's external wallet for EIP-712 Typed Signature for atomic batch execution
 */
export async function signBatchExecutionAuthorization(
  userAddress: string,
  opportunityId: string,
  loanAmountUsd: number,
  chainId: number,
  verifyingContract = '0x88921c3226a27e7d80092d645d9Ea6dF52b07F81'
): Promise<string> {
  const provider = getEthereumProvider();
  if (!provider) throw new Error('NO_WALLET_FOUND');

  const domain = {
    name: 'AetherFlash Batch Executor',
    version: '1.0.0',
    chainId: chainId,
    verifyingContract,
  };

  const types = {
    EIP712Domain: [
      { name: 'name', type: 'string' },
      { name: 'version', type: 'string' },
      { name: 'chainId', type: 'uint256' },
      { name: 'verifyingContract', type: 'address' },
    ],
    ArbitrageExecution: [
      { name: 'opportunityId', type: 'string' },
      { name: 'executor', type: 'address' },
      { name: 'loanAmountUsd', type: 'uint256' },
      { name: 'nonce', type: 'uint256' },
      { name: 'deadline', type: 'uint256' },
    ],
  };

  const message = {
    opportunityId,
    executor: userAddress,
    loanAmountUsd: Math.floor(loanAmountUsd),
    nonce: Date.now(),
    deadline: Math.floor(Date.now() / 1000) + 300,
  };

  try {
    const signature = await provider.request({
      method: 'eth_signTypedData_v4',
      params: [userAddress, JSON.stringify({ types, domain, primaryType: 'ArbitrageExecution', message })],
    });
    return signature;
  } catch (err: any) {
    console.warn('eth_signTypedData_v4 rejected or unsupported, falling back to personal_sign:', err);
    const signPrompt = `[AetherFlash Execution Authorization]\nOpportunity: ${opportunityId}\nBorrow: $${loanAmountUsd.toLocaleString()} USD\nContract: ${verifyingContract}\nNonce: ${message.nonce}\nTimestamp: ${new Date().toISOString()}`;
    const hexMessage = '0x' + Array.from(new TextEncoder().encode(signPrompt)).map((b) => b.toString(16).padStart(2, '0')).join('');
    const signature = await provider.request({
      method: 'personal_sign',
      params: [hexMessage, userAddress],
    });
    return signature;
  }
}

const ERC20_APPROVE_INTERFACE = new ethers.Interface([
  'function approve(address spender, uint256 amount) returns (bool)',
]);

/**
 * Encodes real ERC-20 `approve(spender, 0)` revocation calldata using ethers ABI encoder.
 */
export function encodeApproveZeroCalldata(spenderAddress: string): string {
  if (!isValidEvmAddress(spenderAddress)) {
    throw new Error('INVALID_SPENDER_ADDRESS: Expected a valid 0x EVM spender address.');
  }
  return ERC20_APPROVE_INTERFACE.encodeFunctionData('approve', [spenderAddress, 0n]);
}

/**
 * Fetches live on-chain ERC-20 allowances for an EVM address via the backend JSON-RPC aggregator.
 */
export async function refreshChainErc20Allowances(
  walletAddress: string,
  networkId: NetworkId,
  contractAddress?: string
): Promise<TokenAllowance[]> {
  if (!isValidEvmAddress(walletAddress) || networkId === 'solana') {
    return [];
  }
  const res = await fetch('/api/wallet/allowances', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      walletAddress,
      networkId,
      contractAddress: contractAddress && isValidEvmAddress(contractAddress) ? contractAddress : undefined,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Failed to query on-chain token allowances.');
  }
  return Array.isArray(data?.allowances) ? (data.allowances as TokenAllowance[]) : [];
}
