import React, { useState, useEffect } from 'react';
import { useFinance } from '../context/FinanceContext';
import { useAuth, User as AuthUser } from '../contexts/AuthContext';
import { Save, Trash2, Download, Bell, AlertTriangle, CheckCircle, Database, Plus, X, Upload, Edit2, User, Settings as SettingsIcon, ToggleLeft, ToggleRight, Shield, Mail, Phone, Loader2, ChevronDown, ChevronRight, Building2 } from 'lucide-react';
import { cn } from '../lib/utils';

export const SettingsPage = () => {
  const { 
    clearTransactions, 
    exportTransactions, 
    notificationEmail, 
    saveEmail,
    categories,
    addCategory,
    removeCategory,
    updateCategory,
    costCenters,
    addCostCenter,
    removeCostCenter,
    updateCostCenter,
    notificationSettings,
    updateNotificationSettings,
    importOFX,
    isCeoMode,
    toggleCeoMode,
    getIncomeCategories,
    addRevenueCategory,
    removeRevenueCategory,
    updateRevenueCategory,
    getCategoriesByCostCenter,
    companyInfo,
    updateCompanyInfo
  } = useFinance();

  const { user, updateUser, registerUser, users } = useAuth();
  
  const [email, setEmail] = useState(notificationEmail);
  const [showSuccess, setShowSuccess] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  
  // Revenue Categories State
  const [newRevenueCategory, setNewRevenueCategory] = useState('');
  const [incomeCategories, setIncomeCategories] = useState<string[]>([]);

  // Expense Categories State
  const [selectedCostCenter, setSelectedCostCenter] = useState<string | null>(null);
  const [newExpenseCategory, setNewExpenseCategory] = useState('');

  const [newCostCenter, setNewCostCenter] = useState('');

  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [editCategoryValue, setEditCategoryValue] = useState('');

  const [editingRevenueCategory, setEditingRevenueCategory] = useState<string | null>(null);
  const [editRevenueCategoryValue, setEditRevenueCategoryValue] = useState('');

  const [editingCostCenter, setEditingCostCenter] = useState<string | null>(null);
  const [editCostCenterValue, setEditCostCenterValue] = useState('');

  // User Management State
  const [formData, setFormData] = useState<Partial<AuthUser>>({
    name: '',
    email: '',
    phone: '',
    role: 'Administrador',
    recoveryMethod: 'email'
  });

  const [newUser, setNewUser] = useState({
    username: '',
    password: '',
    name: '',
    email: '',
    role: 'User'
  });

  const [isEditingUser, setIsEditingUser] = useState(false);
  const [userSaved, setUserSaved] = useState(false);
  const [userLoading, setUserLoading] = useState(false);
  const [showAddUser, setShowAddUser] = useState(false);

  const [importResult, setImportResult] = useState<{ imported: number, skipped: number } | null>(null);

  const [companyFormData, setCompanyFormData] = useState(companyInfo);
  const [isEditingCompany, setIsEditingCompany] = useState(false);
  const [companySaved, setCompanySaved] = useState(false);

  useEffect(() => {
    setCompanyFormData(companyInfo);
  }, [companyInfo]);

  useEffect(() => {
    setIncomeCategories(getIncomeCategories());
  }, [getIncomeCategories]);

  useEffect(() => {
    if (user) {
      setFormData({
        name: user.name,
        email: user.email,
        phone: user.phone || '',
        role: user.role,
        recoveryMethod: user.recoveryMethod || 'email'
      });
    }
  }, [user]);

  const handleSaveUser = async () => {
    if (!user) return;
    setUserLoading(true);
    try {
      updateUser(user.id, formData);
      setUserSaved(true);
      setIsEditingUser(false);
      setTimeout(() => setUserSaved(false), 3000);
    } catch (error) {
      console.error('Error saving user data:', error);
      alert('Erro ao salvar dados.');
    } finally {
      setUserLoading(false);
    }
  };

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUser.username || !newUser.password || !newUser.name) {
      alert('Preencha os campos obrigatórios');
      return;
    }

    registerUser(newUser);
    setNewUser({ username: '', password: '', name: '', email: '', role: 'User' });
    setShowAddUser(false);
    alert('Usuário criado com sucesso!');
  };

  const handleSaveEmail = () => {
    saveEmail(email);
    setShowSuccess(true);
    setTimeout(() => setShowSuccess(false), 3000);
  };

  const handleClearData = () => {
    clearTransactions();
    setShowDeleteConfirm(false);
    alert('Banco de dados zerado com sucesso.');
  };

  const handleAddRevenueCategory = () => {
    if (newRevenueCategory.trim()) {
      addRevenueCategory(newRevenueCategory.trim());
      setNewRevenueCategory('');
      setIncomeCategories(getIncomeCategories());
    }
  };

  const startEditRevenueCategory = (cat: string) => {
    setEditingRevenueCategory(cat);
    setEditRevenueCategoryValue(cat);
  };

  const saveEditRevenueCategory = () => {
    if (editingRevenueCategory && editRevenueCategoryValue.trim() && editRevenueCategoryValue !== editingRevenueCategory) {
      updateRevenueCategory(editingRevenueCategory, editRevenueCategoryValue.trim());
      setIncomeCategories(getIncomeCategories());
    }
    setEditingRevenueCategory(null);
  };

  const handleAddExpenseCategory = () => {
    if (newExpenseCategory.trim()) {
      addCategory(newExpenseCategory.trim());
      setNewExpenseCategory('');
    }
  };

  const startEditCategory = (cat: string) => {
    setEditingCategory(cat);
    setEditCategoryValue(cat);
  };

  const saveEditCategory = () => {
    if (editingCategory && editCategoryValue.trim()) {
      updateCategory(editingCategory, editCategoryValue.trim());
      setEditingCategory(null);
      setEditCategoryValue('');
    }
  };

  const handleAddCostCenter = () => {
    if (newCostCenter.trim()) {
      addCostCenter(newCostCenter.trim());
      setNewCostCenter('');
    }
  };

  const startEditCostCenter = (cc: string) => {
    setEditingCostCenter(cc);
    setEditCostCenterValue(cc);
  };

  const saveEditCostCenter = () => {
    if (editingCostCenter && editCostCenterValue.trim()) {
      updateCostCenter(editingCostCenter, editCostCenterValue.trim());
      setEditingCostCenter(null);
      setEditCostCenterValue('');
    }
  };

  const handleOFXUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        const result = importOFX(content);
        setImportResult(result);
        setTimeout(() => setImportResult(null), 5000);
      };
      reader.readAsText(file);
    }
  };

  const handleSaveCompany = () => {
    updateCompanyInfo(companyFormData);
    setCompanySaved(true);
    setIsEditingCompany(false);
    setTimeout(() => setCompanySaved(false), 3000);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const logoUrl = reader.result as string;
        setCompanyFormData({ ...companyFormData, logoUrl });
        if (!isEditingCompany) {
          updateCompanyInfo({ ...companyFormData, logoUrl });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && user) {
      const reader = new FileReader();
      reader.onloadend = () => {
        updateUser(user.id, { photoUrl: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <h2 className="text-2xl font-bold text-slate-800">Configurações do Sistema</h2>

      {/* Company Info Settings */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-lg">
            <Database size={24} />
          </div>
          <div className="flex-1">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h3 className="text-lg font-semibold text-slate-800 mb-1">Dados da Empresa</h3>
                <p className="text-slate-500 text-sm">
                  Informações que aparecerão nos relatórios e exportações.
                </p>
              </div>
              <button
                onClick={() => isEditingCompany ? handleSaveCompany() : setIsEditingCompany(true)}
                className={cn(
                  "px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2",
                  isEditingCompany 
                    ? "bg-emerald-600 text-white hover:bg-emerald-700" 
                    : "text-slate-600 hover:bg-slate-50 border border-slate-200"
                )}
              >
                {isEditingCompany ? (
                  <>
                    <Save size={16} />
                    Salvar
                  </>
                ) : (
                  "Editar Dados"
                )}
              </button>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">Razão Social / Nome</label>
                <input
                  type="text"
                  disabled={!isEditingCompany}
                  value={companyFormData.name}
                  onChange={(e) => setCompanyFormData({ ...companyFormData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:bg-slate-50 disabled:text-slate-500 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">CNPJ</label>
                <input
                  type="text"
                  disabled={!isEditingCompany}
                  value={companyFormData.cnpj}
                  onChange={(e) => setCompanyFormData({ ...companyFormData, cnpj: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:bg-slate-50 disabled:text-slate-500 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">Responsável</label>
                <input
                  type="text"
                  disabled={!isEditingCompany}
                  value={companyFormData.owner}
                  onChange={(e) => setCompanyFormData({ ...companyFormData, owner: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:bg-slate-50 disabled:text-slate-500 text-sm"
                />
              </div>
              <div className="space-y-1 lg:col-span-2">
                <label className="text-[10px] font-bold text-slate-400 uppercase">Endereço Completo</label>
                <input
                  type="text"
                  disabled={!isEditingCompany}
                  value={companyFormData.address}
                  onChange={(e) => setCompanyFormData({ ...companyFormData, address: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:bg-slate-50 disabled:text-slate-500 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">Telefone</label>
                <input
                  type="text"
                  disabled={!isEditingCompany}
                  value={companyFormData.phone}
                  onChange={(e) => setCompanyFormData({ ...companyFormData, phone: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:bg-slate-50 disabled:text-slate-500 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">E-mail Financeiro</label>
                <input
                  type="email"
                  disabled={!isEditingCompany}
                  value={companyFormData.email}
                  onChange={(e) => setCompanyFormData({ ...companyFormData, email: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:bg-slate-50 disabled:text-slate-500 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">Logo da Empresa</label>
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 border border-slate-200 rounded-lg flex items-center justify-center bg-slate-50 overflow-hidden">
                    {companyFormData.logoUrl ? (
                      <img src={companyFormData.logoUrl} alt="Logo" className="w-full h-full object-contain" />
                    ) : (
                      <Building2 size={20} className="text-slate-300" />
                    )}
                  </div>
                  <button 
                    onClick={() => document.getElementById('logo-upload')?.click()}
                    className="text-xs font-medium text-emerald-600 hover:text-emerald-700"
                  >
                    Alterar Logo
                  </button>
                  <input 
                    id="logo-upload"
                    type="file" 
                    className="hidden" 
                    accept="image/*" 
                    onChange={handleLogoUpload} 
                  />
                </div>
              </div>
            </div>
            {companySaved && (
              <p className="text-emerald-600 text-xs mt-3 flex items-center gap-1 font-medium">
                <CheckCircle size={12} /> Dados da empresa atualizados!
              </p>
            )}
          </div>
        </div>
      </div>

      {/* General Settings */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-lg">
            <SettingsIcon size={24} />
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-slate-800 mb-1">Geral</h3>
            <p className="text-slate-500 text-sm mb-4">
              Preferências gerais de visualização e comportamento.
            </p>
            
            <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg border border-slate-100">
              <div>
                <h4 className="font-medium text-slate-800">Modo CEO (Visão Estratégica)</h4>
                <p className="text-xs text-slate-500 mt-1">
                  Altera o dashboard para focar em indicadores de alta gestão e franquia.
                </p>
              </div>
              <button 
                onClick={toggleCeoMode}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${isCeoMode ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-600'}`}
              >
                {isCeoMode ? <ToggleRight size={24} /> : <ToggleLeft size={24} />}
                <span className="text-sm font-medium">{isCeoMode ? 'Ativado' : 'Desativado'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* User Profile Settings */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-purple-50 text-purple-600 rounded-lg">
            <User size={24} />
          </div>
          <div className="flex-1">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h3 className="text-lg font-semibold text-slate-800 mb-1">Meus Dados</h3>
                <p className="text-slate-500 text-sm">
                  Gerencie suas informações pessoais e foto de perfil.
                </p>
              </div>
              <button
                onClick={() => isEditingUser ? handleSaveUser() : setIsEditingUser(true)}
                disabled={userLoading}
                className={cn(
                  "px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2",
                  isEditingUser 
                    ? "bg-slate-900 text-white hover:bg-slate-800" 
                    : "text-slate-600 hover:bg-slate-50 border border-slate-200",
                  userLoading && "opacity-50 cursor-not-allowed"
                )}
              >
                {userLoading ? (
                  <Loader2 className="animate-spin" size={16} />
                ) : isEditingUser ? (
                  <>
                    <Save size={16} />
                    Salvar
                  </>
                ) : (
                  "Editar"
                )}
              </button>
            </div>
            
            <div className="flex flex-col md:flex-row gap-8">
              <div className="flex flex-col items-center gap-2">
                <div className="relative group">
                  <div className="w-24 h-24 rounded-full bg-slate-200 flex items-center justify-center overflow-hidden border-4 border-slate-50 shadow-sm">
                    {user?.photoUrl ? (
                      <img src={user.photoUrl} alt="Profile" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-2xl font-bold text-slate-400">
                        {user?.name?.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <label className="absolute inset-0 flex items-center justify-center bg-black/50 text-white opacity-0 group-hover:opacity-100 transition-opacity rounded-full cursor-pointer">
                    <Upload size={20} />
                    <input type="file" className="hidden" accept="image/*" onChange={handlePhotoUpload} />
                  </label>
                </div>
                <p className="text-xs text-slate-400">Clique para alterar</p>
              </div>
              
              <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-700">Nome Completo</label>
                  <input
                    type="text"
                    disabled={!isEditingUser}
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </div>
                
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-700">Cargo</label>
                  <input
                    type="text"
                    disabled={!isEditingUser} 
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 disabled:bg-slate-50 disabled:text-slate-500"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-700">Email</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-2.5 text-slate-400" size={18} />
                    <input
                      type="email"
                      disabled={!isEditingUser}
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full pl-10 pr-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 disabled:bg-slate-50 disabled:text-slate-500"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-700">Telefone</label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-2.5 text-slate-400" size={18} />
                    <input
                      type="tel"
                      disabled={!isEditingUser}
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className="w-full pl-10 pr-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900 disabled:bg-slate-50 disabled:text-slate-500"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* User Management Section */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-200 flex justify-between items-center">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-slate-100 text-slate-600 rounded-lg">
              <Shield size={24} />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-slate-800">Gerenciamento de Usuários</h3>
              <p className="text-slate-500 text-sm">Adicione e remova usuários do sistema.</p>
            </div>
          </div>
          <button
            onClick={() => setShowAddUser(!showAddUser)}
            className="px-4 py-2 bg-slate-900 text-white rounded-lg text-sm font-medium hover:bg-slate-800 transition-colors flex items-center gap-2"
          >
            <Plus size={16} />
            Novo Usuário
          </button>
        </div>

        {showAddUser && (
          <div className="p-6 bg-slate-50 border-b border-slate-200 animate-in slide-in-from-top-2">
            <h4 className="font-medium text-slate-900 mb-4">Adicionar Novo Usuário</h4>
            <form onSubmit={handleCreateUser} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <input
                type="text"
                placeholder="Nome Completo"
                className="px-3 py-2 border border-slate-200 rounded-lg"
                value={newUser.name}
                onChange={e => setNewUser({...newUser, name: e.target.value})}
                required
              />
              <input
                type="text"
                placeholder="Usuário (Login)"
                className="px-3 py-2 border border-slate-200 rounded-lg"
                value={newUser.username}
                onChange={e => setNewUser({...newUser, username: e.target.value})}
                required
              />
              <input
                type="password"
                placeholder="Senha"
                className="px-3 py-2 border border-slate-200 rounded-lg"
                value={newUser.password}
                onChange={e => setNewUser({...newUser, password: e.target.value})}
                required
              />
              <input
                type="email"
                placeholder="Email (Opcional)"
                className="px-3 py-2 border border-slate-200 rounded-lg"
                value={newUser.email}
                onChange={e => setNewUser({...newUser, email: e.target.value})}
              />
              <div className="md:col-span-2 flex justify-end gap-2 mt-2">
                <button
                  type="button"
                  onClick={() => setShowAddUser(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-200 rounded-lg text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm hover:bg-emerald-700"
                >
                  Criar Usuário
                </button>
              </div>
            </form>
          </div>
        )}

        <div className="p-6">
          <div className="space-y-4">
            {users.map(u => (
              <div key={u.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-lg border border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 bg-white rounded-full flex items-center justify-center text-slate-600 font-bold border border-slate-200">
                    {u.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="font-medium text-slate-900">{u.name}</p>
                    <p className="text-xs text-slate-500">@{u.username} • {u.role}</p>
                  </div>
                </div>
                {u.username !== 'admin' && (
                  <button className="text-slate-400 hover:text-red-500 transition-colors">
                    <Trash2 size={18} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Revenue Categories Management */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-slate-800 mb-4">Categorias de Receita</h3>
          <div className="flex gap-2 mb-4">
            <input 
              type="text" 
              placeholder="Nova Categoria de Receita" 
              className="border border-slate-300 p-2 rounded-lg flex-1 text-sm outline-none focus:ring-2 focus:ring-slate-500" 
              value={newRevenueCategory}
              onChange={(e) => setNewRevenueCategory(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddRevenueCategory()}
            />
            <button 
              onClick={handleAddRevenueCategory}
              className="bg-slate-900 text-white px-4 rounded-lg hover:bg-slate-800 transition-colors"
            >
              <Plus size={20} />
            </button>
          </div>
          <div className="space-y-2 max-h-60 overflow-y-auto pr-2">
            {incomeCategories.map(cat => (
              <div key={cat} className="flex justify-between items-center p-3 bg-slate-50 rounded-lg group hover:bg-slate-100 transition-colors">
                {editingRevenueCategory === cat ? (
                  <div className="flex gap-2 flex-1 mr-2">
                    <input 
                      type="text" 
                      value={editRevenueCategoryValue}
                      onChange={(e) => setEditRevenueCategoryValue(e.target.value)}
                      className="border border-blue-300 p-1 rounded text-sm flex-1 outline-none"
                      autoFocus
                      onKeyDown={(e) => e.key === 'Enter' && saveEditRevenueCategory()}
                    />
                    <button onClick={saveEditRevenueCategory} className="text-emerald-600 hover:text-emerald-700">
                      <CheckCircle size={16} />
                    </button>
                    <button onClick={() => setEditingRevenueCategory(null)} className="text-red-500 hover:text-red-600">
                      <X size={16} />
                    </button>
                  </div>
                ) : (
                  <span className="text-sm font-medium text-slate-700">{cat}</span>
                )}
                
                {!editingRevenueCategory && (
                  <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button 
                      onClick={() => startEditRevenueCategory(cat)}
                      className="text-slate-400 hover:text-blue-600 transition-colors"
                    >
                      <Edit2 size={16} />
                    </button>
                    <button 
                      onClick={() => removeRevenueCategory(cat)}
                      className="text-slate-400 hover:text-red-600 transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Cost Centers Management */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-slate-800 mb-4">Centros de Custo</h3>
          <div className="flex gap-2 mb-4">
            <input 
              type="text" 
              placeholder="Novo Centro de Custo" 
              className="border border-slate-300 p-2 rounded-lg flex-1 text-sm outline-none focus:ring-2 focus:ring-slate-500" 
              value={newCostCenter}
              onChange={(e) => setNewCostCenter(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddCostCenter()}
            />
            <button 
              onClick={handleAddCostCenter}
              className="bg-slate-900 text-white px-4 rounded-lg hover:bg-slate-800 transition-colors"
            >
              <Plus size={20} />
            </button>
          </div>
          <div className="space-y-2 max-h-60 overflow-y-auto pr-2">
            {costCenters.map(cc => (
              <div key={cc} className="flex justify-between items-center p-3 bg-slate-50 rounded-lg group hover:bg-slate-100 transition-colors">
                {editingCostCenter === cc ? (
                  <div className="flex gap-2 flex-1 mr-2">
                    <input 
                      type="text" 
                      value={editCostCenterValue}
                      onChange={(e) => setEditCostCenterValue(e.target.value)}
                      className="border border-blue-300 p-1 rounded text-sm flex-1 outline-none"
                      autoFocus
                    />
                    <button onClick={saveEditCostCenter} className="text-emerald-600 hover:text-emerald-700">
                      <CheckCircle size={16} />
                    </button>
                    <button onClick={() => setEditingCostCenter(null)} className="text-red-500 hover:text-red-600">
                      <X size={16} />
                    </button>
                  </div>
                ) : (
                  <span className="text-sm font-medium text-slate-700">{cc}</span>
                )}
                
                {!editingCostCenter && (
                  <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button 
                      onClick={() => startEditCostCenter(cc)}
                      className="text-slate-400 hover:text-blue-600 transition-colors"
                    >
                      <Edit2 size={16} />
                    </button>
                    <button 
                      onClick={() => removeCostCenter(cc)}
                      className="text-slate-400 hover:text-red-600 transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Expense Categories Management */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-slate-800 mb-4">Categorias de Despesa</h3>
          <div className="flex gap-2 mb-4">
            <input 
              type="text" 
              placeholder="Nova Categoria de Despesa" 
              className="border border-slate-300 p-2 rounded-lg flex-1 text-sm outline-none focus:ring-2 focus:ring-slate-500" 
              value={newExpenseCategory}
              onChange={(e) => setNewExpenseCategory(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddExpenseCategory()}
            />
            <button 
              onClick={handleAddExpenseCategory}
              className="bg-slate-900 text-white px-4 rounded-lg hover:bg-slate-800 transition-colors"
            >
              <Plus size={20} />
            </button>
          </div>
          <div className="space-y-2 max-h-60 overflow-y-auto pr-2">
            {getCategoriesByCostCenter('').map(cat => (
              <div key={cat} className="flex justify-between items-center p-3 bg-slate-50 rounded-lg group hover:bg-slate-100 transition-colors">
                {editingCategory === cat ? (
                  <div className="flex gap-2 flex-1 mr-2">
                    <input 
                      type="text" 
                      value={editCategoryValue}
                      onChange={(e) => setEditCategoryValue(e.target.value)}
                      className="border border-blue-300 p-1 rounded text-sm flex-1 outline-none"
                      autoFocus
                      onKeyDown={(e) => e.key === 'Enter' && saveEditCategory()}
                    />
                    <button onClick={saveEditCategory} className="text-emerald-600 hover:text-emerald-700">
                      <CheckCircle size={16} />
                    </button>
                    <button onClick={() => setEditingCategory(null)} className="text-red-500 hover:text-red-600">
                      <X size={16} />
                    </button>
                  </div>
                ) : (
                  <span className="text-sm font-medium text-slate-700">{cat}</span>
                )}
                
                {!editingCategory && (
                  <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button 
                      onClick={() => startEditCategory(cat)}
                      className="text-slate-400 hover:text-blue-600 transition-colors"
                    >
                      <Edit2 size={16} />
                    </button>
                    <button 
                      onClick={() => removeCategory(cat)}
                      className="text-slate-400 hover:text-red-600 transition-colors"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Notifications Section */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">

        <div className="flex items-start gap-4">
          <div className="p-3 bg-blue-50 text-blue-600 rounded-lg">
            <Bell size={24} />
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-slate-800 mb-1">Alertas e Notificações</h3>
            <p className="text-slate-500 text-sm mb-4">
              Configure o recebimento de lembretes de contas a pagar e alertas de fluxo de caixa.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">E-mail para notificações</label>
                  <div className="flex gap-2">
                    <input 
                      type="email" 
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="seu@email.com"
                      className="flex-1 border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                    <button 
                      onClick={handleSaveEmail}
                      className="bg-slate-900 text-white px-4 py-2 rounded-lg hover:bg-slate-800 transition-colors flex items-center gap-2"
                    >
                      <Save size={16} /> Salvar
                    </button>
                  </div>
                  {showSuccess && (
                    <p className="text-emerald-600 text-xs mt-2 flex items-center gap-1">
                      <CheckCircle size={12} /> E-mail salvo com sucesso!
                    </p>
                  )}
                </div>

                <div className="space-y-3 pt-2">
                  <div className="flex items-center gap-3">
                    <input 
                      type="checkbox" 
                      id="notifyEnabled"
                      checked={notificationSettings.enabled}
                      onChange={(e) => updateNotificationSettings({ enabled: e.target.checked })}
                      className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                    />
                    <label htmlFor="notifyEnabled" className="text-sm font-medium text-slate-700">Ativar Notificações</label>
                  </div>

                  <div className={`space-y-3 pl-7 ${!notificationSettings.enabled && 'opacity-50 pointer-events-none'}`}>
                    <div className="flex items-center gap-3">
                      <input 
                        type="checkbox" 
                        id="notifySameDay"
                        checked={notificationSettings.notifyOnSameDay}
                        onChange={(e) => updateNotificationSettings({ notifyOnSameDay: e.target.checked })}
                        className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                      />
                      <label htmlFor="notifySameDay" className="text-sm text-slate-600">Avisar imediatamente se vencer no dia do cadastro</label>
                    </div>

                    <div className="flex items-center gap-3">
                      <input 
                        type="checkbox" 
                        id="notifyRegistration"
                        checked={notificationSettings.notifyAfterRegistration}
                        onChange={(e) => updateNotificationSettings({ notifyAfterRegistration: e.target.checked })}
                        className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                      />
                      <label htmlFor="notifyRegistration" className="text-sm text-slate-600">Confirmar cadastro por e-mail</label>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-sm text-slate-600">Lembrar</span>
                      <input 
                        type="number" 
                        min="1" 
                        max="30"
                        value={notificationSettings.notifyDaysBefore}
                        onChange={(e) => updateNotificationSettings({ notifyDaysBefore: parseInt(e.target.value) || 1 })}
                        className="w-16 border border-slate-300 rounded px-2 py-1 text-sm text-center"
                      />
                      <span className="text-sm text-slate-600">dias antes do vencimento</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 h-fit">
                <h4 className="font-medium text-slate-800 text-sm mb-2">Resumo das Regras Ativas:</h4>
                <ul className="text-xs text-slate-600 space-y-2">
                  {notificationSettings.enabled ? (
                    <>
                      {notificationSettings.notifyOnSameDay && (
                        <li className="flex items-center gap-2">
                          <CheckCircle size={12} className="text-emerald-500" />
                          Alerta imediato para contas vencendo hoje
                        </li>
                      )}
                      <li className="flex items-center gap-2">
                        <CheckCircle size={12} className="text-emerald-500" />
                        Lembrete {notificationSettings.notifyDaysBefore} dias antes do vencimento
                      </li>
                      {notificationSettings.notifyAfterRegistration && (
                        <li className="flex items-center gap-2">
                          <CheckCircle size={12} className="text-emerald-500" />
                          Confirmação de cadastro de nova conta
                        </li>
                      )}
                      <li className="flex items-center gap-2">
                        <CheckCircle size={12} className="text-emerald-500" />
                        Alerta de risco de caixa (Projeção negativa)
                      </li>
                    </>
                  ) : (
                    <li className="flex items-center gap-2 text-slate-400">
                      <AlertTriangle size={12} />
                      Notificações desativadas
                    </li>
                  )}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Data Management Section */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-slate-100 text-slate-600 rounded-lg">
            <Database size={24} />
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-slate-800 mb-1">Gestão de Dados</h3>
            <p className="text-slate-500 text-sm mb-6">
              Gerencie o banco de dados local da aplicação. Use com cautela.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Backup */}
              <div className="border border-slate-200 rounded-lg p-4 hover:border-slate-300 transition-colors">
                <h4 className="font-medium text-slate-800 mb-2 flex items-center gap-2">
                  <Download size={18} className="text-slate-500" /> Backup dos Dados
                </h4>
                <p className="text-xs text-slate-500 mb-4">
                  Baixe uma cópia completa de todos os lançamentos em formato JSON.
                </p>
                <button 
                  onClick={exportTransactions}
                  className="text-sm border border-slate-300 text-slate-700 px-4 py-2 rounded-lg hover:bg-slate-50 transition-colors w-full"
                >
                  Exportar Backup
                </button>
              </div>

              {/* OFX Import */}
              <div className="border border-slate-200 rounded-lg p-4 hover:border-slate-300 transition-colors">
                <h4 className="font-medium text-slate-800 mb-2 flex items-center gap-2">
                  <Upload size={18} className="text-slate-500" /> Conciliação Bancária
                </h4>
                <p className="text-xs text-slate-500 mb-4">
                  Importe seu extrato bancário (.OFX) para conciliar lançamentos.
                </p>
                <div className="relative">
                  <input 
                    type="file" 
                    accept=".ofx"
                    onChange={handleOFXUpload}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                  <button className="text-sm bg-slate-900 text-white px-4 py-2 rounded-lg hover:bg-slate-800 transition-colors w-full">
                    Importar OFX
                  </button>
                </div>
                {importResult && (
                  <p className="text-xs text-emerald-600 mt-2 font-medium animate-in fade-in">
                    {importResult.imported} importados, {importResult.skipped} duplicados.
                  </p>
                )}
              </div>

              {/* Reset */}
              <div className="border border-red-100 bg-red-50/30 rounded-lg p-4">
                <h4 className="font-medium text-red-900 mb-2 flex items-center gap-2">
                  <Trash2 size={18} className="text-red-500" /> Zerar Banco de Dados
                </h4>
                <p className="text-xs text-red-800/70 mb-4">
                  Atenção: Esta ação é irreversível. Todos os lançamentos serão apagados.
                </p>
                
                {!showDeleteConfirm ? (
                  <button 
                    onClick={() => setShowDeleteConfirm(true)}
                    className="text-sm bg-white border border-red-200 text-red-600 px-4 py-2 rounded-lg hover:bg-red-50 transition-colors w-full"
                  >
                    Zerar Dados
                  </button>
                ) : (
                  <div className="flex gap-2">
                    <button 
                      onClick={handleClearData}
                      className="flex-1 text-sm bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition-colors"
                    >
                      Confirmar
                    </button>
                    <button 
                      onClick={() => setShowDeleteConfirm(false)}
                      className="flex-1 text-sm bg-white border border-slate-200 text-slate-600 px-4 py-2 rounded-lg hover:bg-slate-50 transition-colors"
                    >
                      Cancelar
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
