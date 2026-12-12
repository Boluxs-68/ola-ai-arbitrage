import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { formatUsd } from '../utils/arbitrageMath';
import { MevEfficiencyD3Chart } from './MevEfficiencyD3Chart';
import { SmartContractDeployerModal } from './SmartContractDeployerModal';
import { DeploymentReadinessModal } from './DeploymentReadinessModal';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Cloud,
  Cpu,
  Database,
  DollarSign,
  FileCheck2,
  FileCode,
  Flame,
  Globe,
  KeyRound,
  Lock,
  Radio,
  RefreshCw,
  RotateCcw,
  Server,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from 'lucide-react';

export const AdminDashboard: React.FC = () => {
  const {
    systemHealth,
    toggleGlobalCircuitBreaker,
    adminWallet,
    openWalletModal,
    currentUser,
    openAuthModal,
    gcpBudgetStatus,
    checkGcpBudgetNow,
    updateGcpBudgetConfig,
    simulateGcpBudgetSpike,
    acknowledgeGcpBudgetAlert,
    resetGcpBudgetSimulation,
  } = useApp();
  const isAdmin = currentUser?.role === 'Admin';
  const [limitInput, setLimitInput] = useState<number>(gcpBudgetStatus.dailyLimitUsd);
  const [thresholdInput, setThresholdInput] = useState<number>(gcpBudgetStatus.thresholdPct);
  const [isBudgetBusy, setIsBudgetBusy] = useState<boolean>(false);
  const [isContractAuditOpen, setIsContractAuditOpen] = useState<boolean>(false);
  const [isReadinessOpen, setIsReadinessOpen] = useState<boolean>(false);

  useEffect(() => {
    setLimitInput(gcpBudgetStatus.dailyLimitUsd);
    setThresholdInput(gcpBudgetStatus.thresholdPct);
  }, [gcpBudgetStatus.dailyLimitUsd, gcpBudgetStatus.thresholdPct]);

  const handleSaveBudgetConfig = async () => {
    setIsBudgetBusy(true);
    await updateGcpBudgetConfig(Math.max(10, limitInput), Math.min(100, Math.max(10, thresholdInput)));
    setIsBudgetBusy(false);
  };

  const handleRunBudgetCheck = async () => {
    setIsBudgetBusy(true);
    await checkGcpBudgetNow();
    setIsBudgetBusy(false);
  };

  const handleSimulateSpike = async () => {
    setIsBudgetBusy(true);
    await simulateGcpBudgetSpike(87.4);
    setIsBudgetBusy(false);
  };

  return (
    <div id="admin-dashboard-root" className="space-y-4 py-4 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto text-[#0c2340] font-sans">
      {/* Header & Global Circuit Breaker Control */}
      <div className="bg-[#ffffff] border border-[#cde0f3] rounded-[6px] p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 font-mono shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-[#0c2340] uppercase tracking-wider">MEV Telemetry & Node Cluster</h2>
            <span className="text-[10px] bg-[#0284c7]/10 text-[#0284c7] border border-[#0284c7]/30 px-2 py-0.5 rounded font-bold">
              ADMIN CLUSTER OPS
            </span>
          </div>
          <p className="text-[11px] text-[#627d98] mt-0.5">
            Private block builder relays, parallel execution workers, and treasury timelock telemetry.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            id="admin-contract-audit-btn"
            onClick={() => setIsContractAuditOpen(true)}
            className="px-3 py-1.5 bg-[#0284c7]/10 hover:bg-[#0284c7]/20 text-[#0284c7] border border-[#0284c7]/30 rounded-[4px] text-xs font-bold uppercase transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
          >
            <FileCode className="w-3.5 h-3.5" />
            <span>Contract V4 &amp; Rules</span>
          </button>

          <button
            id="admin-readiness-audit-btn"
            onClick={() => setIsReadinessOpen(true)}
            className="px-3 py-1.5 bg-[#059669]/10 hover:bg-[#059669]/20 text-[#047857] border border-[#059669]/30 rounded-[4px] text-xs font-bold uppercase transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
          >
            <FileCheck2 className="w-3.5 h-3.5" />
            <span>Security Audit</span>
          </button>

          {!isAdmin && (
            <button
              id="admin-dashboard-login-btn"
              onClick={() => openAuthModal('Admin')}
              className="px-3 py-1.5 bg-[#fef3c7] hover:bg-[#fde68a] text-[#b45309] border border-[#d97706] rounded-[4px] text-xs font-bold uppercase transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Sign In as Admin</span>
            </button>
          )}

          <button
            id="toggle-circuit-breaker-btn"
            onClick={toggleGlobalCircuitBreaker}
            className={`px-3 py-1.5 rounded-[4px] text-xs font-bold uppercase transition-all cursor-pointer flex items-center gap-1.5 shadow-xs ${
              systemHealth.globalCircuitBreaker
                ? 'bg-[#059669] text-white border border-[#059669]'
                : 'bg-[#dc2626]/10 border border-[#dc2626]/30 text-[#dc2626] hover:bg-[#dc2626]/20'
            }`}
          >
            <AlertOctagon className="w-3.5 h-3.5" />
            <span>
              {systemHealth.globalCircuitBreaker
                ? 'Release Circuit Breaker (Resume Platform)'
                : 'Trigger Global Circuit Breaker (Pause All)'}
            </span>
          </button>
        </div>
      </div>

      {/* Private MEV Relays & RPC Health Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5 font-mono">
        {Object.entries(systemHealth.relayStatus).map(([key, val]) => {
          const relay = val as { status: string; latencyMs: number };
          return (
            <div key={key} className="bg-[#0f0f11] border border-[#222224] rounded-[4px] p-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-white capitalize text-[11px]">
                  {key.replace(/([A-Z])/g, ' $1')}
                </span>
                <span className="status-chip-optimal text-[9px] px-1.5 py-0.2 rounded-[2px] inline-flex items-center gap-1">
                  <CheckCircle2 className="w-2.5 h-2.5" />
                  <span>{relay.status}</span>
                </span>
              </div>
              <div className="flex items-baseline justify-between pt-1">
                <span className="text-[10px] text-[#808080] uppercase">Builder Latency:</span>
                <span className="font-bold text-[#00ff88] text-xs">{relay.latencyMs}ms</span>
              </div>
              <div className="text-[9px] text-[#55555c]">Direct Mempool Tunnel</div>
            </div>
          );
        })}
      </div>

      {/* Real-time D3.js MEV Bribe Efficiency & Bundle Success Rates */}
      <MevEfficiencyD3Chart />

      {/* Firebase Cloud Function: GCP Daily Budget Monitor (80% Threshold Alert) */}
      <div id="gcp-budget-monitor-card" className="bg-[#0f0f11] border border-[#222224] rounded-[4px] p-4 space-y-4 font-mono">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between border-b border-[#222224] pb-3 gap-3">
          <div className="flex items-start gap-2.5">
            <div className={`w-8 h-8 rounded-[3px] border flex items-center justify-center shrink-0 ${
              gcpBudgetStatus.exceeded80Pct
                ? 'bg-[#dc2626]/15 border-[#dc2626]/50 text-[#f87171]'
                : 'bg-[#0284c7]/15 border-[#0284c7]/40 text-[#38bdf8]'
            }`}>
              <Cloud className="w-4 h-4" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-bold text-xs text-white uppercase tracking-wider">
                  Firebase Cloud Function: GCP Daily Budget Monitor
                </h3>
                <span className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase ${
                  gcpBudgetStatus.exceeded80Pct
                    ? 'bg-[#dc2626]/20 text-[#f87171] border border-[#dc2626]/40 animate-pulse'
                    : 'bg-[#059669]/20 text-[#34d399] border border-[#059669]/40'
                }`}>
                  {gcpBudgetStatus.exceeded80Pct
                    ? `ALERT: >${gcpBudgetStatus.thresholdPct}% SPEND (${gcpBudgetStatus.utilizationPct.toFixed(1)}%)`
                    : `HEALTHY (${gcpBudgetStatus.utilizationPct.toFixed(1)}% USED)`}
                </span>
              </div>
              <p className="text-[10px] text-[#808080] mt-0.5">
                Function: <span className="text-[#38bdf8]">{gcpBudgetStatus.cloudFunctionName}</span> • Schedule:{' '}
                <span className="text-[#e0e0e0]">{gcpBudgetStatus.scheduleExpression}</span> • Pub/Sub:{' '}
                <span className="text-[#e0e0e0]">{gcpBudgetStatus.pubsubTopic}</span> • DB:{' '}
                <span className="text-[#e0e0e0]">{gcpBudgetStatus.projectId}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              id="gcp-budget-check-now-btn"
              onClick={handleRunBudgetCheck}
              disabled={isBudgetBusy}
              className="px-2.5 py-1 bg-[#1e293b] hover:bg-[#334155] text-[#e2e8f0] border border-[#475569] rounded-[3px] text-[10px] font-bold uppercase cursor-pointer flex items-center gap-1 disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${isBudgetBusy ? 'animate-spin' : ''}`} />
              <span>Run Check Now</span>
            </button>
            <button
              id="gcp-budget-simulate-spike-btn"
              onClick={handleSimulateSpike}
              disabled={isBudgetBusy}
              className="px-2.5 py-1 bg-[#d97706]/20 hover:bg-[#d97706]/30 text-[#fbbf24] border border-[#d97706]/50 rounded-[3px] text-[10px] font-bold uppercase cursor-pointer flex items-center gap-1 disabled:opacity-50"
            >
              <BellRing className="w-3 h-3" />
              <span>Test &gt;80% Toast Alert</span>
            </button>
            <button
              id="gcp-budget-reset-btn"
              onClick={() => resetGcpBudgetSimulation()}
              disabled={isBudgetBusy}
              className="px-2.5 py-1 bg-[#16161a] hover:bg-[#222224] text-[#9ca3af] border border-[#333338] rounded-[3px] text-[10px] font-bold uppercase cursor-pointer flex items-center gap-1 disabled:opacity-50"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* Utilization Meter with 80% Marker + Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-center">
          <div className="lg:col-span-2 bg-[#141416] border border-[#222224] rounded-[3px] p-3 space-y-2.5">
            <div className="flex items-baseline justify-between text-xs">
              <div>
                <span className="text-[#808080] uppercase text-[10px]">Daily Spend: </span>
                <span className="text-base font-bold text-white">${gcpBudgetStatus.dailySpendUsd.toFixed(2)}</span>
                <span className="text-[#808080] text-[11px]"> / ${gcpBudgetStatus.dailyLimitUsd.toFixed(2)} Daily Limit</span>
              </div>
              <div className={`font-bold text-xs ${gcpBudgetStatus.exceeded80Pct ? 'text-[#f87171]' : 'text-[#34d399]'}`}>
                {gcpBudgetStatus.utilizationPct.toFixed(2)}% Consumed
              </div>
            </div>

            <div className="relative w-full h-3 bg-[#1e1e24] rounded-full overflow-hidden border border-[#2d2d35]">
              <div
                className={`h-full transition-all duration-300 ${
                  gcpBudgetStatus.utilizationPct >= 95
                    ? 'bg-[#ef4444]'
                    : gcpBudgetStatus.utilizationPct > gcpBudgetStatus.thresholdPct
                    ? 'bg-[#f59e0b]'
                    : 'bg-[#10b981]'
                }`}
                style={{ width: `${Math.min(100, gcpBudgetStatus.utilizationPct)}%` }}
              />
              {/* 80% Threshold Marker */}
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-white/90 shadow-[0_0_6px_rgba(255,255,255,0.9)]"
                style={{ left: `${Math.min(99, gcpBudgetStatus.thresholdPct)}%` }}
                title={`${gcpBudgetStatus.thresholdPct}% Alert Threshold`}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[10px]">
              <div className="bg-[#0c0c0e] border border-[#222224] rounded px-2 py-1.5">
                <div className="text-[#808080]">Cloud Run</div>
                <div className="text-white font-bold">${gcpBudgetStatus.breakdown.cloudRunUsd.toFixed(2)}</div>
              </div>
              <div className="bg-[#0c0c0e] border border-[#222224] rounded px-2 py-1.5">
                <div className="text-[#808080]">Firestore DB</div>
                <div className="text-white font-bold">${gcpBudgetStatus.breakdown.firestoreUsd.toFixed(2)}</div>
              </div>
              <div className="bg-[#0c0c0e] border border-[#222224] rounded px-2 py-1.5">
                <div className="text-[#808080]">Gemini AI Engine</div>
                <div className="text-white font-bold">${gcpBudgetStatus.breakdown.geminiAiUsd.toFixed(2)}</div>
              </div>
              <div className="bg-[#0c0c0e] border border-[#222224] rounded px-2 py-1.5">
                <div className="text-[#808080]">RPC / Egress</div>
                <div className="text-white font-bold">${gcpBudgetStatus.breakdown.networkEgressUsd.toFixed(2)}</div>
              </div>
            </div>
          </div>

          {/* Threshold Configuration */}
          <div className="bg-[#141416] border border-[#222224] rounded-[3px] p-3 space-y-2.5 text-[11px]">
            <div className="text-[10px] font-bold uppercase text-[#9ca3af]">Threshold Settings</div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[9px] text-[#808080] uppercase mb-1">Daily Limit ($)</label>
                <input
                  id="gcp-daily-limit-input"
                  type="number"
                  min={10}
                  step={10}
                  value={limitInput}
                  onChange={(e) => setLimitInput(Number(e.target.value))}
                  className="w-full bg-[#0c0c0e] border border-[#2d2d35] rounded px-2 py-1 text-white text-xs"
                />
              </div>
              <div>
                <label className="block text-[9px] text-[#808080] uppercase mb-1">Alert At (%)</label>
                <input
                  id="gcp-threshold-pct-input"
                  type="number"
                  min={10}
                  max={100}
                  step={5}
                  value={thresholdInput}
                  onChange={(e) => setThresholdInput(Number(e.target.value))}
                  className="w-full bg-[#0c0c0e] border border-[#2d2d35] rounded px-2 py-1 text-white text-xs"
                />
              </div>
            </div>
            <button
              id="gcp-save-budget-config-btn"
              onClick={handleSaveBudgetConfig}
              disabled={isBudgetBusy}
              className="w-full py-1.5 bg-[#0284c7] hover:bg-[#0369a1] text-white rounded-[3px] text-[10px] font-bold uppercase cursor-pointer disabled:opacity-50"
            >
              Save Budget &amp; 80% Alert Rule
            </button>
          </div>
        </div>

        {/* Active / Recent Cloud Function Budget Alerts */}
        {gcpBudgetStatus.alerts.length > 0 && (
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between text-[10px] text-[#9ca3af] uppercase">
              <span>Dispatched Cloud Function Budget Alerts ({gcpBudgetStatus.alerts.length})</span>
              <span>Synced via Firestore /admin_alerts</span>
            </div>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {gcpBudgetStatus.alerts.map((alert) => (
                <div
                  key={alert.id}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-[3px] border text-[11px] ${
                    alert.acknowledged
                      ? 'bg-[#121215] border-[#222224] text-[#808080]'
                      : 'bg-[#dc2626]/10 border-[#dc2626]/40 text-[#fecaca]'
                  }`}
                >
                  <div className="space-y-0.5">
                    <div className="font-bold flex items-center gap-1.5">
                      <AlertTriangle className={`w-3.5 h-3.5 ${alert.acknowledged ? 'text-[#6b7280]' : 'text-[#fbbf24]'}`} />
                      <span>{alert.title}</span>
                      <span className="text-[9px] px-1 py-0.2 rounded bg-black/30 text-[#9ca3af]">
                        {alert.sourceFunction}
                      </span>
                    </div>
                    <div className="text-[10px] opacity-90">{alert.message}</div>
                  </div>
                  {!alert.acknowledged ? (
                    <button
                      onClick={() => acknowledgeGcpBudgetAlert(alert.id)}
                      className="px-2.5 py-1 bg-[#16161a] hover:bg-[#222224] text-white border border-[#4b5563] rounded text-[10px] font-bold uppercase cursor-pointer shrink-0"
                    >
                      Acknowledge
                    </button>
                  ) : (
                    <span className="text-[9px] text-[#34d399] font-bold uppercase shrink-0">Acknowledged</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Treasury & Fee Wallet Multisig Section */}
      <div className="bg-[#0f0f11] border border-[#222224] rounded-[4px] p-4 space-y-3 font-mono">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#222224] pb-2 gap-2">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#ffb300]" />
            <h3 className="font-bold text-xs text-white uppercase tracking-wider">Treasury & 25% Admin Fee Pool</h3>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-[#808080]">Gnosis Safe 3-of-5 Multisig</span>
            <button
              id="admin-dashboard-connect-wallet-btn"
              onClick={() => openWalletModal('Admin')}
              className="px-2.5 py-1 bg-[#ffb300]/15 hover:bg-[#ffb300]/25 text-[#ffb300] border border-[#ffb300]/40 rounded-[2px] text-[10px] font-bold uppercase transition-all cursor-pointer flex items-center gap-1"
            >
              <KeyRound className="w-3 h-3" />
              <span>{adminWallet.isConnected ? 'Manage Admin Key' : 'Connect Admin External Key'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-[#141416] p-3 rounded-[3px] border border-[#222224] space-y-0.5">
            <div className="text-[10px] text-[#808080] uppercase">Total Accumulated Fees</div>
            <div className="text-lg font-bold text-[#00ff88]">
              {formatUsd(systemHealth.treasury.accumulatedAdminFeeUsd)}
            </div>
            <div className="text-[9px] text-[#55555c]">25% cut from profitable trades</div>
          </div>

          <div className="bg-[#141416] p-3 rounded-[3px] border border-[#222224] space-y-0.5">
            <div className="text-[10px] text-[#808080] uppercase">Available to Distribute</div>
            <div className="text-lg font-bold text-[#ffb300]">
              {formatUsd(systemHealth.treasury.availableToDistributeUsd)}
            </div>
            <div className="text-[9px] text-[#55555c]">48-Hour Timelock Enforced</div>
          </div>

          <div className="bg-[#141416] p-3 rounded-[3px] border border-[#222224] space-y-0.5">
            <div className="text-[10px] text-[#808080] uppercase">Multisig Treasury EOA / Safe</div>
            <div className="text-xs text-white truncate font-bold">
              {adminWallet.isConnected ? adminWallet.address : systemHealth.treasury.multisigAddress}
            </div>
            <div className="text-[9px] text-[#55555c] flex items-center justify-between">
              <span>{adminWallet.isConnected ? (adminWallet.isExternal ? 'Active Hardware/Web3 Key' : 'Simulated Admin Key') : `Threshold: ${systemHealth.treasury.threshold}`}</span>
              {adminWallet.isConnected && <span className="text-[#00ff88] font-bold">READY</span>}
            </div>
          </div>
        </div>
      </div>

      {/* Strategy Worker Clusters */}
      <div className="bg-[#0f0f11] border border-[#222224] rounded-[4px] overflow-hidden font-mono">
        <div className="p-3 bg-[#0c0c0e] border-b border-[#222224] flex items-center justify-between">
          <div>
            <h3 className="font-bold text-xs text-white uppercase tracking-wider">Strategy Execution Workers</h3>
            <p className="text-[10px] text-[#808080]">Isolated nonce queues and chain-specific workers</p>
          </div>
          <span className="status-chip-optimal text-[9px] px-2 py-0.5 rounded-[2px] font-bold">
            5 NODES ONLINE
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#e0e0e0]">
            <thead className="bg-[#0c0c0e] text-[10px] text-[#808080] uppercase tracking-wider border-b border-[#222224]">
              <tr>
                <th className="py-2.5 px-3">Worker ID</th>
                <th className="py-2.5 px-3">Network</th>
                <th className="py-2.5 px-3">Active Fork Sims</th>
                <th className="py-2.5 px-3">Block Height</th>
                <th className="py-2.5 px-3">Memory</th>
                <th className="py-2.5 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222224]">
              {systemHealth.strategyWorkers.map((worker) => (
                <tr key={worker.workerId} className="hover:bg-[#141416] transition-colors">
                  <td className="py-2.5 px-3 font-semibold text-white">{worker.workerId}</td>
                  <td className="py-2.5 px-3 font-bold text-[#00d1ff] uppercase">{worker.networkId}</td>
                  <td className="py-2.5 px-3 text-[#e0e0e0]">{worker.activeSimulations} concurrent</td>
                  <td className="py-2.5 px-3 text-[#808080]">#{worker.lastBlockProcessed}</td>
                  <td className="py-2.5 px-3 text-[#808080]">{worker.memUsageMb.toFixed(0)} MB</td>
                  <td className="py-2.5 px-3">
                    <span className="status-chip-optimal text-[9px] px-1.5 py-0.2 rounded-[2px] inline-flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#00ff88] animate-pulse" />
                      <span>{worker.status}</span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <SmartContractDeployerModal
        isOpen={isContractAuditOpen}
        onClose={() => setIsContractAuditOpen(false)}
        initialTab="audit"
      />
      <DeploymentReadinessModal
        isOpen={isReadinessOpen}
        onClose={() => setIsReadinessOpen(false)}
      />
    </div>
  );
};
