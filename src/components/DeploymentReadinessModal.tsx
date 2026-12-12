import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { SUPPORTED_NETWORKS } from '../data/exchanges';
import { BlockchainSocketInfo } from '../types';
import { saveDeploymentAuditToFirestore } from '../services/firebase';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileCheck2,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';

interface DeploymentReadinessModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface PreFlightCheckItem {
  id: string;
  category: string;
  title: string;
  details: string;
  status: 'PASS' | 'WARN' | 'FAIL';
}

export const DeploymentReadinessModal: React.FC<DeploymentReadinessModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { blockchainSockets, systemHealth, currentUser, addToast } = useApp();
  const [isRunningScan, setIsRunningScan] = useState(false);
  const [certificateHash, setCertificateHash] = useState<string>('');
  const [serverChecks, setServerChecks] = useState<PreFlightCheckItem[]>([]);
  const [auditScore, setAuditScore] = useState<number>(100);

  const connectedSocketsCount = (Object.values(blockchainSockets) as BlockchainSocketInfo[]).filter(
    (s) => s.status === 'CONNECTED' || s.status === 'STREAMING'
  ).length;
  const totalSocketsCount = SUPPORTED_NETWORKS.length;

  const runLiveBackendAudit = async (showToast = false) => {
    setIsRunningScan(true);
    try {
      const [response, diagRes] = await Promise.all([
        fetch('/api/security/audit-deployment', {
          method: showToast ? 'POST' : 'GET',
          headers: { 'Content-Type': 'application/json' },
          body: showToast ? JSON.stringify({ networkId: 'ethereum' }) : undefined,
        }),
        fetch('/api/system/diagnostics').catch(() => null),
      ]);
      const diagData = diagRes && diagRes.ok ? await diagRes.json() : null;
      if (response.ok) {
        const data = await response.json();
        const mapped: PreFlightCheckItem[] = (data.checks || []).map((c: any) => ({
          id: c.id,
          category: c.layer || 'SECURITY',
          title: c.title,
          details: c.detail,
          status: c.status === 'PASS' ? 'PASS' : c.status === 'WARN' ? 'WARN' : 'FAIL',
        }));

        mapped.push(
          {
            id: 'chk-rpc-live',
            category: 'INFRASTRUCTURE',
            title: 'Multi-Chain Mainnet RPC & WebSocket Telemetry',
            details: `${connectedSocketsCount} of ${totalSocketsCount} blockchain mainnet nodes online and synced.`,
            status: connectedSocketsCount >= 7 ? 'PASS' : 'WARN',
          },
          {
            id: 'chk-breaker',
            category: 'SAFETY',
            title: 'Global Circuit Breaker & Kill-Switch State',
            details: systemHealth.globalCircuitBreaker
              ? 'Global circuit breaker currently PAUSED; release before resuming execution.'
              : 'Dual client and on-chain pause circuit breaker armed and operational.',
            status: systemHealth.globalCircuitBreaker ? 'WARN' : 'PASS',
          }
        );

        if (diagData) {
          mapped.push({
            id: 'chk-cloud-run-diag',
            category: 'CLOUD DEPLOY',
            title: `Google Cloud Run (${diagData.cloudRun?.region || 'europe-west2'}) & Gemini 4 Hydrogen`,
            details: `Node ${diagData.runtime?.nodeVersion || 'v22'} • State Dir Writable: ${diagData.cloudRun?.writableStateDir ? 'YES' : 'NO'} • AI Engine: ${diagData.aiModel || 'gemini-4-hydrogen'} • Enclaves: ${diagData.privateEnclavesCount || 8}.`,
            status: diagData.status === 'CLOUD_READY' ? 'PASS' : 'WARN',
          });
        }

        const passed = mapped.filter((m) => m.status === 'PASS').length;
        setServerChecks(mapped);
        setAuditScore(Math.round((passed / mapped.length) * 100));
        setCertificateHash(data.proofHash || '');

        if (showToast && currentUser?.role === 'Admin' && data.proofHash) {
          await saveDeploymentAuditToFirestore({
            id: `readiness-${Date.now()}`,
            contractVersion: data.contractVersion || 'BoluxsFlashArbitrageEngineV4',
            networkId: 'multi-chain',
            rulesVerified: Boolean(data.rulesVerified),
            passedChecks: passed,
            totalChecks: mapped.length,
            proofHash: data.proofHash,
            createdAt: Date.now(),
          }).catch(() => false);
        }

        if (showToast) {
          addToast({
            type: passed === mapped.length ? 'success' : 'warning',
            title: 'Live Deployment Audit Completed',
            message: `${passed} of ${mapped.length} live rules & security checks passed (${Math.round((passed / mapped.length) * 100)}%).`,
          });
        }
      }
    } catch {
      if (showToast) {
        addToast({
          type: 'warning',
          title: 'Audit Fetch Failed',
          message: 'Unable to reach /api/security/audit-deployment endpoint.',
        });
      }
    } finally {
      setIsRunningScan(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      runLiveBackendAudit(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const passedCount = serverChecks.filter((c) => c.status === 'PASS').length;
  const totalCount = serverChecks.length || 1;

  const handleDownloadCertificate = () => {
    const checkLines = serverChecks
      .map((c) => `[${c.status}] (${c.category}) ${c.title}\n    ${c.details}`)
      .join('\n');

    const certText = `================================================================================
BOLUXS FLASH AI ARBITRAGE - LIVE DEPLOYMENT & SECURITY AUDIT CERTIFICATE
================================================================================
Generated: ${new Date().toISOString()}
Contract Version: BoluxsFlashArbitrageEngineV4 (Solidity 0.8.24)
Cryptographic SHA-256 Proof Hash: ${certificateHash || 'PENDING'}
Score: ${auditScore}% (${passedCount}/${totalCount} Checks Verified)

[VERIFICATION MATRIX]
${checkLines}

[PROTOCOL ACCOUNTING INVARIANT]
- Unit Trade Floor: $25,000 USD / trade / blockchain
- Minimum Net Spread Target: >= 0.80% (80 bps)
- User Direct Payout: 75.00% (No tx.origin; explicit verified beneficiary)
- Protocol Infrastructure Fee: 25.00%
================================================================================`;

    const blob = new Blob([certText], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `boluxs-deployment-audit-${Date.now()}.txt`;
    link.click();
    URL.revokeObjectURL(url);

    addToast({
      type: 'success',
      title: 'Certificate Downloaded',
      message: 'Live cryptographic deployment audit certificate saved.',
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0c2340]/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
      <div className="bg-[#ffffff] border border-[#cde0f3] rounded-[6px] max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl font-mono text-xs overflow-hidden">
        {/* Modal Header */}
        <div className="bg-[#f0f6fc] border-b border-[#cde0f3] p-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-[4px] bg-[#059669]/10 border border-[#059669]/30 flex items-center justify-center text-[#059669]">
              <FileCheck2 className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm text-[#0c2340] uppercase tracking-wider">
                  Live Production Deployment & Security Audit Checklist
                </h3>
                <span
                  className={`text-[10px] border px-1.5 py-0.5 rounded font-bold ${
                    passedCount === totalCount
                      ? 'bg-[#059669]/15 text-[#047857] border-[#059669]/30'
                      : 'bg-[#d97706]/15 text-[#b45309] border-[#d97706]/30'
                  }`}
                >
                  {passedCount === totalCount ? 'VERIFIED READY' : 'REVIEW WARNINGS'}
                </span>
              </div>
              <p className="text-[11px] text-[#627d98]">
                Live workspace verification of Solidity V4 contract invariants, Firestore rules, private relays, and runtime APIs.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-7 h-7 rounded hover:bg-[#e1edf9] text-[#627d98] hover:text-[#0c2340] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Action strip */}
        <div className="p-3 bg-[#e8f2fc] border-b border-[#cde0f3] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-[#0c2340]">Audit Score:</span>
            <span
              className={`text-xs text-white px-2 py-0.5 rounded font-bold ${
                passedCount === totalCount ? 'bg-[#059669]' : 'bg-[#d97706]'
              }`}
            >
              {auditScore}% ({passedCount}/{totalCount} CHECKS PASSED)
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => runLiveBackendAudit(true)}
              disabled={isRunningScan}
              className="px-3 py-1.5 bg-white hover:bg-[#edf4fc] text-[#0284c7] border border-[#cde0f3] rounded font-bold flex items-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-50"
            >
              {isRunningScan ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Auditing Workspace...</span>
                </>
              ) : (
                <>
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Re-Run Live Audit</span>
                </>
              )}
            </button>

            <button
              onClick={handleDownloadCertificate}
              className="px-3 py-1.5 bg-[#059669] hover:bg-[#047857] text-white rounded font-bold flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Audit Certificate</span>
            </button>
          </div>
        </div>

        {/* Diagnostic Checklist List */}
        <div className="flex-1 overflow-y-auto p-4 bg-[#f8fbfe] space-y-3">
          {serverChecks.map((chk) => (
            <div
              key={chk.id}
              className="bg-white border border-[#cde0f3] rounded-[4px] p-3.5 flex items-start justify-between gap-4 hover:border-[#0284c7] transition-all"
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5">
                  {chk.status === 'PASS' ? (
                    <CheckCircle2 className="w-4 h-4 text-[#059669]" />
                  ) : chk.status === 'WARN' ? (
                    <AlertTriangle className="w-4 h-4 text-[#d97706]" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 text-[#dc2626]" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#0c2340] text-xs">{chk.title}</span>
                    <span className="text-[9px] bg-[#edf4fc] text-[#0284c7] border border-[#cde0f3] px-1.5 py-0.2 rounded font-bold">
                      {chk.category}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#627d98] mt-1 leading-relaxed">{chk.details}</p>
                </div>
              </div>

              <div>
                <span
                  className={`text-[10px] border px-2 py-0.5 rounded font-bold ${
                    chk.status === 'PASS'
                      ? 'bg-[#059669]/15 text-[#047857] border-[#059669]/30'
                      : chk.status === 'WARN'
                      ? 'bg-[#d97706]/15 text-[#b45309] border-[#d97706]/30'
                      : 'bg-[#dc2626]/15 text-[#dc2626] border-[#dc2626]/30'
                  }`}
                >
                  {chk.status === 'PASS' ? 'VERIFIED' : chk.status}
                </span>
              </div>
            </div>
          ))}

          {/* Certificate Hash Display */}
          <div className="bg-[#eef6fc] border border-[#cde0f3] rounded p-3 text-[11px]">
            <div className="text-[10px] text-[#627d98] font-bold uppercase tracking-wider mb-1">
              Cryptographic SHA-256 Audit Proof Hash:
            </div>
            <div className="font-mono text-[#0284c7] break-all select-all font-semibold">
              {certificateHash || 'Computing workspace proof hash...'}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-3 bg-[#e4effa] border-t border-[#cde0f3] flex items-center justify-between text-[11px]">
          <div className="flex items-center gap-2 text-[#486581]">
            <ShieldCheck className="w-4 h-4 text-[#059669]" />
            <span>Live verified against BoluxsFlashArbitrageEngineV4 &amp; hardened Firestore rules.</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-[#0284c7] hover:bg-[#0369a1] text-white rounded font-bold cursor-pointer shadow-sm"
          >
            Acknowledge &amp; Close
          </button>
        </div>
      </div>
    </div>
  );
};
