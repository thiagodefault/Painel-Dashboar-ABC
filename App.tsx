
import React, { useState, useEffect, useCallback } from 'react';
import { Sidebar } from './components/Sidebar';
import { ConferenciaPage } from './pages/ConferenciaPage';
import { CanceladosPage } from './pages/CanceladosPage';
import { DevolvidosPage } from './pages/DevolvidosPage';
import { OcorrenciasPage } from './pages/OcorrenciasPage';
import { AjustesVariosPage } from './pages/AjustesVariosPage';
import { AjustesFinaisPage } from './pages/AjustesFinaisPage';
import { DashboardPage } from './pages/DashboardPage';
import { AnaliseVendedorPage } from './pages/AnaliseVendedorPage';
import { ConfiguracaoPage } from './pages/ConfiguracaoPage';
import { ContasPagarPage } from './pages/ContasPagarPage';
import { FluxoCaixaPage } from './pages/FluxoCaixaPage';
import { DREPage } from './pages/DREPage';
import { ComissaoPage } from './pages/ComissaoPage';
import { FretePage } from './pages/FretePage';
import { HorasPage } from './pages/HorasPage';
import { AuditoriaCustosPage } from './pages/AuditoriaCustosPage';
import { LoginPage } from './pages/LoginPage';

// Importações do Sistema Financeiro
import { PayablesPage } from './financeiro/pages/PayablesPage';
import { CashFlowPage } from './financeiro/pages/CashFlowPage';
import { ReceivablesPage } from './financeiro/pages/ReceivablesPage';
import { OverdueAccountsPage } from './financeiro/pages/OverdueAccountsPage';
import { DREView } from './financeiro/components/DREView';
import { Dashboard as FinanceiroDashboard } from './financeiro/pages/Dashboard';
import { FinanceProvider } from './financeiro/context/FinanceContext';
import { AuthProvider, useAuth } from './financeiro/contexts/AuthContext';

import { PageId, MesConferencia, Pedido, HistoricoConsolidado, ContaPagar, Recebimento, AppConfig } from './types';
import { Sparkles, Menu, Bell, User as UserIcon, Camera, LogOut, Check } from 'lucide-react';
import { storageService } from './services/storageService';
import { financeEngine } from './services/financeEngine';

const MainApp: React.FC = () => {
  const { isAuthenticated, user, logout } = useAuth();
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [loadingApp, setLoadingApp] = useState(true);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [modoCEO, setModoCEO] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<{id: string, text: string, read: boolean}[]>([]);
  
  // Estado de Configuração Central
  const [config, setConfig] = useState<AppConfig>({ 
      vendedoresMap: {}, 
      fretePorKg: 1.5, 
      metasMensais: {},
      autoIgnoreDuplicates: true,
      strictMarginAlert: false,
      allowHistoricalLogisticsUpdate: true,
      autoDetectStatusOnImport: true,
      
      // Dados da Empresa
      empresa: {
        nome: 'MATERIAL PARA CONSTRUCAO E ACABAMENTO ITU LTD.',
        cnpj: '43.717.337/0001-27',
        endereco: 'Avenida Caetano Ruggieri, 4540, Parque das Indústrias - Itu/SP',
        telefone: '(11) 97802-8749',
        email: 'financeiro@abcdaconstrucaoitu.com.br'
      },

      // Centros de Custo (Padrão)
      centrosCusto: [
        { id: '0', nome: 'Venda de Mercadorias', tipo: 'variavel', fluxo: 'receita', categoria: 'Receitas Operacionais' },
        { id: '1', nome: 'Folha de Pagamento', tipo: 'fixo', fluxo: 'despesa', categoria: 'Despesas com Pessoal' },
        { id: '2', nome: 'Impostos', tipo: 'variavel', fluxo: 'despesa', categoria: 'Despesas Tributárias' },
        { id: '3', nome: 'Aluguel', tipo: 'fixo', fluxo: 'despesa', categoria: 'Despesas Administrativas' },
        { id: '4', nome: 'Fornecedores', tipo: 'variavel', fluxo: 'despesa', categoria: 'Custo de Mercadoria' }
      ],

      defaultTaxRate: 18.0, 
      defaultRoyaltyRate: 3.0,
      // === Tabela Nova 2026 (Loja ABC) ===
      freteLojaAcimaTon: 204.00, // R$/ton acima de 500kg
      freteLojaFaixas: [
        { maxKg: 20,  valor: 0.00 },
        { maxKg: 50,  valor: 25.47 },
        { maxKg: 100, valor: 38.26 },
        { maxKg: 150, valor: 50.94 },
        { maxKg: 200, valor: 62.52 },
        { maxKg: 250, valor: 75.31 },
        { maxKg: 500, valor: 101.99 },
      ],
      // === Tabela Nova 2026 (Cliente ABC) ===
      freteClienteMin: 101.99,      // padrão até 500kg
      freteClienteKgRate: 0.204,    // acima de 500kg
      freteClienteVipMin: 203.99,   // VIP até 500kg
      freteClienteVipKgRate: 0.407, // VIP acima de 500kg
      // === Custos Financeiros (Base para desconto da margem) ===
      custosFinanceiros: [
        // Pagamentos Diversos
        { id: 'BOLECODE_PIX',  nome: 'Bolecode / PIX QR Code',  taxa: 0.01, grupo: 'Pagamentos Diversos' },
        { id: 'DINHEIRO_TED',  nome: 'Dinheiro / Depósito TED', taxa: 0.10, grupo: 'Pagamentos Diversos' },
        
        // Cartão de Débito e Crédito Geral
        { id: 'CARTAO_DEBITO', nome: 'Cartão Débito',           taxa: 0.95, grupo: 'Demais Bandeiras' },
        { id: 'CREDITO_1X',    nome: 'Crédito 1x',              taxa: 2.86, grupo: 'Demais Bandeiras' },
        { id: 'CREDITO_2X',    nome: 'Crédito 2x',              taxa: 3.80, grupo: 'Demais Bandeiras' },
        { id: 'CREDITO_3X',    nome: 'Crédito 3x',              taxa: 4.54, grupo: 'Demais Bandeiras' },
        { id: 'CREDITO_4X',    nome: 'Crédito 4x',              taxa: 5.29, grupo: 'Demais Bandeiras' },
        { id: 'CREDITO_5X',    nome: 'Crédito 5x',              taxa: 6.04, grupo: 'Demais Bandeiras' },
        { id: 'CREDITO_6X',    nome: 'Crédito 6x',              taxa: 6.80, grupo: 'Demais Bandeiras' },
        { id: 'CREDITO_7X',    nome: 'Crédito 7x',              taxa: 7.83, grupo: 'Demais Bandeiras' },
        { id: 'CREDITO_8X',    nome: 'Crédito 8x',              taxa: 8.60, grupo: 'Demais Bandeiras' },
        { id: 'CREDITO_9X',    nome: 'Crédito 9x',              taxa: 9.38, grupo: 'Demais Bandeiras' },
        { id: 'CREDITO_10X',   nome: 'Crédito 10x',             taxa: 10.16, grupo: 'Demais Bandeiras' },
        { id: 'CREDITO_11X',   nome: 'Crédito 11x',             taxa: 10.95, grupo: 'Demais Bandeiras' },
        { id: 'CREDITO_12X',   nome: 'Crédito 12x',             taxa: 11.74, grupo: 'Demais Bandeiras' },
        
        // Santander Sem Juros
        { id: 'SANT_1_3',      nome: 'Santander Sem Juros (1+3)',  taxa: 5.27,  grupo: 'Santander' },
        { id: 'SANT_1_6',      nome: 'Santander Sem Juros (1+6)',  taxa: 8.59,  grupo: 'Santander' },
        { id: 'SANT_1_12',     nome: 'Santander Sem Juros (1+12)', taxa: 14.00, grupo: 'Santander' },
      
        // Link Cielo
        { id: 'CIELO_DEB',     nome: 'Link Cielo (Débito)',       taxa: 1.19,  grupo: 'Link Cielo' },
      ],
  });

  // Estado Comercial
  const [data, setData] = useState<MesConferencia | null>(null);
  const [history, setHistory] = useState<HistoricoConsolidado>({ meses: [] });
  
  // Estado Financeiro
  const [contasPagar, setContasPagar] = useState<ContaPagar[]>([]);
  const [recebimentos, setRecebimentos] = useState<Recebimento[]>([]);
  
  const [showToast, setShowToast] = useState<{show: boolean, msg: string, type: 'success' | 'danger'}>({show: false, msg: '', type: 'success'});

  useEffect(() => {
    const loadAll = async () => {
       const [apiConfig, apiData, apiHistory, apiContas, apiRec] = await Promise.all([
          storageService.getConfig(),
          storageService.getData(),
          storageService.getHistory(),
          storageService.getContasPagar(),
          storageService.getRecebimentos()
       ]);
       
       if (apiConfig) {
         const needsFreightMigration = !apiConfig.freteLojaFaixas || apiConfig.freteLojaFaixas.length === 0;
         const needsFinanceMigration = !apiConfig.custosFinanceiros || apiConfig.custosFinanceiros.length < 15;
         
         setConfig(prev => ({ 
           ...prev, 
           ...apiConfig,
           freteLojaFaixas: needsFreightMigration ? prev.freteLojaFaixas : apiConfig.freteLojaFaixas,
           custosFinanceiros: needsFinanceMigration ? prev.custosFinanceiros : apiConfig.custosFinanceiros
         }));
       }
       setData(apiData);
       setHistory(apiHistory || { meses: [] });
       setContasPagar(apiContas || []);
       setRecebimentos(apiRec || []);
       setLoadingApp(false);
    };
    loadAll();
  }, []);

  useEffect(() => {
    if (!loadingApp) {
      storageService.saveConfig(config);
    }
  }, [config, loadingApp]);

  useEffect(() => {
     if(loadingApp) return;
     const today = new Date().toISOString().split('T')[0];
     const newNotifs: {id: string, text: string, read: boolean}[] = [];
     
     contasPagar.filter(c => !c.pago).forEach(c => {
        if (c.dataPagamento < today) {
           newNotifs.push({ id: `atrasada_${c.id}`, text: `VENCIDA: ${c.beneficiario} (R$ ${c.valor.toFixed(2)})`, read: false });
        } else if (c.dataPagamento === today) {
           newNotifs.push({ id: `hoje_${c.id}`, text: `VENCE HOJE: ${c.beneficiario} (R$ ${c.valor.toFixed(2)})`, read: false });
        }
     });

     recebimentos.filter(r => !r.recebido).forEach(r => {
        if (r.dataRecebimento < today) {
           newNotifs.push({ id: `rec_atrasada_${r.id}`, text: `RECEBIMENTO PENDENTE: ${r.origem} (R$ ${r.valor.toFixed(2)})`, read: false });
        } else if (r.dataRecebimento === today) {
           newNotifs.push({ id: `rec_hoje_${r.id}`, text: `RECEBER HOJE: ${r.origem} (R$ ${r.valor.toFixed(2)})`, read: false });
        }
     });

     const readIDsStr = localStorage.getItem('abc_read_notifications');
     const readIDs: string[] = readIDsStr ? JSON.parse(readIDsStr) : [];
     
     setNotifications(newNotifs.map(n => ({...n, read: readIDs.includes(n.id)})));
  }, [contasPagar, recebimentos, loadingApp]);

  const handleMarkAsRead = (id: string) => {
     setNotifications(prev => {
        const next = prev.map(n => n.id === id ? {...n, read: true} : n);
        const readIDs = next.filter(n => n.read).map(n => n.id);
        localStorage.setItem('abc_read_notifications', JSON.stringify(readIDs));
        return next;
     });
  };

  const triggerToast = (msg: string, type: 'success' | 'danger' = 'success') => {
    setShowToast({ show: true, msg, type });
    setTimeout(() => setShowToast({ show: false, msg: '', type: 'success' }), 4000);
  };

  const processAndSetData = (mes: MesConferencia) => {
    const pedidosProcessados = financeEngine.auditFretes(mes.pedidos.map(p => {
      const hasAdjustments =
        (p.credito ?? 0) !== 0 ||
        (p.debito ?? 0) !== 0 ||
        (p.margemDeduzidaCancelamento ?? 0) !== 0 ||
        (p.margemDeduzidaDevolucao ?? 0) !== 0 ||
        (p.creditoMontagens ?? 0) !== 0 ||
        (p.debitoMontagens ?? 0) !== 0;

      return {
        ...p,
        vendedor: financeEngine.resolveVendedor(p.vendedor, config),
        // Só recalcula se houver ajustes reais — caso contrário preserva o valor exato da coluna AG
        margemAjustada: hasAdjustments
          ? financeEngine.calculateMargemFinal(p)
          : (p.margemAjustada ?? p.margemOriginal ?? 0),
      };
    }));
    
    const updated = { ...mes, pedidos: pedidosProcessados };
    setData(updated);
    storageService.saveData(updated);
  };


  const handleUpdatePedido = useCallback((id: string, updates: Partial<Pedido>) => {
    setData(current => {
      if (!current) return null;
      const newPedidos = current.pedidos.map((p) => {
        if (p.id === id) {
          const updated = { ...p, ...updates };
          updated.vendedor = financeEngine.resolveVendedor(updated.vendedor, config);
          updated.margemAjustada = financeEngine.calculateMargemFinal(updated);
          return updated;
        }
        return p;
      });
      const updatedData = { ...current, pedidos: financeEngine.auditFretes(newPedidos) };
      storageService.saveData(updatedData);
      return updatedData;
    });
  }, [config]);

  const handleSetData = async (newData: MesConferencia | null, multiMonthData?: Record<string, Pedido[]>) => {
    if (multiMonthData) {
      for (const mesRef of Object.keys(multiMonthData)) {
        const pMes = multiMonthData[mesRef].map(p => ({
          ...p,
          vendedor: financeEngine.resolveVendedor(p.vendedor, config),
          margemAjustada: financeEngine.calculateMargemFinal(p)
        }));
        await storageService.saveToHistory({ mesReferencia: mesRef, pedidos: financeEngine.auditFretes(pMes), ajustesExtras: [], historicoAjustes: [], ocorrencias: [] });
      }
      setHistory(await storageService.getHistory());
      triggerToast('Dados Importados e Processados!');
      if (newData) processAndSetData(newData);
    } else if (newData) {
      processAndSetData(newData);
    } else {
      await storageService.clearData();
      setData(null);
    }
  };

  const handleCloseMonth = async (consolidated: MesConferencia) => {
    try {
      await storageService.saveToHistory(consolidated);
      await storageService.clearData();
      setData(null);
      setHistory(await storageService.getHistory());
      setActivePage('dashboard');
      triggerToast('Auditoria Mensal Concluída!', 'success');
    } catch (e) {
      console.error(e);
      alert('ERRO AO GRAVAR NO BANCO DE DADOS! Verifique se o servidor está online. Seus dados NÃO foram apagados.');
    }
  };

  const handleClearDatabase = async () => {
    await storageService.clearAll();
    setData(null);
    setHistory({ meses: [] });
    setContasPagar([]);
    setRecebimentos([]);
    setActivePage('dashboard');
    triggerToast('Sistema Resetado!', 'danger');
  };

  if (loadingApp) {
    return <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center font-black text-2xl animate-pulse">CARREGANDO SISTEMA MASTER...</div>;
  }

  if (!isAuthenticated) return <LoginPage />;

  return (
        <div data-testid="app-root" className="min-h-screen bg-[#F8FAFC] flex selection:bg-red-100 selection:text-red-900 antialiased">
      <Sidebar 
        activePage={activePage} 
        setActivePage={setActivePage} 
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />
      <main className="flex-grow flex flex-col min-w-0 w-full">
        <header className="h-20 bg-white/80 backdrop-blur-md border-b border-slate-200 sticky top-0 z-40 flex items-center justify-between px-6 lg:px-12">
          <div className="flex items-center gap-3">
            <button 
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
              onClick={() => setIsSidebarOpen(true)}
            >
              <Menu className="w-6 h-6" />
            </button>
            <div className="hidden lg:block w-2 h-2 bg-[#E30613] rounded-full animate-pulse"></div>
            <p className="text-[10px] sm:text-xs font-black text-slate-400 uppercase tracking-widest truncate max-w-[150px] sm:max-w-none">ABC ITU <span className="hidden sm:inline">— GESTÃO MASTER V12 (DB)</span></p>
          </div>
          <div className="flex items-center gap-6 relative">
            <div className="flex items-center gap-3">
              <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest cursor-pointer" onClick={() => setModoCEO(!modoCEO)}>Modo CEO</span>
              <button 
                className={`w-12 h-6 rounded-full relative transition-colors focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 ${modoCEO ? 'bg-slate-900' : 'bg-slate-200'}`}
                onClick={() => setModoCEO(!modoCEO)}
              >
                <div className={`w-5 h-5 bg-white rounded-full absolute top-0.5 shadow-sm transition-transform ${modoCEO ? 'translate-x-[26px]' : 'left-0.5'}`} />
              </button>
            </div>
            
            <div className="w-px h-8 bg-slate-200"></div>
            
            {/* Notification Bell */}
            <div className="relative">
              <button 
                onClick={() => { setShowNotifications(!showNotifications); setShowUserMenu(false); }}
                className="p-2 text-slate-400 hover:text-slate-600 transition-colors relative"
              >
                <Bell className="w-5 h-5" />
                {notifications.some(n => !n.read) && (
                   <span className="absolute top-1.5 right-2 w-2 h-2 bg-red-500 rounded-full animate-pulse border border-white"></span>
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 mt-4 w-80 bg-white border border-slate-200 shadow-2xl rounded-2xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-2">
                  <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
                     <h4 className="font-black text-xs uppercase text-slate-700 tracking-wider">Notificações</h4>
                     <span className="text-[10px] text-slate-400 font-bold">{notifications.filter(n=>!n.read).length} Novas</span>
                  </div>
                  <div className="max-h-64 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-slate-400 text-xs font-medium">Você não tem notificações.</div>
                    ) : (
                      notifications.map(notif => (
                        <div key={notif.id} className={`p-4 border-b border-slate-50 flex items-start gap-3 transition-colors ${notif.read ? 'opacity-60' : 'bg-blue-50/30'}`}>
                           <div className={`w-2 h-2 mt-1.5 rounded-full ${notif.read ? 'bg-slate-300' : 'bg-blue-500 shadow-sm'}`}></div>
                           <p className="flex-1 text-xs text-slate-600 font-medium">{notif.text}</p>
                           {!notif.read && (
                             <button onClick={() => handleMarkAsRead(notif.id)} className="text-slate-400 hover:text-emerald-500 p-1" title="Marcar como lido">
                               <Check className="w-3 h-3" />
                             </button>
                           )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative">
              <div 
                className="flex items-center gap-3 cursor-pointer group"
                onClick={() => { setShowUserMenu(!showUserMenu); setShowNotifications(false); }}
              >
                <div className="w-10 h-10 rounded-full bg-slate-100 border-2 border-white shadow-sm overflow-hidden group-hover:border-red-500 transition-colors flex items-center justify-center font-black text-slate-500 uppercase">
                  {user?.photoUrl ? <img src={user.photoUrl} alt="Avatar" /> : (user?.name?.charAt(0) || 'U')}
                </div>
                <div className="hidden sm:block text-left">
                  <p className="text-[10px] font-black text-slate-900 uppercase truncate max-w-[120px]">{user?.name || 'Administrador'}</p>
                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">Opções ▲</p>
                </div>
              </div>

              {showUserMenu && (
                <div className="absolute right-0 mt-4 w-64 bg-white border border-slate-200 shadow-2xl rounded-2xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-2">
                  <div className="p-5 border-b border-slate-100 bg-slate-50">
                    <p className="text-sm font-black text-slate-800 truncate">{user?.name || 'Administrador'}</p>
                    <p className="text-[10px] font-bold text-slate-400 truncate">{user?.email || 'admin@sistema.com'}</p>
                  </div>
                  <div className="p-2 flex flex-col gap-1 text-xs font-bold text-slate-600">
                     <button className="flex items-center gap-3 w-full p-3 hover:bg-slate-50 rounded-xl transition-colors">
                       <Camera className="w-4 h-4 text-slate-400" /> Atualizar Foto
                     </button>
                     <button className="flex items-center gap-3 w-full p-3 hover:bg-slate-50 rounded-xl transition-colors" onClick={() => { setActivePage('configuracao'); setShowUserMenu(false); }}>
                       <UserIcon className="w-4 h-4 text-slate-400" /> Meu Perfil
                     </button>
                     <div className="h-px w-full bg-slate-100 my-1"></div>
                     <button onClick={logout} className="flex items-center gap-3 w-full p-3 hover:bg-red-50 text-red-600 rounded-xl transition-colors">
                       <LogOut className="w-4 h-4 text-red-500" /> Sair do Sistema
                     </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {showToast.show && (
          <div className="fixed top-24 right-12 z-[250] animate-in slide-in-from-right-8 fade-in duration-500">
            <div className={`${showToast.type === 'success' ? 'bg-emerald-600' : 'bg-[#E30613]'} text-white px-8 py-5 rounded-3xl shadow-2xl flex items-center gap-4`}>
               <Sparkles className="w-5 h-5" />
               <p className="text-[10px] font-black uppercase tracking-widest">{showToast.msg}</p>
            </div>
          </div>
        )}

        <div className="p-4 sm:p-8 lg:p-12 w-full overflow-hidden">
          {modoCEO ? (
            <div className="bg-slate-50 p-4 sm:p-10 rounded-3xl sm:rounded-[4rem] shadow-xl border border-slate-200/50 min-h-[75vh] w-full max-w-full overflow-hidden">
               <div className="mb-6 flex items-center gap-4">
                  <h2 className="text-3xl font-black text-slate-900 uppercase tracking-tighter">Visão Geral</h2>
                  <span className="bg-slate-900 text-white px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">Modo CEO</span>
               </div>
               <FinanceiroDashboard />
            </div>
          ) : (
            <div className="bg-white p-4 sm:p-10 rounded-3xl sm:rounded-[4rem] shadow-xl border border-slate-200/50 min-h-[75vh] w-full max-w-full overflow-hidden">
              {activePage === 'dashboard' && <DashboardPage history={history} />}
            {activePage === 'conferencia' && (
              <ConferenciaPage 
                data={data} 
                onSetData={handleSetData} 
                onUpdatePedido={handleUpdatePedido} 
                onDeletePedido={(id) => setData(prev => prev ? {...prev, pedidos: prev.pedidos.filter(p => p.id !== id)} : null)}
                onNavigateToAjustes={() => setActivePage('ajustes')} 
                onNavigateToOcorrencias={() => setActivePage('ocorrencias')}
                config={config}
              />
            )}
            {activePage === 'cancelados' && <CanceladosPage data={data} onSetData={handleSetData} />}
            {activePage === 'devolvidos' && <DevolvidosPage data={data} onSetData={handleSetData} />}
            {activePage === 'ocorrencias' && <OcorrenciasPage data={data} history={history} onSetData={handleSetData} />}
            {activePage === 'ajustes-varios' && <AjustesVariosPage data={data} onSetData={handleSetData} />}
            {activePage === 'frete' && <FretePage data={data} onSetData={handleSetData} history={history} />}
            {activePage === 'ajustes' && <AjustesFinaisPage data={data} onUpdatePedido={handleUpdatePedido} onDeletePedido={handleUpdatePedido} onCloseMonth={handleCloseMonth} />}
            {activePage === 'analise-vendedor' && <AnaliseVendedorPage history={history} />}
            {activePage === 'fin-dashboard' && <FinanceiroDashboard />}
            {activePage === 'fin-payable' && <PayablesPage />}
            {activePage === 'fin-receivable' && <ReceivablesPage />}
            {activePage === 'fin-overdue' && <OverdueAccountsPage />}
            {activePage === 'fin-cashflow' && <CashFlowPage config={config} />}
            {activePage === 'fin-dre' && <DREView />}
            {activePage === 'comissao' && <ComissaoPage history={history} />}
            {activePage === 'horas' && <HorasPage />}
            {activePage === 'auditoria-custos' && <AuditoriaCustosPage history={history} config={config} />}
            {activePage === 'configuracao' && (
              <ConfiguracaoPage 
                config={config} 
                setConfig={setConfig} 
                onClearDatabase={handleClearDatabase} 
              />
            )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

const App: React.FC = () => {
  return (
    <AuthProvider>
      <FinanceProvider>
        <MainApp />
      </FinanceProvider>
    </AuthProvider>
  );
};

export default App;
