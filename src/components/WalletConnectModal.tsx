import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import {
  getAvailableWallets,
  DetectedWalletInfo,
  isValidEvmAddress,
  isValidSolanaAddress,
} from '../utils/web3Provider';
import {
  AlertTriangle,
  Download,
  KeyRound,
  Link2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  User,
  Wallet,
  Zap,
} from 'lucide-react';

interface WalletConnectModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const WalletConnectModal: React.FC<WalletConnectModalProps> = ({ isOpen, onClose }) => {
  const {
    connectWallet,
    bindWatchAddress,
    userWallet,
    adminWallet,
    walletModalRole,
    setWalletModalRole,
    setActiveRole,
    walletTokenBalances,
    selectedNetwork,
  } = useApp();

  const [selectedRole, setSelectedRole] = useState<'User' | 'Admin'>(walletModalRole || 'User');
  const [wallets, setWallets] = useState<DetectedWalletInfo[]>([]);
  const [connectingType, setConnectingType] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [manualAddress, setManualAddress] = useState('');

  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
      setSelectedRole(walletModalRole || 'User');
      setWallets(getAvailableWallets());
    }
  }, [isOpen, walletModalRole]);

  if (!isOpen) return null;

  const handleConnect = async (w: DetectedWalletInfo) => {
    setConnectingType(w.id);
    setErrorMsg(null);
    try {
      await connectWallet(w.id as any, selectedRole);
      setActiveRole(selectedRole);
      onClose();
    } catch (err: any) {
      if (err.message === 'NO_WALLET_FOUND' || err.message === 'NO_SOLANA_WALLET_FOUND') {
        setErrorMsg(`${w.name} extension was not detected in this browser. Install ${w.name}, bind a watch/hardware address below, or use Paper Demo.`);
      } else if (err.code === 4001) {
        setErrorMsg('Connection request was rejected in your external wallet.');
      } else {
        setErrorMsg(err.message || 'Failed to connect external wallet.');
      }
    } finally {
      setConnectingType(null);
    }
  };

  const handleBindManualAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualAddress.trim();
    if (!isValidEvmAddress(cleaned) && !isValidSolanaAddress(cleaned)) {
      setErrorMsg('Enter a valid 0x EVM address (42 hex chars) or Solana Base58 public key.');
      return;
    }
    setConnectingType('WatchOnly');
    setErrorMsg(null);
    try {
      await bindWatchAddress(cleaned, selectedRole);
      setActiveRole(selectedRole);
      setManualAddress('');
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not query on-chain balance for this address.');
    } finally {
      setConnectingType(null);
    }
  };

  const handleConnectSandbox = async () => {
    setConnectingType('Sandbox');
    setErrorMsg(null);
    try {
      await connectWallet('Sandbox', selectedRole);
      setActiveRole(selectedRole);
      onClose();
    } finally {
      setConnectingType(null);
    }
  };

  const isAdmin = selectedRole === 'Admin';
  const targetWallet = isAdmin ? adminWallet : userWallet;

  return (
    <div
      id="wallet-connect-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs font-mono animate-in fade-in duration-150"
    >
      <div
        id="wallet-connect-modal-card"
        className="relative max-w-lg w-full bg-[#ffffff] border border-[#cde0f3] rounded-[6px] shadow-2xl p-5 text-[#0c2340] flex flex-col space-y-4 max-h-[90vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#e1edf9] pb-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-7 h-7 rounded-[4px] border flex items-center justify-center ${
                isAdmin
                  ? 'bg-[#d97706]/10 border-[#d97706]/30 text-[#b45309]'
                  : 'bg-[#0284c7]/10 border-[#0284c7]/30 text-[#0284c7]'
              }`}
            >
              {isAdmin ? <ShieldCheck className="w-4 h-4" /> : <Wallet className="w-4 h-4" />}
            </div>
            <div>
              <h3 className="font-bold text-xs text-[#0c2340] uppercase tracking-wider">
                {isAdmin ? 'Admin / Multisig External Wallet' : 'User / Trader External Wallet'}
              </h3>
              <p className="text-[10px] text-[#627d98]">
                {isAdmin
                  ? 'Gnosis Safe Multisig & Governance Key (25% Admin Vault)'
                  : 'Non-Custodial Web3 Signer (75% Profit Payout & Gas)'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-[#627d98] hover:text-[#0c2340] text-sm p-1 rounded cursor-pointer transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Distinct Role Selection Tabs */}
        <div className="grid grid-cols-2 gap-2 p-1 bg-[#f4f8fd] border border-[#cde0f3] rounded-[4px]">
          <button
            type="button"
            id="modal-select-user-role-tab"
            onClick={() => {
              setSelectedRole('User');
              setWalletModalRole('User');
            }}
            className={`py-2 px-3 rounded-[3px] text-xs font-bold uppercase transition-all flex items-center justify-center gap-2 cursor-pointer ${
              !isAdmin
                ? 'bg-[#059669]/15 text-[#047857] border border-[#059669]/40 shadow-xs'
                : 'text-[#627d98] hover:text-[#0c2340]'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>User / Trader</span>
            {userWallet.isConnected && (
              <span className="w-1.5 h-1.5 rounded-full bg-[#059669] animate-pulse" />
            )}
          </button>

          <button
            type="button"
            id="modal-select-admin-role-tab"
            onClick={() => {
              setSelectedRole('Admin');
              setWalletModalRole('Admin');
            }}
            className={`py-2 px-3 rounded-[3px] text-xs font-bold uppercase transition-all flex items-center justify-center gap-2 cursor-pointer ${
              isAdmin
                ? 'bg-[#d97706]/15 text-[#b45309] border border-[#d97706]/40 shadow-xs'
                : 'text-[#627d98] hover:text-[#0c2340]'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Admin / Multisig</span>
            {adminWallet.isConnected && (
              <span className="w-1.5 h-1.5 rounded-full bg-[#d97706] animate-pulse" />
            )}
          </button>
        </div>

        {/* Role Permissions & Security Notice */}
        <div
          className={`border rounded-[4px] p-3 flex items-start gap-2.5 text-[11px] ${
            isAdmin
              ? 'bg-[#fffbeb] border-[#fde68a] text-[#92400e]'
              : 'bg-[#ecfdf5] border-[#a7f3d0] text-[#065f46]'
          }`}
        >
          {isAdmin ? (
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <div className="space-y-1">
            <div className="font-bold uppercase tracking-tight text-[10px]">
              {isAdmin ? 'Admin Multisig Governance Privileges:' : 'Mainnet Non-Custodial Safeguards:'}
            </div>
            <div className="text-[10px] leading-relaxed">
              {isAdmin
                ? 'Connects the protocol treasury & operator key. Authorizes 25% performance fee distributions and global circuit breakers.'
                : 'Connecting MetaMask, Rabby, Coinbase, or Phantom unlocks Mainnet Live signing & live native + ERC-20 balance tracking.'}
            </div>
          </div>
        </div>

        {/* Currently Connected Summary */}
        {targetWallet.isConnected && (
          <div className="bg-[#f4f8fd] border border-[#cde0f3] p-2.5 rounded-[4px] space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${targetWallet.isExternal ? 'bg-[#059669]' : 'bg-[#d97706]'}`} />
                <span className="text-[11px] text-[#627d98]">Current {selectedRole}:</span>
                <span className="font-bold text-[#0c2340] text-[11px] truncate max-w-[170px]">
                  {targetWallet.address.slice(0, 6)}...{targetWallet.address.slice(-4)}
                </span>
              </div>
              <span
                className={`text-[9px] px-1.5 py-0.5 rounded font-mono font-bold ${
                  targetWallet.isExternal ? 'bg-[#059669]/15 text-[#047857]' : 'bg-[#d97706]/15 text-[#b45309]'
                }`}
              >
                {targetWallet.walletType || 'Connected'}
              </span>
            </div>
            {walletTokenBalances.length > 0 && !isAdmin && (
              <div className="flex flex-wrap gap-2 pt-1 border-t border-[#e1edf9] text-[10px] text-[#486581]">
                <span className="font-bold text-[#0c2340]">
                  {selectedNetwork.nativeCurrency.symbol}: {targetWallet.nativeBalance.toFixed(4)}
                </span>
                {walletTokenBalances.map((tb) => (
                  <span key={`${tb.networkId}-${tb.symbol}`}>
                    • {tb.symbol}: <strong>{tb.balance.toFixed(2)}</strong>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Error Alert */}
        {errorMsg && (
          <div className="bg-[#fef2f2] border border-[#fecaca] rounded-[4px] p-3 flex flex-col gap-2 text-[11px] text-[#991b1b]">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-[#dc2626] mt-0.5" />
              <div className="leading-relaxed flex-1">{errorMsg}</div>
            </div>
          </div>
        )}

        {/* Detected EVM & Solana Wallets List */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[10px] font-bold text-[#627d98] uppercase tracking-wider">
            <span>Detected Browser Web3 Wallets</span>
            <span className="text-[9px] text-[#0284c7] font-semibold">EIP-1193 &amp; Solana Standard</span>
          </div>

          <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
            {wallets.map((w) => (
              <div
                key={w.id}
                className={`p-2.5 rounded-[4px] border flex items-center justify-between transition-colors ${
                  w.isInstalled
                    ? isAdmin
                      ? 'bg-[#ffffff] border-[#cde0f3] hover:border-[#d97706] hover:bg-[#fffdf7] cursor-pointer'
                      : 'bg-[#ffffff] border-[#cde0f3] hover:border-[#0284c7] hover:bg-[#f8fbfe] cursor-pointer'
                    : 'bg-[#f4f8fd] border-[#e1edf9]'
                }`}
                onClick={() => {
                  if (w.isInstalled) {
                    handleConnect(w);
                  }
                }}
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-base">{w.icon}</span>
                  <div>
                    <div className="text-xs font-bold text-[#0c2340] flex items-center gap-1.5">
                      <span>{w.name}</span>
                      {w.isInstalled ? (
                        <span className="text-[9px] bg-[#059669]/15 text-[#047857] border border-[#059669]/30 px-1 py-0 rounded-[2px] font-mono font-bold">
                          DETECTED
                        </span>
                      ) : (
                        <span className="text-[9px] bg-[#f1f5f9] text-[#64748b] border border-[#cbd5e1] px-1 py-0 rounded-[2px] font-mono">
                          NOT INSTALLED
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-[#627d98]">
                      {w.isInstalled ? `Connect live ${w.chainFamily || 'EVM'} signer` : `Install ${w.name} extension for mainnet signing`}
                    </div>
                  </div>
                </div>

                <div>
                  {w.isInstalled ? (
                    <button
                      type="button"
                      disabled={connectingType === w.id}
                      className={`px-3 py-1 rounded-[3px] text-[11px] font-bold uppercase transition-colors cursor-pointer flex items-center gap-1 ${
                        isAdmin
                          ? 'bg-[#d97706]/10 hover:bg-[#d97706]/20 text-[#b45309] border border-[#d97706]/40'
                          : 'bg-[#0284c7]/10 hover:bg-[#0284c7]/20 text-[#0284c7] border border-[#0284c7]/40'
                      }`}
                    >
                      {connectingType === w.id ? <RefreshCw className="w-3 h-3 animate-spin" /> : 'Connect'}
                    </button>
                  ) : (
                    <a
                      href={w.downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 bg-[#edf4fc] hover:bg-[#e0effd] text-[#0284c7] border border-[#cde0f3] rounded-[3px] text-[10px] font-semibold flex items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Download className="w-2.5 h-2.5" />
                      <span>Install</span>
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Manual / Watch / Hardware Public Address Binding */}
        <form onSubmit={handleBindManualAddress} className="space-y-1.5 border-t border-[#e1edf9] pt-3">
          <label className="block text-[10px] font-bold text-[#627d98] uppercase tracking-wider">
            Bind Hardware / Multisig / Watch Public Address (Live On-Chain Balances)
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={manualAddress}
              onChange={(e) => setManualAddress(e.target.value)}
              placeholder="0x... EVM or Solana public address"
              className="flex-1 bg-[#f4f8fd] border border-[#cde0f3] rounded-[3px] px-2.5 py-1.5 text-[11px] text-[#0c2340] focus:outline-none focus:border-[#0284c7]"
            />
            <button
              type="submit"
              disabled={connectingType === 'WatchOnly'}
              className="px-3 py-1.5 bg-[#0284c7] hover:bg-[#0369a1] text-white rounded-[3px] text-[10px] font-bold uppercase flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Link2 className="w-3 h-3" />
              <span>{connectingType === 'WatchOnly' ? 'Loading...' : 'Bind'}</span>
            </button>
          </div>
        </form>

        {/* Paper Sandbox Mode Option */}
        <div className="pt-2 border-t border-[#e1edf9] space-y-1.5 bg-[#f4f8fd] -mx-5 -mb-5 p-4 rounded-b-[6px]">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-[#627d98] font-bold uppercase">Paper Simulation Wallet (Testnet Demo)</span>
            <button
              type="button"
              onClick={handleConnectSandbox}
              disabled={connectingType === 'Sandbox'}
              className="text-xs text-[#0284c7] hover:underline cursor-pointer flex items-center gap-1 font-bold"
            >
              <Zap className="w-3.5 h-3.5 fill-[#0284c7]" />
              <span>Use {selectedRole} Paper Wallet</span>
            </button>
          </div>
          <p className="text-[10px] text-[#627d98] leading-relaxed">
            Virtual balances for paper simulation only. Switch to an installed Web3 wallet above when executing on Mainnet Live.
          </p>
        </div>
      </div>
    </div>
  );
};
