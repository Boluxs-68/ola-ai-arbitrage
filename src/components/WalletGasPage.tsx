import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { SUPPORTED_NETWORKS } from '../data/exchanges';
import { formatUsd, truncateAddress } from '../utils/arbitrageMath';
import { queryRealBalance } from '../utils/web3Provider';
import { GasFeesOptimizer } from './GasFeesOptimizer';
import { CloudPerpetualTradingCard } from './CloudPerpetualTradingCard';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Flame,
  KeyRound,
  Layers,
  Lock,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  User,
  UserPlus,
  Wallet,
  Zap,
} from 'lucide-react';

export const WalletGasPage: React.FC = () => {
  const {
    wallet,
    userWallet,
    adminWallet,
    activeRole,
    setActiveRole,
    openWalletModal,
    disconnectWallet,
    refreshActiveWalletBalance,
    selectedNetwork,
    switchNetwork,
    tokenAllowances,
    isRefreshingAllowances,
    refreshTokenAllowances,
    revokeAllowance,
    setIsWalletModalOpen,
    setIsRegisterModalOpen,
    addToast,
    walletTokenBalances,
    executionMode,
  } = useApp();

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'cloud_perpetual' | 'optimizer' | 'inventory' | 'allowances'>('cloud_perpetual');
  const currentRoleWallet = activeRole === 'Admin' ? adminWallet : userWallet;

  const handleRefreshBalance = async () => {
    if (!currentRoleWallet.isConnected) return;
    setIsRefreshing(true);
    try {
      if (currentRoleWallet.isExternal && currentRoleWallet.address) {
        const bal = await refreshActiveWalletBalance();
        addToast({
          type: 'info',
          title: `${activeRole} Balance Refreshed`,
          message: `Live on-chain balance on ${selectedNetwork.name}: ${bal.toFixed(4)} ${selectedNetwork.nativeCurrency.symbol}`,
        });
      } else {
        await new Promise((res) => setTimeout(res, 400));
        addToast({
          type: 'info',
          title: `${activeRole} Balance Synced`,
          message: `Gas balance on ${selectedNetwork.name}: ${(currentRoleWallet.gasTokens[selectedNetwork.id] ?? currentRoleWallet.nativeBalance).toFixed(4)} ${selectedNetwork.nativeCurrency.symbol}`,
        });
      }
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <div id="wallet-gas-page-root" className="space-y-4 py-4 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto font-sans">
      {/* Top Station Navigation & Register User Action */}
      <div className="bg-[#18263d] border border-[#38bdf8]/30 rounded-[6px] p-3 flex flex-wrap items-center justify-between gap-3 shadow-sm font-mono text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            id="tab-gas-cloud-perpetual"
            onClick={() => setActiveTab('cloud_perpetual')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] font-bold transition-all cursor-pointer ${
              activeTab === 'cloud_perpetual'
                ? 'bg-[#10b981] text-white shadow-[0_0_12px_rgba(16,185,129,0.35)]'
                : 'bg-[#152033] text-[#b4cae4] hover:text-[#f0f7ff]'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Google Cloud Perpetual Trading</span>
            <span className="text-[9px] bg-[#0284c7] text-white px-1.5 py-0.2 rounded font-bold animate-pulse">
              NON-STOP
            </span>
          </button>

          <button
            id="tab-gas-optimizer"
            onClick={() => setActiveTab('optimizer')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] font-bold transition-all cursor-pointer ${
              activeTab === 'optimizer'
                ? 'bg-[#0284c7] text-white shadow-sm'
                : 'bg-[#152033] text-[#b4cae4] hover:text-[#f0f7ff]'
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-[#fbbf24]" />
            <span>Gas Optimization Hub</span>
            <span className="text-[9px] bg-[#059669] text-white px-1.5 py-0.2 rounded font-bold">
              -35%
            </span>
          </button>

          <button
            id="tab-gas-inventory"
            onClick={() => setActiveTab('inventory')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] font-bold transition-all cursor-pointer ${
              activeTab === 'inventory'
                ? 'bg-[#0284c7] text-white shadow-sm'
                : 'bg-[#152033] text-[#b4cae4] hover:text-[#f0f7ff]'
            }`}
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>Chain Gas Inventory</span>
          </button>

          <button
            id="tab-gas-allowances"
            onClick={() => setActiveTab('allowances')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] font-bold transition-all cursor-pointer ${
              activeTab === 'allowances'
                ? 'bg-[#0284c7] text-white shadow-sm'
                : 'bg-[#152033] text-[#b4cae4] hover:text-[#f0f7ff]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Router Allowances</span>
          </button>
        </div>

        {/* Create Button for New User Registration */}
        <button
          id="gas-page-register-user-btn"
          onClick={() => setIsRegisterModalOpen(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-[#059669] hover:bg-[#047857] text-white rounded-[4px] font-mono text-xs font-bold transition-all shadow-sm cursor-pointer"
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>+ Register New User</span>
        </button>
      </div>

      {/* Role Context Bar & Dual Connection Status */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-mono">
        {/* User Trader Wallet Card */}
        <div
          className={`p-3.5 rounded-[4px] border transition-all ${
            activeRole === 'User'
              ? 'bg-[#00ff88]/5 border-[#00ff88]/40 shadow-[0_0_12px_rgba(0,255,136,0.1)]'
              : 'bg-[#0f0f11] border-[#222224]'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-[2px] bg-[#00ff88]/10 border border-[#00ff88]/30 flex items-center justify-center text-[#00ff88]">
                <User className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  <span>User / Trader External Wallet</span>
                  {userWallet.isConnected && (
                    <span className="text-[9px] bg-[#00ff88]/20 text-[#00ff88] px-1 py-0.2 rounded font-mono">
                      CONNECTED
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-[#808080]">
                  75% Net Profit Share & Non-Custodial Gas EOA
                </div>
              </div>
            </div>

            <button
              onClick={() => setActiveRole('User')}
              className={`px-2.5 py-1 rounded-[2px] text-[10px] font-bold uppercase transition-all cursor-pointer ${
                activeRole === 'User'
                  ? 'bg-[#00ff88] text-black font-bold'
                  : 'bg-[#18181c] text-[#808080] hover:text-white'
              }`}
            >
              {activeRole === 'User' ? 'ACTIVE VIEW' : 'VIEW USER'}
            </button>
          </div>

          <div className="mt-3 pt-2.5 border-t border-[#222224] flex items-center justify-between text-xs">
            {userWallet.isConnected ? (
              <div className="flex items-center justify-between w-full">
                <span className="font-mono text-white text-[11px]">
                  {truncateAddress(userWallet.address, 6, 4)} ({userWallet.nativeBalance.toFixed(3)} {selectedNetwork.nativeCurrency.symbol})
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => openWalletModal('User')}
                    className="text-[10px] text-[#00ff88] hover:underline cursor-pointer"
                  >
                    Switch
                  </button>
                  <button
                    onClick={() => disconnectWallet('User')}
                    className="text-[10px] text-[#ff4444] hover:underline cursor-pointer"
                  >
                    Disconnect
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => openWalletModal('User')}
                className="w-full py-1.5 bg-[#00ff88]/15 hover:bg-[#00ff88]/25 text-[#00ff88] border border-[#00ff88]/40 rounded-[2px] text-xs font-bold uppercase cursor-pointer"
              >
                + Connect User External Wallet
              </button>
            )}
          </div>
        </div>

        {/* Admin Multisig Wallet Card */}
        <div
          className={`p-3.5 rounded-[4px] border transition-all ${
            activeRole === 'Admin'
              ? 'bg-[#ffb300]/5 border-[#ffb300]/40 shadow-[0_0_12px_rgba(255,179,0,0.1)]'
              : 'bg-[#0f0f11] border-[#222224]'
          }`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-[2px] bg-[#ffb300]/10 border border-[#ffb300]/30 flex items-center justify-center text-[#ffb300]">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  <span>Admin / Multisig Treasury Wallet</span>
                  {adminWallet.isConnected && (
                    <span className="text-[9px] bg-[#ffb300]/20 text-[#ffb300] px-1 py-0.2 rounded font-mono">
                      CONNECTED
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-[#808080]">
                  25% Protocol Admin Fee Vault & Governance
                </div>
              </div>
            </div>

            <button
              onClick={() => setActiveRole('Admin')}
              className={`px-2.5 py-1 rounded-[2px] text-[10px] font-bold uppercase transition-all cursor-pointer ${
                activeRole === 'Admin'
                  ? 'bg-[#ffb300] text-black font-bold'
                  : 'bg-[#18181c] text-[#808080] hover:text-white'
              }`}
            >
              {activeRole === 'Admin' ? 'ACTIVE VIEW' : 'VIEW ADMIN'}
            </button>
          </div>

          <div className="mt-3 pt-2.5 border-t border-[#222224] flex items-center justify-between text-xs">
            {adminWallet.isConnected ? (
              <div className="flex items-center justify-between w-full">
                <span className="font-mono text-white text-[11px]">
                  {truncateAddress(adminWallet.address, 6, 4)} ({adminWallet.nativeBalance.toFixed(3)} {selectedNetwork.nativeCurrency.symbol})
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => openWalletModal('Admin')}
                    className="text-[10px] text-[#ffb300] hover:underline cursor-pointer"
                  >
                    Switch
                  </button>
                  <button
                    onClick={() => disconnectWallet('Admin')}
                    className="text-[10px] text-[#ff4444] hover:underline cursor-pointer"
                  >
                    Disconnect
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => openWalletModal('Admin')}
                className="w-full py-1.5 bg-[#ffb300]/15 hover:bg-[#ffb300]/25 text-[#ffb300] border border-[#ffb300]/40 rounded-[2px] text-xs font-bold uppercase cursor-pointer"
              >
                + Connect Admin External Key
              </button>
            )}
          </div>
        </div>
      </div>

      {/* View Content According to Active Tab */}
      {activeTab === 'cloud_perpetual' && (
        <CloudPerpetualTradingCard />
      )}

      {activeTab === 'optimizer' && (
        <GasFeesOptimizer />
      )}

      {/* Multi-Chain Gas Station */}
      {activeTab === 'inventory' && (
        <div className="bg-[#0f0f11] border border-[#222224] rounded-[4px] p-4 space-y-3 font-mono">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#222224] pb-2 gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-xs text-white uppercase tracking-wider">
                  {activeRole} Gas Inventory across EVM Chains
                </h3>
                <span className={`text-[9px] px-1.5 py-0.2 rounded font-bold ${activeRole === 'Admin' ? 'bg-[#ffb300]/20 text-[#ffb300]' : 'bg-[#00ff88]/20 text-[#00ff88]'}`}>
                  {activeRole} CONTEXT
                </span>
              </div>
              <p className="text-[10px] text-[#808080]">
                Native gas balances for atomic flash-loan bundle dispatch on {selectedNetwork.name}
              </p>
            </div>
            
            <button
              onClick={handleRefreshBalance}
              disabled={isRefreshing || !currentRoleWallet.isConnected}
              className="px-2.5 py-1 bg-[#18181c] hover:bg-[#222224] border border-[#222224] text-[#00d1ff] rounded-[3px] text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>Refresh Balances</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {SUPPORTED_NETWORKS.map((net) => {
              const gas = currentRoleWallet.gasTokens[net.id] || 0;
              const isSelected = selectedNetwork.id === net.id;
              const isLow = gas < 0.05;

              return (
                <div
                  key={net.id}
                  className={`p-3 rounded-[3px] border transition-colors ${
                    isSelected
                      ? activeRole === 'Admin'
                        ? 'bg-[#18181c] border-[#ffb300]/40'
                        : 'bg-[#18181c] border-[#00ff88]/40'
                      : 'bg-[#141416] border-[#222224] hover:border-[#333338]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className="text-base">{net.icon}</span>
                      <span className="font-bold text-xs text-white">{net.name}</span>
                    </div>
                    <span className="text-[10px] text-[#808080]">{net.avgGasGwei} Gwei</span>
                  </div>

                  <div className="mt-2 flex items-baseline justify-between">
                    <span className="text-[10px] text-[#808080] uppercase">Balance:</span>
                    <span className="font-bold text-sm text-white">
                      {gas.toFixed(4)} {net.nativeCurrency.symbol}
                    </span>
                  </div>

                  <div className="mt-2 pt-2 border-t border-[#222224] flex items-center justify-between text-xs">
                    {isSelected ? (
                      <span className="status-chip-optimal text-[9px] px-1.5 py-0.2 rounded-[2px] font-bold">
                        ACTIVE
                      </span>
                    ) : (
                      <button
                        onClick={() => switchNetwork(net.id)}
                        className="text-[11px] text-[#00d1ff] hover:underline cursor-pointer"
                      >
                        Select →
                      </button>
                    )}
                    {isLow && (
                      <span className="text-[9px] text-[#ff4444] font-bold flex items-center gap-1">
                        <AlertTriangle className="w-2.5 h-2.5" />
                        <span>LOW GAS</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Live ERC-20 & Stablecoin Portfolio queried via On-Chain RPC */}
          <div className="mt-3 pt-3 border-t border-[#222224] space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#00d1ff]" />
                <span>On-Chain ERC-20 &amp; Stablecoin Holdings ({selectedNetwork.shortName})</span>
              </span>
              <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${
                executionMode === 'MAINNET_LIVE'
                  ? 'bg-[#dc2626]/20 text-[#fca5a5] border border-[#ef4444]/40'
                  : 'bg-[#0284c7]/20 text-[#38bdf8] border border-[#38bdf8]/40'
              }`}>
                {executionMode === 'MAINNET_LIVE' ? 'MAINNET LIVE MODE' : 'PAPER SIM MODE'}
              </span>
            </div>

            {walletTokenBalances.length === 0 ? (
              <div className="p-3 rounded-[3px] bg-[#141416] border border-[#222224] text-[11px] text-[#808080]">
                {currentRoleWallet.isConnected
                  ? `Connect an EVM external or watch-only address on ${selectedNetwork.name} to query live USDC, USDT, and WETH balances via RPC.`
                  : 'Connect a wallet above to query live ERC-20 token balances.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {walletTokenBalances.map((tok) => (
                  <div
                    key={`${tok.networkId}-${tok.symbol}`}
                    className="p-2.5 rounded-[3px] bg-[#141416] border border-[#222224] flex items-center justify-between"
                  >
                    <div>
                      <div className="font-bold text-xs text-white">{tok.symbol}</div>
                      <div className="text-[9px] text-[#808080]">{truncateAddress(tok.address, 6, 4)}</div>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="font-bold text-xs text-[#00ff88]">
                        {tok.balance.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                      </div>
                      <div className="text-[10px] text-[#808080]">{formatUsd(tok.usdValue)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Token Approval & Revocation Manager */}
      {activeTab === 'allowances' && (
      <div className="bg-[#0f0f11] border border-[#222224] rounded-[4px] overflow-hidden font-mono">
        <div className="p-3 bg-[#0c0c0e] border-b border-[#222224] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-xs text-white uppercase tracking-wider">ERC20 Allowances &amp; On-Chain Revocation Tool</h3>
            <p className="text-[10px] text-[#808080]">
              Live `allowance(owner, spender)` telemetry &amp; EIP-1193 `approve(spender, 0)` revocation on {selectedNetwork.name}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => refreshTokenAllowances()}
              disabled={isRefreshingAllowances}
              className="px-2.5 py-1 bg-[#18181c] hover:bg-[#222224] border border-[#222224] text-[#00d1ff] rounded-[3px] text-[10px] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${isRefreshingAllowances ? 'animate-spin' : ''}`} />
              <span>{isRefreshingAllowances ? 'Syncing RPC...' : 'Sync On-Chain Allowances'}</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#e0e0e0]">
            <thead className="bg-[#0c0c0e] text-[10px] text-[#808080] uppercase tracking-wider border-b border-[#222224]">
              <tr>
                <th className="py-2.5 px-3">Token</th>
                <th className="py-2.5 px-3">Spender Router</th>
                <th className="py-2.5 px-3">Allowance</th>
                <th className="py-2.5 px-3">Audit Level / Source</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222224]">
              {tokenAllowances.map((allowance, idx) => (
                <tr key={`${allowance.tokenSymbol}-${allowance.spenderAddress}-${idx}`} className="hover:bg-[#141416] transition-colors">
                  <td className="py-2.5 px-3">
                    <div className="font-bold text-white text-[11px]">{allowance.tokenSymbol}</div>
                    <div className="text-[10px] text-[#808080]">
                      {truncateAddress(allowance.tokenAddress, 8, 6)}
                    </div>
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="font-semibold text-slate-200">{allowance.spenderName}</div>
                    <div className="text-[10px] text-[#808080]">
                      {truncateAddress(allowance.spenderAddress, 8, 6)}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-white">
                    {allowance.allowance}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {allowance.riskLevel === 'SAFE' ? (
                        <span className="status-chip-optimal text-[9px] px-1.5 py-0.5 rounded-[2px] inline-flex items-center gap-1">
                          <CheckCircle2 className="w-2.5 h-2.5" />
                          <span>VERIFIED / SAFE</span>
                        </span>
                      ) : (
                        <span className="status-chip-warn text-[9px] px-1.5 py-0.5 rounded-[2px] inline-flex items-center gap-1">
                          <AlertTriangle className="w-2.5 h-2.5" />
                          <span>REVOKE SUGGESTED</span>
                        </span>
                      )}
                      <span className={`text-[9px] px-1.5 py-0.5 rounded-[2px] font-bold ${
                        allowance.source === 'ON_CHAIN_RPC'
                          ? 'bg-[#00d1ff]/15 text-[#00d1ff] border border-[#00d1ff]/30'
                          : 'bg-[#1a1a1f] text-[#808080] border border-[#2a2a32]'
                      }`}>
                        {allowance.source === 'ON_CHAIN_RPC' ? 'ON-CHAIN RPC' : 'PAPER SIM'}
                      </span>
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      onClick={() => revokeAllowance(allowance.tokenSymbol, allowance.spenderAddress)}
                      disabled={allowance.allowance === '0'}
                      className="px-2.5 py-1 bg-[#16161a] hover:bg-[#ff4444]/20 hover:text-[#ff4444] border border-[#222224] text-[#e0e0e0] rounded-[3px] text-[11px] font-bold cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Revoke (Set 0)
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      )}
    </div>
  );
};
