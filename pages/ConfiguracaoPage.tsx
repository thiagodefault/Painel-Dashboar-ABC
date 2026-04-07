import React, { useState, useMemo } from 'react';
import { AlertTriangle, Trash2, Users, Truck, Plus, Calculator, CreditCard, Building2, Landmark, Settings, Lock, Camera, Mail, Shield, UserPlus, X, Save } from 'lucide-react';
import { AppConfig, CustoFinanceiro } from '../types';
import { db } from '../services/db';
import { useAuth } from '../financeiro/contexts/AuthContext';

interface ConfiguracaoPageProps {
  config: AppConfig;
  setConfig: React.Dispatch<React.SetStateAction<AppConfig>>;
  onClearDatabase: () => void;
}

export const ConfiguracaoPage: React.FC<ConfiguracaoPageProps> = ({ config, setConfig, onClearDatabase }) => {
  const [activeTab, setActiveTab] = useState('empresa');
  const [mappingInput, setMappingInput] = useState({ id: '', name: '' });
  const [financeInput, setFinanceInput] = useState({ nome: '', taxa: 0, grupo: 'Pagamentos Diversos' });
  
  const [ccInput, setCcInput] = useState<{ 
    id: string; 
    nome: string; 
    tipo: 'fixo' | 'variavel'; 
    fluxo: 'receita' | 'despesa'; 
    master: 'Administrativo' | 'Comercial' | 'Financeiro' | 'Outros';
    grupo: string;
  }>({ 
    id: '', 
    nome: '', 
    tipo: 'fixo', 
    fluxo: 'despesa', 
    master: 'Administrativo',
    grupo: '' 
  });

  const { user, updateUser, users, registerUser, deleteUser } = useAuth();
  const [profileInput, setProfileInput] = useState({ name: user?.name || '', email: user?.email || '', photoUrl: user?.photoUrl || '' });
  const [loadingProfile, setLoadingProfile] = useState(false);

  const [showAddUser, setShowAddUser] = useState(false);
  const [newUser, setNewUser] = useState({ username: '', password: '', name: '', email: '', role: 'User' });

  const handleSaveProfile = async () => {
     if(!user) return;
     setLoadingProfile(true);
     await updateUser(user.id, { name: profileInput.name, email: profileInput.email, photoUrl: profileInput.photoUrl });
     setLoadingProfile(false);
     alert("Perfil atualizado!");
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUser.username || !newUser.password || !newUser.name) return;
    const success = await registerUser(newUser);
    if (success) {
      setNewUser({ username: '', password: '', name: '', email: '', role: 'User' });
      setShowAddUser(false);
      alert("Usuário criado com sucesso!");
    } else {
      alert("Erro ao criar usuário.");
    }
  };

  const handleDeleteUser = async (id: string, username: string) => {
    if (username === 'admin') {
      alert("O usuário administrador padrão não pode ser excluído.");
      return;
    }
    if (window.confirm(`Deseja realmente excluir o usuário ${username}?`)) {
      await deleteUser(id);
    }
  };

  const clearBrowserCache = () => {
    if(window.confirm("Isso apagará logs locais da tela. As tabelas do banco Dexie/Hostgator serão mantidas. Continuar?")) {
        localStorage.clear();
        window.location.reload();
    }
  };

  const clearCache = async () => {
    if(window.confirm("Atenção: Esta ação (Reset Fábrica) limpará todo o cache local, o banco de dados Dexie e o banco em nuvem. Deseja continuar?")) {
        try {
            await db.delete();
            localStorage.clear();
            onClearDatabase();
            window.location.reload();
        } catch(e) { console.error(e); }
    }
  };

  const addMapping = () => {
    if (!mappingInput.id || !mappingInput.name) return;
    setConfig(prev => ({ ...prev, vendedoresMap: { ...prev.vendedoresMap, [mappingInput.id]: mappingInput.name } }));
    setMappingInput({ id: '', name: '' });
  };

  const removeMapping = (id: string) => {
    const newMap = { ...config.vendedoresMap };
    delete newMap[id];
    setConfig(prev => ({ ...prev, vendedoresMap: newMap }));
  };

  const addCentroCusto = () => {
    if (!ccInput.nome || !ccInput.grupo) {
      alert("Preencha o Nome e o Grupo (Subcategoria)!");
      return;
    }
    const novosCC = [...(config.centrosCusto || [])];
    novosCC.push({ 
       id: Date.now().toString(), 
       nome: ccInput.nome, 
       tipo: ccInput.tipo,
       fluxo: ccInput.fluxo,
       master: ccInput.master,
       grupo: ccInput.grupo
    });
    setConfig(prev => ({ ...prev, centrosCusto: novosCC }));
    setCcInput({ ...ccInput, id: '', nome: '', grupo: '' });
  };

  const removeCentroCusto = (id: string) => {
     setConfig(prev => ({ ...prev, centrosCusto: (prev.centrosCusto || []).filter(c => c.id !== id) }));
  };

  const addFinanceiro = () => {
    if (!financeInput.nome) return;
    const newIdx = (config.custosFinanceiros || []).length + 1;
    const newItem: CustoFinanceiro = {
      id: `CUSTOM_${Date.now()}_${newIdx}`,
      nome: financeInput.nome,
      taxa: financeInput.taxa,
      grupo: financeInput.grupo
    };
    setConfig(prev => ({ ...prev, custosFinanceiros: [...(prev.custosFinanceiros || []), newItem] }));
    setFinanceInput({ nome: '', taxa: 0, grupo: 'Pagamentos Diversos' });
  };

  const removeFinanceiro = (id: string) => {
    setConfig(prev => ({ ...prev, custosFinanceiros: (prev.custosFinanceiros || []).filter(c => c.id !== id) }));
  };

  const updateFinanceItem = (id: string, updates: Partial<CustoFinanceiro>) => {
    setConfig(prev => ({
       ...prev,
       custosFinanceiros: (prev.custosFinanceiros || []).map(c => c.id === id ? { ...c, ...updates } : c)
    }));
  };

  const groupedFinanceiros = useMemo(() => {
    const list = config.custosFinanceiros || [];
    return list.reduce((acc, curr) => {
      if (!acc[curr.grupo]) acc[curr.grupo] = [];
      acc[curr.grupo].push(curr);
      return acc;
    }, {} as Record<string, CustoFinanceiro[]>);
  }, [config.custosFinanceiros]);

  const updateFaixaVal = (idx: number, field: 'maxKg' | 'valor', raw: string) => {
    const val = parseFloat(raw) || 0;
    const faixas = [...(config.freteLojaFaixas || [])];
    faixas[idx] = { ...faixas[idx], [field]: val };
    setConfig(prev => ({ ...prev, freteLojaFaixas: faixas }));
  };

  const addFaixa = () => {
    const faixas = [...(config.freteLojaFaixas || [])];
    const lastMax = faixas.length > 0 ? faixas[faixas.length - 1].maxKg + 100 : 100;
    faixas.push({ maxKg: lastMax, valor: 0 });
    setConfig(prev => ({ ...prev, freteLojaFaixas: faixas }));
  };

  const removeFaixa = (idx: number) => {
    const faixas = [...(config.freteLojaFaixas || [])].filter((_, i) => i !== idx);
    setConfig(prev => ({ ...prev, freteLojaFaixas: faixas }));
  };

  const exportBackup = () => {
    const allData = { config, history: localStorage.getItem('abc_gestao_vendas_history_v10') };
    const blob = new Blob([JSON.stringify(allData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ABC_ITU_MASTER_DB_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    alert("Backup Gerado. Salve em nuvem.");
  };

  const handleImportBackup = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target?.result as string);
        if (data.config) setConfig(data.config);
        if (data.history) localStorage.setItem('abc_gestao_vendas_history_v10', data.history);
        alert("Restauração concluída!");
        window.location.reload();
      } catch { alert("Erro ao ler backup."); }
    };
    reader.readAsText(file);
  };

  const boxCls = "flex items-center bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 focus-within:border-slate-400 transition-colors";
  const inputCls = "w-full bg-transparent font-black text-slate-900 outline-none text-sm";

  return (
    <div className="space-y-8 animate-in fade-in duration-700 pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h2 className="text-5xl font-black text-slate-950 tracking-tighter">Configurações</h2>
          <p className="text-[#E30613] font-bold mt-2 uppercase text-[11px] tracking-[0.3em]">Gestão Master e Sincronismo Dexie</p>
        </div>
      </div>

      <div className="flex gap-8 border-b-2 border-slate-100 mt-8 overflow-x-auto">
         {[
           { id: 'empresa', label: 'Dados da Empresa', icon: Building2 },
           { id: 'centros', label: 'Centros de Custo', icon: Landmark },
           { id: 'vendedores', label: 'Vendedores ERP', icon: Users },
           { id: 'acessos', label: 'Acessos e Perfil', icon: Lock },
           { id: 'taxas', label: 'Taxas e Prazos', icon: Calculator },
           { id: 'sistema', label: 'Sistema & Notif.', icon: Settings },
         ].map(tab => (
           <button 
             key={tab.id}
             onClick={() => setActiveTab(tab.id)} 
             className={`flex items-center gap-2 pb-4 font-black uppercase text-[11px] tracking-widest whitespace-nowrap transition-colors relative
                ${activeTab === tab.id ? 'text-slate-950' : 'text-slate-400 hover:text-slate-600'}`}
           >
             <tab.icon className="w-4 h-4" /> {tab.label}
             {activeTab === tab.id && <div className="absolute bottom-[-2px] left-0 right-0 h-0.5 bg-[#E30613] rounded-t-full" />}
           </button>
         ))}
      </div>

      <div className="pt-2">
         {activeTab === 'empresa' && (
           <div className="bg-white border border-slate-200 rounded-[3rem] p-10 shadow-xl space-y-8 max-w-3xl">
             <div className="flex items-center gap-4">
               <Building2 className="w-8 h-8 text-[#E30613]" />
               <h3 className="text-xl font-black uppercase tracking-tight">Identificação</h3>
             </div>
             <div className="space-y-6">
               <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                 <div className="space-y-2">
                   <label className="text-[10px] font-black uppercase text-slate-400 px-1">Nome da Empresa</label>
                   <div className={boxCls}>
                      <input type="text" value={config.empresa?.nome || ''} 
                         onChange={e => setConfig({ ...config, empresa: { ...(config.empresa as any), nome: e.target.value }})}
                         className={inputCls} placeholder="Ex: MATERIAL PARA CONSTRUCAO..." />
                   </div>
                 </div>
                 <div className="space-y-2">
                   <label className="text-[10px] font-black uppercase text-slate-400 px-1">CNPJ</label>
                   <div className={boxCls}>
                      <input type="text" value={config.empresa?.cnpj || ''} 
                         onChange={e => setConfig({ ...config, empresa: { ...(config.empresa as any), cnpj: e.target.value }})}
                         className={inputCls} placeholder="00.000.000/0000-00" />
                   </div>
                 </div>
               </div>
               <div className="space-y-2">
                 <label className="text-[10px] font-black uppercase text-slate-400 px-1">Endereço Completo</label>
                 <div className={boxCls}>
                    <input type="text" value={config.empresa?.endereco || ''} 
                       onChange={e => setConfig({ ...config, empresa: { ...(config.empresa as any), endereco: e.target.value }})}
                       className={inputCls} placeholder="Rua, Número, Bairro - Cidade/UF" />
                 </div>
               </div>
               <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                 <div className="space-y-2">
                   <label className="text-[10px] font-black uppercase text-slate-400 px-1">Telefone</label>
                   <div className={boxCls}>
                      <input type="text" value={config.empresa?.telefone || ''} 
                         onChange={e => setConfig({ ...config, empresa: { ...(config.empresa as any), telefone: e.target.value }})}
                         className={inputCls} placeholder="(00) 00000-0000" />
                   </div>
                 </div>
                 <div className="space-y-2">
                   <label className="text-[10px] font-black uppercase text-slate-400 px-1">E-mail</label>
                   <div className={boxCls}>
                      <input type="email" value={config.empresa?.email || ''} 
                         onChange={e => setConfig({ ...config, empresa: { ...(config.empresa as any), email: e.target.value }})}
                         className={inputCls} placeholder="contato@empresa.com" />
                   </div>
                 </div>
               </div>
             </div>
           </div>
         )}

         {activeTab === 'centros' && (
           <div className="bg-white border border-slate-200 rounded-[3rem] p-10 shadow-xl space-y-8 max-w-4xl">
             <div className="flex items-center gap-4">
               <Landmark className="w-8 h-8 text-[#E30613]" />
               <h3 className="text-xl font-black uppercase tracking-tight">Centros de Custo (Hierarquia)</h3>
             </div>
             
             <div className="flex flex-col gap-6 bg-slate-50 p-8 rounded-[2rem] border border-slate-100 shadow-inner">
               <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="text-[9px] font-black uppercase text-slate-400 px-2">1. Grupo Master</label>
                    <select value={ccInput.master} onChange={e => setCcInput({...ccInput, master: e.target.value as any})} className="w-full px-4 py-3 bg-white border rounded-2xl text-xs font-black uppercase">
                      <option value="Administrativo">Administrativo</option>
                      <option value="Comercial">Comercial</option>
                      <option value="Financeiro">Financeiro</option>
                      <option value="Outros">Outros</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] font-black uppercase text-slate-400 px-2">2. Subgrupo / Categoria</label>
                    <input type="text" placeholder="Ex: Pessoal, Impostos" value={ccInput.grupo} onChange={e => setCcInput({...ccInput, grupo: e.target.value})} className="w-full px-4 py-3 bg-white border rounded-2xl text-xs font-bold" />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] font-black uppercase text-slate-400 px-2">3. Item / Detalhe</label>
                    <input type="text" placeholder="Ex: Energia, FGTS" value={ccInput.nome} onChange={e => setCcInput({...ccInput, nome: e.target.value})} className="w-full px-4 py-3 bg-white border rounded-2xl text-xs font-bold" />
                  </div>
               </div>
               
               <div className="flex gap-4 items-end">
                  <div className="flex-1 grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[9px] font-black uppercase text-slate-400 px-2">Fluxo</label>
                      <select value={ccInput.fluxo} onChange={e => setCcInput({...ccInput, fluxo: e.target.value as any})} className="w-full px-4 py-3 bg-white border rounded-2xl text-xs font-black uppercase">
                        <option value="despesa">Despesa (Saída)</option>
                        <option value="receita">Receita (Entrada)</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] font-black uppercase text-slate-400 px-2">Tipo</label>
                      <select value={ccInput.tipo} onChange={e => setCcInput({...ccInput, tipo: e.target.value as any})} className="w-full px-4 py-3 bg-white border rounded-2xl text-xs font-black uppercase">
                        <option value="fixo">Fixo</option>
                        <option value="variavel">Variável</option>
                      </select>
                    </div>
                  </div>
                  <button onClick={addCentroCusto} className="px-10 py-4 bg-slate-900 text-white rounded-2xl hover:bg-black font-black uppercase text-xs flex items-center gap-2 shadow-lg"><Plus className="w-4 h-4"/> Adicionar Centro</button>
               </div>
             </div>

             <div className="space-y-6 max-h-[500px] overflow-y-auto pr-2">
                {['Administrativo', 'Comercial', 'Financeiro', 'Outros'].map(master => {
                   const masterItems = (config.centrosCusto || []).filter(c => c.master === master);
                   if (masterItems.length === 0) return null;

                   const groupedBySub = masterItems.reduce((acc, cc) => {
                     if (!acc[cc.grupo]) acc[cc.grupo] = [];
                     acc[cc.grupo].push(cc);
                     return acc;
                   }, {} as Record<string, any[]>);

                   return (
                     <div key={master} className="space-y-4">
                        <h4 className="text-sm font-black text-slate-900 uppercase tracking-tighter flex items-center gap-2">
                           <div className="w-2 h-2 rounded-full bg-[#E30613]"></div>
                           {master}
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pl-4">
                           {(Object.entries(groupedBySub) as [string, any[]][]).map(([sub, items]) => (
                             <div key={sub} className="bg-slate-50 border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                                <div className="px-4 py-2 bg-slate-200/50 font-black text-[9px] uppercase text-slate-500 tracking-widest border-b border-slate-200">
                                   {sub}
                                </div>
                                <div className="divide-y divide-slate-100">
                                   {items.map((cc: any) => (
                                      <div key={cc.id} className="flex items-center justify-between p-3 bg-white hover:bg-slate-50 transition-colors">
                                         <div className="flex flex-col">
                                            <span className="text-[11px] font-black text-slate-800 uppercase">{cc.nome}</span>
                                            <div className="flex gap-2">
                                               <span className={`text-[8px] font-bold uppercase ${cc.fluxo === 'receita' ? 'text-emerald-500' : 'text-red-400'}`}>{cc.fluxo}</span>
                                               <span className="text-[8px] font-bold text-slate-300 uppercase">•</span>
                                               <span className="text-[8px] font-bold text-slate-400 uppercase">{cc.tipo}</span>
                                            </div>
                                         </div>
                                         <button onClick={() => removeCentroCusto(cc.id)} className="text-slate-200 hover:text-red-500 transition-colors"><Trash2 className="w-4 h-4"/></button>
                                      </div>
                                   ))}
                                </div>
                             </div>
                           ))}
                        </div>
                     </div>
                   );
                })}
                {(!config.centrosCusto || config.centrosCusto.length === 0) && (
                  <p className="text-xs font-bold text-slate-300 p-10 text-center uppercase italic">Nenhum centro de custo cadastrado.</p>
                )}
             </div>
           </div>
         )}

         {activeTab === 'acessos' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 max-w-6xl">
              <div className="bg-white border border-slate-200 rounded-[3rem] p-10 shadow-xl space-y-8">
                <div className="flex items-center gap-4">
                  <Lock className="w-8 h-8 text-[#E30613]" />
                  <h3 className="text-xl font-black uppercase tracking-tight">Meu Perfil</h3>
                </div>
                <div className="space-y-6">
                   <div className="flex items-center gap-6 mb-8">
                      <div className="w-24 h-24 bg-slate-100 rounded-full border-4 border-white shadow-xl overflow-hidden flex items-center justify-center font-black text-3xl text-slate-400 relative group cursor-pointer">
                         {profileInput.photoUrl ? <img src={profileInput.photoUrl} alt="Foto" className="w-full h-full object-cover" /> : user?.name?.charAt(0)}
                         <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                            <Camera className="w-8 h-8" />
                         </div>
                      </div>
                      <div className="space-y-2 flex-1">
                         <label className="text-[10px] font-black uppercase text-slate-400 px-1">URL da Foto</label>
                         <div className={boxCls}>
                            <Camera className="w-4 h-4 text-slate-400 mr-3" />
                            <input type="text" value={profileInput.photoUrl} onChange={e => setProfileInput({...profileInput, photoUrl: e.target.value})} className={inputCls} placeholder="https://..." />
                         </div>
                      </div>
                   </div>
                   <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase text-slate-400 px-1">Nome Completo</label>
                      <div className={boxCls}>
                         <input type="text" value={profileInput.name} onChange={e => setProfileInput({...profileInput, name: e.target.value})} className={inputCls} placeholder="Seu nome" />
                      </div>
                   </div>
                   <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase text-slate-400 px-1">E-mail de Acesso</label>
                      <div className={boxCls}>
                         <input type="email" value={profileInput.email} onChange={e => setProfileInput({...profileInput, email: e.target.value})} className={inputCls} placeholder="admin@sistema.com" />
                      </div>
                   </div>
                   <button onClick={handleSaveProfile} disabled={loadingProfile} className="mt-8 px-12 py-4 bg-[#E30613] text-white rounded-2xl font-black text-xs uppercase shadow-xl hover:bg-red-800 transition-colors w-full">
                      {loadingProfile ? 'SALVANDO...' : 'SALVAR MEU PERFIL'}
                   </button>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-[3rem] p-10 shadow-xl space-y-8 flex flex-col">
                 <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                       <Shield className="w-8 h-8 text-slate-900" />
                       <h3 className="text-xl font-black uppercase tracking-tight">Privilégios</h3>
                    </div>
                    <button onClick={() => setShowAddUser(true)} className="p-3 bg-slate-900 text-white rounded-2xl hover:bg-black transition-all">
                       <UserPlus className="w-5 h-5" />
                    </button>
                 </div>
                 <div className="space-y-4 overflow-y-auto max-h-[500px] flex-1">
                    {users.map(u => (
                       <div key={u.id} className="flex items-center justify-between p-4 bg-slate-50 border border-slate-100 rounded-2xl group hover:bg-slate-100 transition-all">
                          <div className="flex items-center gap-4">
                             <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center font-black text-slate-400 border border-slate-200">
                                {u.name.charAt(0)}
                             </div>
                             <div>
                                <p className="text-xs font-black text-slate-900 uppercase">{u.name}</p>
                                <p className="text-[9px] font-bold text-slate-400 uppercase">@{u.username} • {u.role}</p>
                             </div>
                          </div>
                          {u.username !== 'admin' && (
                             <button onClick={() => handleDeleteUser(u.id, u.username)} className="p-2 text-slate-200 hover:text-[#E30613] transition-colors">
                                <Trash2 className="w-4 h-4" />
                             </button>
                          )}
                       </div>
                    ))}
                 </div>
              </div>
            </div>
         )}

         {showAddUser && (
           <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-slate-950/80 backdrop-blur-md animate-in fade-in">
              <div className="bg-white rounded-[3rem] shadow-2xl max-w-sm w-full p-10 space-y-6">
                 <div className="flex justify-between items-center">
                    <h3 className="text-xl font-black text-slate-950 uppercase tracking-tighter">Novo Usuário</h3>
                    <button onClick={() => setShowAddUser(false)}><X className="text-slate-400" /></button>
                 </div>
                 <form onSubmit={handleCreateUser} className="space-y-4">
                    <div className="space-y-1">
                       <label className="text-[9px] font-black uppercase text-slate-400 px-2">Nome</label>
                       <input type="text" required value={newUser.name} onChange={e => setNewUser({...newUser, name: e.target.value})} className="w-full px-5 py-3 bg-slate-50 border rounded-2xl text-xs font-bold" />
                    </div>
                    <div className="space-y-1">
                       <label className="text-[9px] font-black uppercase text-slate-400 px-2">Usuário</label>
                       <input type="text" required value={newUser.username} onChange={e => setNewUser({...newUser, username: e.target.value})} className="w-full px-5 py-3 bg-slate-50 border rounded-2xl text-xs font-bold" />
                    </div>
                    <div className="space-y-1">
                       <label className="text-[9px] font-black uppercase text-slate-400 px-2">Senha</label>
                       <input type="password" required value={newUser.password} onChange={e => setNewUser({...newUser, password: e.target.value})} className="w-full px-5 py-3 bg-slate-50 border rounded-2xl text-xs font-bold" />
                    </div>
                    <button type="submit" className="w-full py-4 bg-slate-900 text-white rounded-2xl font-black text-[10px] uppercase tracking-widest shadow-xl mt-4">CRIAR ACESSO</button>
                 </form>
              </div>
           </div>
         )}

         {activeTab === 'vendedores' && (
           <div className="bg-white border border-slate-200 rounded-[3rem] p-10 shadow-xl space-y-8 max-w-3xl">
             <div className="flex items-center gap-4">
               <Users className="w-8 h-8 text-[#E30613]" />
               <h3 className="text-xl font-black uppercase tracking-tight">Gestão de Vendedores</h3>
             </div>
             <div className="flex gap-4">
               <input type="text" placeholder="ID ERP" value={mappingInput.id} onChange={e => setMappingInput({...mappingInput, id: e.target.value})} className="w-32 px-4 py-3 bg-slate-50 border rounded-2xl text-xs font-bold" />
               <input type="text" placeholder="Nome Completo" value={mappingInput.name} onChange={e => setMappingInput({...mappingInput, name: e.target.value})} className="flex-1 px-4 py-3 bg-slate-50 border rounded-2xl text-xs font-bold" />
               <button onClick={addMapping} className="p-3 bg-slate-900 text-white rounded-2xl hover:bg-black"><Plus /></button>
             </div>
             <div className="space-y-2 max-h-64 overflow-y-auto">
               {Object.entries(config.vendedoresMap).map(([id, name]) => (
                 <div key={id} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-100">
                   <span className="text-xs font-black text-slate-700 uppercase"><span className="text-slate-400 mr-2">ID: {id}</span> {name}</span>
                   <button onClick={() => removeMapping(id)} className="text-slate-300 hover:text-red-500"><Trash2 className="w-4 h-4"/></button>
                 </div>
               ))}
             </div>
           </div>
         )}

         {activeTab === 'taxas' && (
           <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
             <div className="bg-white border border-slate-200 rounded-[3rem] p-10 shadow-xl space-y-8">
               <div className="flex items-center gap-4">
                 <Truck className="w-8 h-8 text-[#E30613]" />
                 <h3 className="text-xl font-black uppercase tracking-tight">Tabela de Frete</h3>
               </div>
               <div className="space-y-3">
                 <p className="text-[10px] font-black uppercase text-slate-500 tracking-widest">🚚 Entrega no Cliente (por Kg)</p>
                 <div className="grid grid-cols-2 gap-4">
                   <div className="space-y-1">
                     <label className="text-[9px] font-bold uppercase text-slate-400 px-1">R$ / Kg</label>
                     <div className={boxCls}><span className="text-xs font-black text-slate-400 mr-2">R$</span>
                       <input type="number" step="0.001" value={config.freteClienteKgRate ?? 0.192} onChange={(e) => setConfig({...config, freteClienteKgRate: parseFloat(e.target.value)})} className={inputCls} /></div>
                   </div>
                   <div className="space-y-1">
                     <label className="text-[9px] font-bold uppercase text-slate-400 px-1">Mínimo</label>
                     <div className={boxCls}><span className="text-xs font-black text-slate-400 mr-2">R$</span>
                       <input type="number" step="0.01" value={config.freteClienteMin ?? 96.22} onChange={(e) => setConfig({...config, freteClienteMin: parseFloat(e.target.value)})} className={inputCls} /></div>
                   </div>
                 </div>
               </div>
               <div className="space-y-3">
                 <p className="text-[10px] font-black uppercase text-slate-500 tracking-widest">👑 Entrega VIP no Cliente (por Kg)</p>
                 <div className="grid grid-cols-2 gap-4">
                   <div className="space-y-1">
                     <label className="text-[9px] font-bold uppercase text-slate-400 px-1">R$ / Kg</label>
                     <div className={boxCls}><span className="text-xs font-black text-slate-400 mr-2">R$</span>
                       <input type="number" step="0.001" value={config.freteClienteVipKgRate ?? 0.407} onChange={(e) => setConfig({...config, freteClienteVipKgRate: parseFloat(e.target.value)})} className={inputCls} /></div>
                   </div>
                   <div className="space-y-1">
                     <label className="text-[9px] font-bold uppercase text-slate-400 px-1">Mínimo</label>
                     <div className={boxCls}><span className="text-xs font-black text-slate-400 mr-2">R$</span>
                       <input type="number" step="0.01" value={config.freteClienteVipMin ?? 203.99} onChange={(e) => setConfig({...config, freteClienteVipMin: parseFloat(e.target.value)})} className={inputCls} /></div>
                   </div>
                 </div>
               </div>
               <div className="space-y-3">
                 <div className="flex items-center justify-between">
                   <p className="text-[10px] font-black uppercase text-slate-500 tracking-widest">🏪 Retirada na Loja (Faixas)</p>
                   <button onClick={addFaixa} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-xl text-[9px] font-black uppercase text-slate-600"><Plus className="w-3 h-3 inline" /> Adicionar</button>
                 </div>
                 <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                   {(config.freteLojaFaixas || []).map((f, idx) => (
                     <div key={idx} className="grid grid-cols-[1fr_1fr_auto] gap-2 items-center">
                       <div className={boxCls + " py-2"}><input type="number" step="1" value={f.maxKg} onChange={(e) => updateFaixaVal(idx, 'maxKg', e.target.value)} className={inputCls} /></div>
                       <div className={boxCls + " py-2"}><input type="number" step="0.01" value={f.valor} onChange={(e) => updateFaixaVal(idx, 'valor', e.target.value)} className={inputCls} /></div>
                       <button onClick={() => removeFaixa(idx)} className="p-2 text-slate-300 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
                     </div>
                   ))}
                 </div>
               </div>
             </div>
             <div className="bg-white border border-slate-200 rounded-[3rem] p-10 shadow-xl space-y-8">
               <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                     <CreditCard className="w-8 h-8 text-[#E30613]" />
                     <h3 className="text-xl font-black uppercase tracking-tight">Custos Financeiros</h3>
                  </div>
               </div>
               <div className="space-y-6 max-h-[600px] overflow-y-auto pr-2">
                 {Object.entries(groupedFinanceiros).length === 0 ? (
                   <div className="py-10 text-center text-slate-300 font-black text-xs uppercase italic">Nenhuma taxa configurada.</div>
                 ) : (
                   Object.entries(groupedFinanceiros).map(([grupo, items]) => (
                     <div key={grupo} className="space-y-3">
                       <p className="text-[10px] font-black uppercase text-slate-500 tracking-widest bg-slate-100 p-2 rounded-lg">{grupo}</p>
                       <div className="space-y-2">
                         {(items as CustoFinanceiro[]).map((item) => (
                           <div key={item.id} className="grid grid-cols-[1fr_80px_auto] gap-4 items-center bg-slate-50/50 p-2 rounded-xl border border-slate-100">
                              <input type="text" value={item.nome} onChange={(e) => updateFinanceItem(item.id, { nome: e.target.value })} className="text-[11px] font-black uppercase text-slate-600 bg-transparent outline-none" />
                              <div className="flex items-center font-black text-xs text-slate-900 border-b border-slate-300 px-1">
                                 <input type="number" step="0.01" value={item.taxa} onChange={(e) => updateFinanceItem(item.id, { taxa: parseFloat(e.target.value) || 0 })} className="w-full bg-transparent text-right outline-none" />
                                 <span className="ml-0.5">%</span>
                              </div>
                              <button onClick={() => removeFinanceiro(item.id)} className="p-1 text-slate-300 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
                           </div>
                         ))}
                       </div>
                     </div>
                   ))
                 )}
               </div>
             </div>
           </div>
         )}

         {activeTab === 'sistema' && (
           <div className="bg-white border border-slate-200 rounded-[3rem] p-10 shadow-xl space-y-8 max-w-4xl">
              <div className="flex items-center gap-4">
                 <Settings className="w-8 h-8 text-[#E30613]" />
                 <h3 className="text-xl font-black uppercase tracking-tight">Sistema e Notificações</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                 <div className="space-y-6">
                    <div className="bg-slate-50 border border-slate-100 rounded-[2.5rem] p-8 shadow-sm">
                       <h4 className="text-xs font-black uppercase text-slate-900 mb-6 flex items-center gap-2">
                          <Mail className="w-4 h-4 text-[#E30613]" /> Configuração Zoho SMTP
                       </h4>
                       <div className="space-y-4">
                          <div className="space-y-2">
                             <label className="text-[10px] font-black uppercase text-slate-400 px-2">E-mail Remetente</label>
                             <div className={boxCls}>
                                <input type="email" readOnly value="thiagoapolinario@vendas.abcdaconstrucao.com.br" className="w-full bg-transparent font-black text-slate-400 outline-none text-[11px] cursor-not-allowed" />
                             </div>
                          </div>
                          <div className="space-y-2">
                             <label className="text-[10px] font-black uppercase text-slate-400 px-2">E-mail para Alertas</label>
                             <div className={boxCls}>
                                <input type="email" value={config.empresa?.email || ''} onChange={e => setConfig({...config, empresa: {...(config.empresa as any), email: e.target.value}})} className={inputCls} placeholder="seu@email.com" />
                             </div>
                             <p className="text-[8px] text-slate-400 font-bold uppercase mt-1 px-2">As notificações automáticas de contas vencendo serão enviadas para este endereço.</p>
                          </div>
                       </div>
                    </div>
                    <div className="flex items-center justify-between p-6 bg-slate-50 border border-slate-100 rounded-3xl">
                       <div className="flex-1 pr-4">
                          <p className="font-black text-[10px] uppercase text-slate-800">Alertas de Margem Estrita</p>
                          <p className="text-[9px] text-slate-400 font-bold uppercase mt-1">Sinaliza pedidos com margem predatória no módulo de devoluções.</p>
                       </div>
                       <button onClick={() => setConfig({...config, strictMarginAlert: !config.strictMarginAlert})} className={`px-4 py-2 font-black text-[9px] uppercase rounded-xl transition-all ${config.strictMarginAlert ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/30' : 'bg-slate-200 text-slate-400'}`}>
                          {config.strictMarginAlert ? 'Ativado' : 'Desativado'}
                       </button>
                    </div>
                 </div>
                 <div className="bg-red-50 border border-red-100 rounded-[2.5rem] p-8 shadow-sm flex flex-col justify-between">
                    <div>
                       <h4 className="text-xs font-black uppercase text-red-900 mb-4 flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4" /> Zona de Perigo
                       </h4>
                       <p className="text-[11px] text-red-700/80 font-bold leading-relaxed">
                          O **Reset de Fábrica** removerá TODOS os dados salvos localmente (Dexie/IndexedDB) e forçará o resync com o servidor HostGator.
                       </p>
                    </div>
                    <div className="space-y-3 mt-8">
                       <button onClick={clearBrowserCache} className="w-full py-4 bg-orange-500 text-white rounded-2xl font-black text-[10px] uppercase shadow-xl hover:bg-orange-600 transition-colors">
                          LIMPAR CACHE NAVEGADOR
                       </button>
                       <button onClick={clearCache} className="w-full py-4 bg-[#E30613] text-white rounded-2xl font-black text-[10px] uppercase shadow-xl hover:bg-red-800 transition-colors">
                          RESET DE FÁBRICA
                       </button>
                    </div>
                 </div>
              </div>
           </div>
         )}
      </div>
    </div>
  );
};
