import React, { useRef } from 'react';
import { useFinance } from '../context/FinanceContext';
import { useAuth } from '../contexts/AuthContext';
import { NotificationCenter } from './NotificationCenter';
import { 
  LayoutDashboard, 
  ArrowUpCircle, 
  ArrowDownCircle, 
  LineChart, 
  FileText, 
  Settings, 
  LogOut,
  Building2,
  Menu,
  X,
  Bell,
  AlertCircle,
  User,
  Camera
} from 'lucide-react';
import { cn } from '../lib/utils';

interface SidebarItemProps {
  icon: React.ElementType;
  label: string;
  active?: boolean;
  onClick?: () => void;
  collapsed?: boolean;
}

const SidebarItem = ({ icon: Icon, label, active, onClick, collapsed }: SidebarItemProps) => (
  <button
    onClick={onClick}
    className={cn(
      "flex items-center w-full p-3 mb-1 rounded-lg transition-all duration-200 group",
      active 
        ? "bg-red-600 text-white shadow-md" 
        : "text-slate-400 hover:bg-slate-800 hover:text-white",
      collapsed ? "justify-center" : "justify-start"
    )}
  >
    <Icon size={20} className={cn(active ? "text-white" : "text-slate-400 group-hover:text-white")} />
    {!collapsed && <span className="ml-3 font-medium text-sm">{label}</span>}
  </button>
);

export const Layout = ({ children, activePage, setActivePage }: { 
  children: React.ReactNode;
  activePage: string;
  setActivePage: (page: string) => void;
}) => {
  const { isCeoMode, toggleCeoMode, companyInfo } = useFinance();
  const { user, logout, updateUser } = useAuth();
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [userMenuOpen, setUserMenuOpen] = React.useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleLogout = () => {
    logout();
    window.location.reload(); // Force reload to clear state/redirect to login if implemented
  };

  const handlePhotoUpdate = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && user) {
      const reader = new FileReader();
      reader.onloadend = () => {
        updateUser(user.id, { photoUrl: reader.result as string });
        setUserMenuOpen(false);
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden font-sans">
      {/* Sidebar */}
      <aside 
        className={cn(
          "bg-slate-900 text-white flex flex-col transition-all duration-300 z-20",
          collapsed ? "w-20" : "w-64",
          "hidden md:flex"
        )}
      >
        <div className="h-16 flex items-center px-6 border-b border-slate-800">
          <div className="flex items-center justify-center w-full">
            {companyInfo.logoUrl && (
              <img src={companyInfo.logoUrl} alt="Logo" className="h-10 object-contain" />
            )}
          </div>
        </div>

        <div className="flex-1 py-6 px-3 overflow-y-auto">
          <div className="mb-6 px-3">
            {!collapsed && <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Principal</p>}
            <SidebarItem 
              icon={LayoutDashboard} 
              label="Visão Geral" 
              active={activePage === 'dashboard'} 
              onClick={() => setActivePage('dashboard')}
              collapsed={collapsed}
            />
            <SidebarItem 
              icon={ArrowDownCircle} 
              label="Contas a Pagar" 
              active={activePage === 'payables'} 
              onClick={() => setActivePage('payables')}
              collapsed={collapsed}
            />
            <SidebarItem 
              icon={ArrowUpCircle} 
              label="Contas a Receber" 
              active={activePage === 'receivables'} 
              onClick={() => setActivePage('receivables')}
              collapsed={collapsed}
            />
            <SidebarItem 
              icon={AlertCircle} 
              label="Contas Atrasadas" 
              active={activePage === 'overdue'} 
              onClick={() => setActivePage('overdue')}
              collapsed={collapsed}
            />
          </div>

          <div className="mb-6 px-3">
            {!collapsed && <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Relatórios</p>}
            <SidebarItem 
              icon={LineChart} 
              label="Fluxo de Caixa" 
              active={activePage === 'cashflow'} 
              onClick={() => setActivePage('cashflow')}
              collapsed={collapsed}
            />
            <SidebarItem 
              icon={FileText} 
              label="DRE Gerencial" 
              active={activePage === 'dre'} 
              onClick={() => setActivePage('dre')}
              collapsed={collapsed}
            />
          </div>

          <div className="mb-6 px-3">
            {!collapsed && <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Sistema</p>}
            <SidebarItem 
              icon={Settings} 
              label="Configurações" 
              active={activePage === 'settings'} 
              onClick={() => setActivePage('settings')}
              collapsed={collapsed}
            />
            <SidebarItem 
              icon={Bell} 
              label="Notificações" 
              active={activePage === 'notifications'} 
              onClick={() => setActivePage('notifications')}
              collapsed={collapsed}
            />
          </div>
        </div>

        <div className="p-4 border-t border-slate-800">
          <button 
            onClick={() => setCollapsed(!collapsed)}
            className="flex items-center justify-center w-full p-2 text-slate-400 hover:text-white transition-colors"
          >
            {collapsed ? <Menu size={20} /> : <span className="text-sm">Recolher Menu</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="md:hidden fixed top-0 left-0 right-0 h-16 bg-slate-900 z-30 flex items-center justify-between px-4">
        <div className="flex items-center gap-2 text-white">
           {companyInfo.logoUrl ? (
             <img src={companyInfo.logoUrl} alt="Logo" className="h-8 object-contain" />
           ) : (
             <div className="w-8 h-8 bg-red-600 rounded flex items-center justify-center font-bold">A</div>
           )}
        </div>
        <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="text-white">
          {mobileMenuOpen ? <X /> : <Menu />}
        </button>
      </div>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-full overflow-hidden relative pt-16 md:pt-0">
        {/* Top Header */}
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 md:px-8 shadow-sm z-10">
          <div className="flex items-center gap-4">
            <h1 className="text-xl font-semibold text-slate-800">
              {activePage === 'dashboard' && 'Visão Geral'}
              {activePage === 'payables' && 'Contas a Pagar'}
              {activePage === 'receivables' && 'Contas a Receber'}
              {activePage === 'cashflow' && 'Fluxo de Caixa'}
              {activePage === 'dre' && 'DRE Gerencial'}
              {activePage === 'user' && 'Perfil do Usuário'}
              {activePage === 'settings' && 'Configurações'}
              {activePage === 'notifications' && 'Notificações'}
            </h1>
            {isCeoMode && (
              <span className="px-3 py-1 bg-slate-900 text-white text-xs font-bold rounded-full tracking-wide">
                MODO CEO
              </span>
            )}
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 mr-4">
              <span className="text-sm font-medium text-slate-600 hidden md:block">Modo CEO</span>
              <button 
                onClick={toggleCeoMode}
                className={cn(
                  "w-12 h-6 rounded-full p-1 transition-colors duration-300 ease-in-out",
                  isCeoMode ? "bg-slate-900" : "bg-slate-300"
                )}
              >
                <div className={cn(
                  "w-4 h-4 bg-white rounded-full shadow-sm transform transition-transform duration-300",
                  isCeoMode ? "translate-x-6" : "translate-x-0"
                )} />
              </button>
            </div>
            
            <NotificationCenter />
            
            <div className="relative">
              <button 
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                className="h-8 w-8 bg-slate-200 rounded-full flex items-center justify-center text-slate-600 font-bold border border-slate-300 hover:ring-2 hover:ring-slate-400 transition-all overflow-hidden"
              >
                {user?.photoUrl ? (
                  <img src={user.photoUrl} alt={user.name} className="w-full h-full object-cover" />
                ) : (
                  user?.name.substring(0, 2).toUpperCase() || 'JS'
                )}
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-slate-200 py-1 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                  <div className="px-4 py-2 border-b border-slate-100">
                    <p className="text-sm font-medium text-slate-900">{user?.name}</p>
                    <p className="text-xs text-slate-500 truncate">{user?.email}</p>
                  </div>
                  
                  <button 
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                  >
                    <Camera size={16} />
                    Atualizar Foto
                  </button>
                  <input 
                    type="file" 
                    ref={fileInputRef} 
                    className="hidden" 
                    accept="image/*" 
                    onChange={handlePhotoUpdate} 
                  />

                  <button 
                    onClick={() => { setActivePage('settings'); setUserMenuOpen(false); }}
                    className="w-full text-left px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                  >
                    <User size={16} />
                    Meu Perfil
                  </button>

                  <div className="border-t border-slate-100 mt-1">
                    <button 
                      onClick={handleLogout}
                      className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                    >
                      <LogOut size={16} />
                      Sair do Sistema
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable Content Area */}
        <div className="flex-1 overflow-y-auto bg-slate-50 p-4 md:p-8">
          <div className="max-w-7xl mx-auto">
            {children}
          </div>
        </div>
      </main>

      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 bg-slate-900/95 z-40 md:hidden pt-20 px-6">
          <div className="flex flex-col gap-4">
            <SidebarItem icon={LayoutDashboard} label="Visão Geral" active={activePage === 'dashboard'} onClick={() => { setActivePage('dashboard'); setMobileMenuOpen(false); }} />
            <SidebarItem icon={ArrowDownCircle} label="Contas a Pagar" active={activePage === 'payables'} onClick={() => { setActivePage('payables'); setMobileMenuOpen(false); }} />
            <SidebarItem icon={ArrowUpCircle} label="Contas a Receber" active={activePage === 'receivables'} onClick={() => { setActivePage('receivables'); setMobileMenuOpen(false); }} />
            <SidebarItem icon={LineChart} label="Fluxo de Caixa" active={activePage === 'cashflow'} onClick={() => { setActivePage('cashflow'); setMobileMenuOpen(false); }} />
            <SidebarItem icon={FileText} label="DRE Gerencial" active={activePage === 'dre'} onClick={() => { setActivePage('dre'); setMobileMenuOpen(false); }} />
            <SidebarItem icon={Settings} label="Configurações" active={activePage === 'settings'} onClick={() => { setActivePage('settings'); setMobileMenuOpen(false); }} />
          </div>
        </div>
      )}
    </div>
  );
};
