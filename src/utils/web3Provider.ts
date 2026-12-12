import { NetworkConfig, NetworkId } from '../types';
import {
  SUPPORTED_NETWORKS,
  isApprovedPrivateBuilderUrl,
  resolvePrivateBuilderRoute,
} from '../data/exchanges';

/**
 * Execution Security Boundary:
 * This browser Web3 provider helper MUST NEVER invoke `eth_sendTransaction` or
 * `eth_sendRawTransaction` on a public wallet RPC node. Wallets only sign EIP-712
 * authorizations; atomic flash-loan bundles are routed exclusively to private builders.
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

// Declaring Ethereum Provider interface on window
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
    phantom?: {
      ethereum?: any;
    };
  }
}

export interface DetectedWalletInfo {
  id: 'MetaMask' | 'Coinbase' | 'Rabby' | 'Phantom' | 'Trust' | 'Brave' | 'Injected';
  name: string;
  icon: string;
  isInstalled: boolean;
  downloadUrl: string;
}

export const getAvailableWallets = (): DetectedWalletInfo[] => {
  const eth = typeof window !== 'undefined' ? window.ethereum : undefined;

  const isMetaMask = Boolean(eth?.isMetaMask && !eth?.isRabby && !eth?.isBraveWallet);
  const isCoinbase = Boolean(eth?.isCoinbaseWallet || window?.coinbaseWalletExtension);
  const isRabby = Boolean(eth?.isRabby);
  const isPhantom = Boolean(window?.phantom?.ethereum?.isPhantom || eth?.isPhantom);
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
    },
    {
      id: 'Coinbase',
      name: 'Coinbase Wallet',
      icon: '🔵',
      isInstalled: isCoinbase,
      downloadUrl: 'https://www.coinbase.com/wallet',
    },
    {
      id: 'Rabby',
      name: 'Rabby Wallet',
      icon: '🐰',
      isInstalled: isRabby,
      downloadUrl: 'https://rabby.io/',
    },
    {
      id: 'Phantom',
      name: 'Phantom (EVM)',
      icon: '👻',
      isInstalled: isPhantom,
      downloadUrl: 'https://phantom.app/',
    },
    {
      id: 'Trust',
      name: 'Trust Wallet',
      icon: '🛡️',
      isInstalled: isTrust,
      downloadUrl: 'https://trustwallet.com/',
    },
    {
      id: 'Injected',
      name: 'Browser Injected (EIP-1193)',
      icon: '⚡',
      isInstalled: hasAnyInjected,
      downloadUrl: 'https://metamask.io/',
    },
  ];
};

/**
 * Gets specific provider if multiple extensions coexist
 */
export function getEthereumProvider(preferredType?: string) {
  if (typeof window === 'undefined') return null;

  // Try checking window.ethereum
  let eth: any = window.ethereum;

  // If in an iframe, try accessing parent window.ethereum safely
  if (!eth) {
    try {
      if (window.parent && window.parent !== window && (window.parent as any).ethereum) {
        eth = (window.parent as any).ethereum;
      }
    } catch {
      // Cross-origin iframe security prevents access, ignore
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

  // If preferred is MetaMask but only generic injected provider exists, fallback to available injected provider
  if (eth) {
    return eth;
  }

  return null;
}

/**
 * Prompts user's external wallet for connection via eth_requestAccounts
 */
export async function connectExternalWallet(walletType?: string): Promise<{
  address: string;
  chainId: number;
  balanceEth: number;
}> {
  const provider = getEthereumProvider(walletType);

  if (!provider) {
    throw new Error('NO_WALLET_FOUND');
  }

  // Request external wallet accounts
  const accounts: string[] = await provider.request({
    method: 'eth_requestAccounts',
  });

  if (!accounts || accounts.length === 0) {
    throw new Error('NO_ACCOUNTS_RETURNED');
  }

  const address = accounts[0];

  // Request current chain ID
  const chainIdHex: string = await provider.request({
    method: 'eth_chainId',
  });
  const chainId = parseInt(chainIdHex, 16);

  // Request native token balance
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

/**
 * Checks if user is already connected in external wallet
 */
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

/**
 * Switches external wallet to the target EVM chain, adding it if missing
 */
export async function switchExternalChain(network: NetworkConfig): Promise<boolean> {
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
    // 4902 error code indicates the chain has not been added to the wallet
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
 * Queries real-time native balance for the specified address and network
 */
export async function queryRealBalance(address: string, network: NetworkConfig): Promise<number> {
  const provider = getEthereumProvider();
  if (provider) {
    try {
      const balanceHex: string = await provider.request({
        method: 'eth_getBalance',
        params: [address, 'latest'],
      });
      return Math.round((parseInt(balanceHex, 16) / 1e18) * 10000) / 10000;
    } catch {
      // Fallback to public RPC
    }
  }

  // Fallback direct JSON-RPC call to public node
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

/**
 * Prompts user's external wallet for EIP-712 Typed Signature for atomic batch execution
 */
export async function signBatchExecutionAuthorization(
  userAddress: string,
  opportunityId: string,
  loanAmountUsd: number,
  chainId: number
): Promise<string> {
  const provider = getEthereumProvider();
  if (!provider) throw new Error('NO_WALLET_FOUND');

  const domain = {
    name: 'AetherFlash Batch Executor',
    version: '1.0.0',
    chainId: chainId,
    verifyingContract: '0x88921c3226a27e7d80092d645d9Ea6dF52b07F81',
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
    deadline: Math.floor(Date.now() / 1000) + 300, // 5 minute validity
  };

  try {
    const signature = await provider.request({
      method: 'eth_signTypedData_v4',
      params: [userAddress, JSON.stringify({ types, domain, primaryType: 'ArbitrageExecution', message })],
    });
    return signature;
  } catch (err: any) {
    // Fallback to standard personal_sign if wallet doesn't support v4
    console.warn('eth_signTypedData_v4 rejected or unsupported, falling back to personal_sign:', err);
    const signPrompt = `[AetherFlash Execution Authorization]\nOpportunity: ${opportunityId}\nBorrow: $${loanAmountUsd.toLocaleString()} USD\nNonce: ${message.nonce}\nTimestamp: ${new Date().toISOString()}`;
    const hexMessage = '0x' + Array.from(new TextEncoder().encode(signPrompt)).map((b) => b.toString(16).padStart(2, '0')).join('');
    const signature = await provider.request({
      method: 'personal_sign',
      params: [hexMessage, userAddress],
    });
    return signature;
  }
}
