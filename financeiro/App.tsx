import React, { useState } from 'react';
import { FinanceProvider } from './context/FinanceContext';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { SettingsPage } from './pages/SettingsPage';
import { OverdueAccountsPage } from './pages/OverdueAccountsPage';
import { CashFlowPage } from './pages/CashFlowPage';
import { PayablesPage } from './pages/PayablesPage';
import { ReceivablesPage } from './pages/ReceivablesPage';
import { DREView } from './components/DREView';
import { LoginPage } from './pages/LoginPage';
import { NotificationsPage } from './pages/NotificationsPage';

function AppContent() {
  const { isAuthenticated } = useAuth();
  const [activePage, setActivePage] = useState('dashboard');

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  const renderContent = () => {
    switch (activePage) {
      case 'dashboard':
        return <Dashboard />;
      case 'payables':
        return <PayablesPage />;
      case 'receivables':
        return <ReceivablesPage />;
      case 'overdue':
        return <OverdueAccountsPage />;
      case 'cashflow':
        return <CashFlowPage />;
      case 'dre':
        return (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <h2 className="text-2xl font-bold text-slate-800">DRE Gerencial</h2>
            <DREView />
          </div>
        );
      case 'settings':
        return <SettingsPage />;
      case 'notifications':
        return <NotificationsPage />;
      default:
        return <Dashboard />;
    }
  };

  return (
    <FinanceProvider>
      <Layout activePage={activePage} setActivePage={setActivePage}>
        {renderContent()}
      </Layout>
    </FinanceProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
