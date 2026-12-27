import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar, ToastContainer } from './components/Navbar';
import { LandingPage } from './components/LandingPage';
import { TradeTerminal } from './components/TradeTerminal';
import { UserDashboard } from './components/UserDashboard';
import { WalletGasPage } from './components/WalletGasPage';
import { UserSettings } from './components/UserSettings';
import { AdminDashboard } from './components/AdminDashboard';
import { AdminUsersPage } from './components/AdminUsersPage';
import { AuditSecurityPage } from './components/AuditSecurityPage';
import { ConnectorsDirectory } from './components/ConnectorsDirectory';
import { AutonomousEnginePanel } from './components/AutonomousEnginePanel';
import { AutoTradeActivationModal } from './components/AutoTradeActivationModal';
import { COMPANY_NAME, COMPANY_PHONES, TigerLogo } from './components/TigerLogo';
import { Phone, ShieldCheck, Flame, Zap } from 'lucide-react';

const AppContent: React.FC = () => {
  const { activePage, theme, setActivePage, isAutoTradeModalOpen, setIsAutoTradeModalOpen } = useApp();

  const renderActivePage = () => {
    switch (activePage) {
      case 'landing':
        return <LandingPage />;
      case 'terminal':
        return <TradeTerminal />;
      case 'autonomous':
        return <AutonomousEnginePanel />;
      case 'dashboard':
        return <UserDashboard />;
      case 'wallet_gas':
        return <WalletGasPage />;
      case 'connectors':
        return <ConnectorsDirectory />;
      case 'audit_security':
        return <AuditSecurityPage />;
      case 'admin_dashboard':
        return <AdminDashboard />;
      case 'admin_users':
        return <AdminUsersPage />;
      case 'settings':
        return <UserSettings />;
      default:
        return <LandingPage />;
    }
  };

  return (
    <div className="min-h-screen bg-[#152033] text-[#f0f7ff] flex flex-col font-sans selection:bg-[#38bdf8]/30 selection:text-[#f0f7ff] relative overflow-x-hidden">
      {/* Ambient Bioluminescent Glow Orbs (Not too dark, not too light) */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="absolute -top-24 left-1/6 w-[480px] h-[480px] rounded-full bg-[#0ea5e9]/12 blur-[110px]" />
        <div className="absolute top-1/3 -right-20 w-[420px] h-[420px] rounded-full bg-[#10b981]/10 blur-[110px]" />
        <div className="absolute -bottom-28 left-1/3 w-[520px] h-[520px] rounded-full bg-[#6366f1]/10 blur-[120px]" />
      </div>

      {/* Top Navigation */}
      <Navbar />

      {/* Main Content Area */}
      <main className="flex-1 w-full pb-10 relative z-10">
        {renderActivePage()}
      </main>

      {/* Global Toast Container */}
      <ToastContainer />

      {/* Auto Trade & First Gas Activation Modal */}
      <AutoTradeActivationModal
        isOpen={isAutoTradeModalOpen}
        onClose={() => setIsAutoTradeModalOpen(false)}
      />

      {/* Technical Data Grid Footer */}
      <footer id="app-footer" className="relative z-10 bg-[#18253b]/90 backdrop-blur-md border-t border-[#38bdf8]/25 py-4 px-4 sm:px-6 lg:px-8 text-xs font-mono shadow-[0_-4px_20px_rgba(14,165,233,0.12)]">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row items-center justify-between gap-3 text-[#b0c6e0]">
          <div className="flex items-center gap-3">
            <TigerLogo size="sm" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-[#f0f7ff] uppercase">{COMPANY_NAME}</span>
                <span className="text-[10px] text-[#34d399] font-bold">★ MAINNET + PAPER MODES ★</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#b0c6e0] mt-0.5 tabular-nums">
                <Phone className="w-3 h-3 text-[#34d399]" />
                {COMPANY_PHONES.map((phone, idx) => (
                  <React.Fragment key={phone}>
                    <a href={`tel:${phone}`} className="text-[#38bdf8] hover:underline font-semibold whitespace-nowrap">
                      {phone}
                    </a>
                    {idx < COMPANY_PHONES.length - 1 && <span className="text-[#38bdf8]/40">·</span>}
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[11px]">
            <button onClick={() => setActivePage('audit_security')} className="hover:text-[#34d399] transition-colors cursor-pointer">
              Smart Contract Audits
            </button>
            <span className="text-[#38bdf8]/40">•</span>
            <button onClick={() => setActivePage('connectors')} className="hover:text-[#38bdf8] transition-colors cursor-pointer">
              25+ Connectors Directory
            </button>
            <span className="text-[#38bdf8]/40">•</span>
            <button onClick={() => setActivePage('admin_dashboard')} className="hover:text-[#fbbf24] transition-colors cursor-pointer">
              MEV Relays & Health
            </button>
          </div>

          <div className="text-[10px] text-[#b0c6e0] flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[#34d399] font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-[#34d399] animate-pulse"></span>
              NON-CUSTODIAL
            </span>
            <span className="text-[#38bdf8]/40">|</span>
            <span className="text-[#38bdf8] font-semibold">75/25 PROFIT SPLIT ENFORCED</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}
