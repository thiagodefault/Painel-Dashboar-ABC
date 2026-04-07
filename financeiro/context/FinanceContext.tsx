import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Transaction, TransactionType, TransactionStatus, CostType, Recurrence, Attachment, AuditLog, AppNotification, AccountType, CompanyInfo } from '../types';
import { addDays, subDays, startOfMonth, endOfMonth, isSameMonth, isBefore, isAfter, parseISO, addMonths, addWeeks, addYears, isWithinInterval, isSameDay } from 'date-fns';
import { formatCurrency } from '../lib/utils';
import { useAuth } from '../contexts/AuthContext';

interface FinanceContextType {
  transactions: Transaction[];
  addTransaction: (t: Omit<Transaction, 'id' | 'auditLogs' | 'entryDate'> & { entryDate?: Date }) => void;
  updateTransaction: (id: string, t: Partial<Transaction>) => void;
  deleteTransaction: (id: string) => void;
  importOFX: (fileContent: string) => { imported: number, skipped: number };
  currentUser: string;
  // ... existing fields
  getDashboardKPIs: (startDate?: Date, endDate?: Date) => any;
  getCashFlowData: (startDate?: Date, endDate?: Date) => any[];
  getDREData: (startDate: Date, endDate: Date, costCenter?: string) => any[];
  isCeoMode: boolean;
  toggleCeoMode: () => void;
  clearTransactions: () => void;
  exportTransactions: () => void;
  notificationEmail: string;
  saveEmail: (email: string) => void;
  categories: string[];
  addCategory: (cat: string) => void;
  removeCategory: (cat: string) => void;
  updateCategory: (oldName: string, newName: string) => void;
  costCenters: string[];
  addCostCenter: (cc: string) => void;
  removeCostCenter: (cc: string) => void;
  updateCostCenter: (oldName: string, newName: string) => void;
  getCategoryGroup: (category: string) => 'RECEITA' | 'CUSTO OPERACIONAL' | 'DESPESAS FIXAS' | 'DESPESAS ADMINISTRATIVAS' | 'IMPOSTOS' | undefined;
  getCategoriesByCostCenter: (costCenter: string) => string[];
  getIncomeCategories: () => string[];
  addRevenueCategory: (category: string) => void;
  removeRevenueCategory: (category: string) => void;
  updateRevenueCategory: (oldName: string, newName: string) => void;
  updateCategoryMapping: (costCenter: string, newCategories: string[]) => void;
  renegotiateTransaction: (originalIds: string[], description: string, totalAmount: number, installments: number, firstDueDate: Date) => void;
  notificationSettings: NotificationSettings;
  updateNotificationSettings: (settings: Partial<NotificationSettings>) => void;
  notifications: AppNotification[];
  // Hierarquia de Custos
  masters: string[];
  getSubCategories: (master: string) => string[];
  getDetailedItems: (master: string, sub: string) => string[];
  
  markNotificationAsRead: (id: string) => void;
  markAllNotificationsAsRead: () => void;
  deleteNotification: (id: string) => void;
  transferFunds: (from: AccountType, to: AccountType, amount: number, date: Date) => void;
  getAccountBalances: () => { physical: number, c6: number, itau: number };
  setAccountBalance: (account: AccountType, targetBalance: number, date: Date) => void;
  companyInfo: CompanyInfo;
  updateCompanyInfo: (info: Partial<CompanyInfo>) => void;
}

interface NotificationSettings {
  enabled: boolean;
  notifyOnSameDay: boolean;
  notifyDaysBefore: number;
  notifyAfterRegistration: boolean;
}

const FinanceContext = createContext<FinanceContextType | undefined>(undefined);

  // Classification Logic
  const classifyTransaction = (description: string, amount: number): Partial<Transaction> => {
    const desc = description.toLowerCase();
    let classification: Partial<Transaction> = {
      confidence: 0.5,
      autoClassified: true
    };

    // 1. RECEITA
    if (amount > 0 || desc.includes('recebimento') || desc.includes('venda') || desc.includes('margem')) {
      classification.type = 'income';
      classification.masterGroup = 'Outros'; 
      classification.costType = 'variable';
      // Income has no cost center
      
      if (desc.includes('franquia') || desc.includes('royalties')) {
        classification.category = 'Margem Franquia';
        classification.confidence = 0.9;
      } else if (desc.includes('loja') || desc.includes('balcão')) {
        classification.category = 'Venda Loja';
        classification.confidence = 0.8;
      } else {
        classification.category = 'Outras Receitas';
        classification.confidence = 0.6;
      }
      return classification;
    }

    // EXPENSES
    classification.type = 'expense';

    // 2. IMPOSTOS
    if (desc.includes('simples') || desc.includes('das') || desc.includes('fgts') || desc.includes('inss') || desc.includes('imposto')) {
      classification.masterGroup = 'Administrativo';
      classification.subCategory = 'Impostos e Encargos';
      classification.costCenter = desc.includes('fgts') ? 'FGTS' : desc.includes('inss') ? 'INSS' : 'Simples Nacional';
      classification.costType = desc.includes('fgts') || desc.includes('inss') ? 'fixed' : 'variable';
      classification.confidence = 0.95;
    }

    // 3. OPERACIONAL
    else if (desc.includes('aluguel') || desc.includes('condomínio') || desc.includes('energia') || desc.includes('internet')) {
      classification.masterGroup = 'Administrativo';
      classification.subCategory = 'Utilidades e Aluguel';
      classification.costCenter = desc.includes('aluguel') ? 'Aluguel' : desc.includes('energia') ? 'Energia' : 'Internet';
      classification.costType = desc.includes('aluguel') ? 'fixed' : 'variable';
      classification.confidence = 0.95;
    }

    // 4. COMERCIAL
    else if (desc.includes('marketing') || desc.includes('comissão') || desc.includes('evento')) {
      classification.masterGroup = 'Comercial';
      classification.subCategory = 'Marketing e Vendas';
      classification.costCenter = desc.includes('marketing') ? 'Marketing' : desc.includes('comissão') ? 'Comissão' : 'Eventos';
      classification.costType = 'variable';
      classification.confidence = 0.9;
    }

    // 5. ADMINISTRATIVO
    else if (desc.includes('salário') || desc.includes('folha') || desc.includes('adiantamento') || desc.includes('prolabore')) {
      classification.masterGroup = 'Administrativo';
      classification.subCategory = 'Pessoal';
      classification.costCenter = desc.includes('salário') ? 'Salários' : 'Prolabore';
      classification.costType = 'fixed';
      classification.confidence = 0.95;
    }

    // 6. FINANCEIRO
    else if (desc.includes('tarifa') || desc.includes('juros') || desc.includes('multa')) {
      classification.masterGroup = 'Financeiro';
      classification.subCategory = 'Taxas e Juros';
      classification.costCenter = desc.includes('tarifa') ? 'Tarifas Bancárias' : 'Juros e Multas';
      classification.costType = 'variable';
      classification.confidence = 0.9;
    } else {
      // Fallback
      classification.masterGroup = 'Administrativo';
      classification.subCategory = 'Outros';
      classification.costCenter = 'Diversos';
      classification.costType = 'variable';
      classification.confidence = 0.3;
    }

    return classification;
  };

  // Mock Data Generator
  const generateMockData = (): Transaction[] => {
    const data: Transaction[] = [];
    const today = new Date();
    
    // Generate 3 months of data
    for (let i = -45; i <= 45; i++) {
      const date = addDays(today, i);
      const isFuture = i > 0;
      
      // Random daily transactions
      const dailyCount = Math.floor(Math.random() * 4) + 1;
      
      for (let j = 0; j < dailyCount; j++) {
        const isIncome = Math.random() > 0.6;
        const amount = isIncome 
          ? Math.random() * 5000 + 1000 
          : Math.random() * 1000 + 100;
        
        const description = isIncome
          ? (Math.random() > 0.7 ? 'Margem Franquia Ref. Venda #123' : 'Venda Loja Balcão')
          : (['Pagamento Frete', 'Conta de Luz', 'Compra Material Escritório', 'Pagamento Sistema', 'Gasolina Entrega'][Math.floor(Math.random() * 5)]);

        const classification = classifyTransaction(description, isIncome ? amount : -amount);

        const accountRand = Math.random();
        const account: AccountType = accountRand > 0.7 ? 'itau' : accountRand > 0.3 ? 'c6' : 'physical';

        data.push({
          id: Math.random().toString(36).substr(2, 9),
          description,
          amount,
          type: isIncome ? 'income' : 'expense',
          status: isFuture ? 'pending' : (Math.random() > 0.1 ? 'paid' : 'overdue'),
          dueDate: date,
          competenceDate: date,
          entryDate: subDays(date, Math.floor(Math.random() * 5)),
          category: classification.costCenter || 'Diversos', // This is the detailed item
          subCategory: classification.subCategory || 'Outros',
          masterGroup: classification.masterGroup || 'Administrativo',
          costCenter: 'Loja Itu', // Responsável fixo para o mock
          costType: classification.costType || 'variable',
          account,
          supplier: !isIncome ? 'Fornecedor Geral' : undefined,
          confidence: classification.confidence,
          autoClassified: true
        });
      }
    }
    
    // Add specific fixed costs - only once per month
    const fixedDates = [startOfMonth(today), startOfMonth(subDays(today, 30))];
    fixedDates.forEach(d => {
      // Aluguel
      data.push({
        id: Math.random().toString(36).substr(2, 9),
        description: 'Aluguel Loja Principal',
        amount: 8500,
        type: 'expense',
        status: isBefore(d, today) ? 'paid' : 'pending',
        dueDate: d,
        competenceDate: d,
        entryDate: startOfMonth(d),
        category: 'Aluguel',
        group: 'DESPESAS OPERACIONAIS',
        costCenter: 'Operacional',
        costType: 'fixed',
        account: 'c6',
        confidence: 1.0,
        autoClassified: true
      });
      
      // Folha
      data.push({
        id: Math.random().toString(36).substr(2, 9),
        description: 'Folha de Pagamento Mensal',
        amount: 22000,
        type: 'expense',
        status: isBefore(d, today) ? 'paid' : 'pending',
        dueDate: addDays(d, 5),
        competenceDate: d,
        entryDate: startOfMonth(d),
        category: 'Salários',
        group: 'DESPESAS ADMINISTRATIVAS',
        costCenter: 'Administrativo',
        costType: 'fixed',
        account: 'c6',
        confidence: 1.0,
        autoClassified: true
      });

        // Marketing
        data.push({
          id: Math.random().toString(36).substr(2, 9),
          description: 'Facebook Ads Campanha',
          amount: 1500,
          type: 'expense',
          status: isBefore(d, today) ? 'paid' : 'pending',
          dueDate: addDays(d, 10),
          competenceDate: d,
          entryDate: startOfMonth(d),
          category: 'Marketing',
          group: 'DESPESAS COMERCIAIS',
          costCenter: 'Comercial',
          costType: 'variable',
          account: 'c6',
          confidence: 1.0,
          autoClassified: true
        });
    });

    return data;
  };

export const FinanceProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const currentUser = user?.name || "Sistema";

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [companyInfo, setCompanyInfo] = useState<CompanyInfo>({
    name: 'ABC da Construção',
    cnpj: '00.000.000/0001-00',
    address: 'Rua Principal, 123 - Centro',
    phone: '(11) 99999-9999',
    email: 'financeiro@abc.com.br',
    owner: 'João Silva',
    logoUrl: ''
  });

  const updateCompanyInfo = (info: Partial<CompanyInfo>) => {
    const newInfo = { ...companyInfo, ...info };
    setCompanyInfo(newInfo);
    fetch('/financeiro/api/api.php?action=save-setting', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: 'companyInfo', value: newInfo })
    });
  };
  const [isCeoMode, setIsCeoMode] = useState(false);
  const [notificationEmail, setNotificationEmail] = useState('');
  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>({
    enabled: true,
    notifyOnSameDay: true,
    notifyDaysBefore: 2,
    notifyAfterRegistration: false
  });
  
  // Default Categories and Cost Centers
  const [costCenters, setCostCenters] = useState<string[]>([
    'Comercial', 'Operação da Loja', 'Funcionários', 'Administrativo', 'Financeiro', 'Impostos'
  ]);

  // Income Categories
  const [incomeCategories, setIncomeCategories] = useState<string[]>([
    'Margem Franquia', 'Venda Loja', 'Outras Receitas'
  ]);

  // Expense Categories (Global List)
  const [expenseCategories, setExpenseCategories] = useState<string[]>([
    'Aluguel', 'Energia', 'Água', 'Internet', 'Telefone', 'Manutenção', 'Sistemas', 
    'Material de Limpeza', 'Material de Escritório', 'RT Arquitetos', 'Marketing', 
    'Publicidade', 'Tráfego Pago', 'Comissões', 'Eventos', 'Brindes', 'Contabilidade', 
    'Softwares', 'Consultorias', 'Cursos', 'Equipamentos', 'Tarifas Bancárias', 
    'Juros', 'Multas', 'Antecipações', 'Simples Nacional', 'INSS', 'FGTS', 'Taxas Municipais'
  ]);

  // Deprecated: categoryMapping is no longer used for strict validation, but we keep the type definition if needed elsewhere
  // We will remove the state and logic related to it.

  const getCategoriesByCostCenter = (costCenter: string): string[] => {
    // Return ALL expense categories regardless of cost center
    return expenseCategories.sort();
  };

  const getIncomeCategories = (): string[] => {
    return incomeCategories;
  };

  const addRevenueCategory = (category: string) => {
    const newCats = [...incomeCategories, category];
    setIncomeCategories(newCats);
    fetch('/financeiro/api/api.php?action=save-category', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: category, type: 'income' })
    });
  };

  const removeRevenueCategory = (category: string) => {
    const newCats = incomeCategories.filter(c => c !== category);
    setIncomeCategories(newCats);
    fetch('/financeiro/api/api.php?action=delete-category', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: category })
    });
  };

  const updateRevenueCategory = (oldName: string, newName: string) => {
    const newCats = incomeCategories.map(c => c === oldName ? newName : c);
    setIncomeCategories(newCats);
    
    // Update in DB
    fetch('/financeiro/api/api.php?action=delete-category', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: oldName }) })
      .then(() => {
        fetch('/financeiro/api/api.php?action=save-category', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: newName, type: 'income' })
        });
      });

    // Update transactions
    const updatedTransactions = transactions.map(t => {
      if (t.type === 'income' && t.category === oldName) {
        const updatedT = { ...t, category: newName };
        // Update each transaction in DB
        fetch(`/financeiro/api/api.php?id=${t.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatedT)
        });
        return updatedT;
      }
      return t;
    });
    setTransactions(updatedTransactions);
  };

  // Expense Category Management
  const addCategory = (cat: string) => {
    const newCats = [...expenseCategories, cat];
    setExpenseCategories(newCats);
    fetch('/financeiro/api/api.php?action=save-category', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: cat, type: 'expense' })
    });
  };

  const removeCategory = (cat: string) => {
    const newCats = expenseCategories.filter(c => c !== cat);
    setExpenseCategories(newCats);
    fetch('/financeiro/api/api.php?action=delete-category', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: cat })
    });
  };

  const updateCategory = (oldName: string, newName: string) => {
    const newCats = expenseCategories.map(c => c === oldName ? newName : c);
    setExpenseCategories(newCats);
    
    // Update in DB
    fetch(`/financeiro/api/api.php?action=delete-category&name=${encodeURIComponent(oldName)}`, { method: 'DELETE' })
      .then(() => {
        fetch('/financeiro/api/api.php?action=save-category', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: newName, type: 'expense' })
        });
      });

    // Update Transactions
    const updatedTransactions = transactions.map(t => {
      if (t.subCategory === oldName) {
        const updatedT = { ...t, subCategory: newName };
        // Update each transaction in DB
        fetch(`/financeiro/api/api.php?id=${t.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatedT)
        });
        return updatedT;
      }
      return t;
    });
    setTransactions(updatedTransactions);
  };

  // Deprecated or unused now
  const updateCategoryMapping = (costCenter: string, newCategories: string[]) => {
    // No-op
  };

  const getCategoryGroup = (category: string): 'RECEITA' | 'DESPESAS OPERACIONAIS' | 'DESPESAS COMERCIAIS' | 'DESPESAS ADMINISTRATIVAS' | 'DESPESAS FINANCEIRAS' | 'IMPOSTOS' | undefined => {
    if (incomeCategories.includes(category)) return 'RECEITA';
    // For expenses, we can't determine group solely by category anymore since they are global.
    // The group should be determined by the Cost Center of the transaction.
    return undefined;
  };

  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  useEffect(() => {
    const loadData = async () => {
      // 1. Tentar carregar do Banco de Dados (Hostgator via API)
      try {
        // Fetch Transactions
        const transResponse = await fetch('/financeiro/api/api.php?action=transactions');
        if (transResponse.ok) {
          const dbTransactions = await transResponse.json();
          if (dbTransactions && Array.isArray(dbTransactions)) {
            const parsed = dbTransactions.map((t: any) => ({
              ...t,
              amount: parseFloat(t.amount),
              dueDate: new Date(t.dueDate),
              competenceDate: t.competenceDate ? new Date(t.competenceDate) : new Date(t.dueDate),
              paymentDate: t.paymentDate ? new Date(t.paymentDate) : undefined,
              entryDate: t.entryDate ? new Date(t.entryDate) : new Date(t.dueDate),
              tags: typeof t.tags === 'string' ? JSON.parse(t.tags) : (t.tags || []),
              recurrence: typeof t.recurrence === 'string' ? JSON.parse(t.recurrence) : (t.recurrence || null),
              auditLogs: typeof t.auditLogs === 'string' ? JSON.parse(t.auditLogs) : (t.auditLogs || []),
              attachments: typeof t.attachments === 'string' ? JSON.parse(t.attachments) : (t.attachments || []),
            }));
            setTransactions(parsed);
          }
        }

        // Fetch Categories
        const catResponse = await fetch('/financeiro/api/api.php?action=get-categories');
        if (catResponse.ok) {
          const dbCats = await catResponse.json();
          if (Array.isArray(dbCats)) {
            const expenseCats = dbCats.filter(c => c.type === 'expense').map(c => c.name);
            const incomeCats = dbCats.filter(c => c.type === 'income').map(c => c.name);
            if (expenseCats.length > 0) setExpenseCategories(expenseCats);
            if (incomeCats.length > 0) setIncomeCategories(incomeCats);
          }
        }

        // Fetch Cost Centers
        const ccResponse = await fetch('/financeiro/api/api.php?action=get-cost-centers');
        if (ccResponse.ok) {
          const dbCCs = await ccResponse.json();
          if (Array.isArray(dbCCs)) {
            const ccNames = dbCCs.map(cc => cc.name);
            if (ccNames.length > 0) setCostCenters(ccNames);
          }
        }

        // Fetch Notifications
        const notifResponse = await fetch('/financeiro/api/api.php?action=get-notifications');
        if (notifResponse.ok) {
          const dbNotifs = await notifResponse.json();
          if (Array.isArray(dbNotifs)) {
            const parsedNotifs = dbNotifs.map(n => ({
              ...n,
              date: new Date(n.date),
              read: n.isRead
            }));
            setNotifications(parsedNotifs);
          }
        }

        // Fetch Settings
        const settingsResponse = await fetch('/financeiro/api/api.php?action=get-settings');
        if (settingsResponse.ok) {
          const dbSettings = await settingsResponse.json();
          if (dbSettings.companyInfo) setCompanyInfo(dbSettings.companyInfo);
          if (dbSettings.notificationSettings) setNotificationSettings(dbSettings.notificationSettings);
          if (dbSettings.notificationEmail) setNotificationEmail(dbSettings.notificationEmail);
        }

      } catch (error) {
        console.warn('Erro ao carregar do banco:', error);
      }
    };

    loadData();
  }, [user]); // Add user as dependency to reload if user changes

  const masters = ['Administrativo', 'Comercial', 'Financeiro', 'Outros'];
  
  const getSubCategories = (master: string): string[] => {
    switch (master) {
      case 'Administrativo': return ['Pessoal', 'Utilidades e Aluguel', 'Impostos e Encargos', 'Manutenção e Limpeza', 'Sistemas e Softwares', 'Contabilidade e Consultoria', 'Outros ADM'];
      case 'Comercial': return ['Marketing e Vendas', 'Eventos e Brindes', 'Logística e Fretes', 'Comissões', 'Outros COM'];
      case 'Financeiro': return ['Taxas e Juros', 'Tarifas Bancárias', 'Investimentos', 'Outros FIN'];
      default: return ['Diversos'];
    }
  };

  const getDetailedItems = (master: string, sub: string): string[] => {
    // Basic hierarchy for demo/start
    if (sub === 'Pessoal') return ['Salários', 'Pró-labore', 'Adiantamento', 'Férias', 'Rescisão', 'Benefícios (VT/VR)'];
    if (sub === 'Impostos e Encargos') return ['Simples Nacional', 'FGTS', 'INSS', 'IRRF', 'Taxas Governamentais'];
    if (sub === 'Utilidades e Aluguel') return ['Aluguel', 'Energia', 'Água', 'Internet', 'Condomínio'];
    if (sub === 'Marketing e Vendas') return ['Google/Facebook Ads', 'Artes/Design', 'Branding', 'Publicidade', 'Landing Pages'];
    if (sub === 'Taxas e Juros') return ['Juros de Cartão', 'Multas de Atraso', 'Tarifas Mensais', 'Anuidades'];
    
    return ['Geral', 'Diversos', 'Outros Detalhes'];
  };

  const markNotificationAsRead = (id: string) => {
    const updatedNotifications = notifications.map(n => 
      n.id === id ? { ...n, read: true } : n
    );
    setNotifications(updatedNotifications);
    
    const notif = updatedNotifications.find(n => n.id === id);
    if (notif) {
      fetch('/financeiro/api/api.php?action=save-notification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...notif, isRead: true })
      });
    }
  };

  const deleteNotification = (id: string) => {
    const updatedNotifications = notifications.filter(n => n.id !== id);
    setNotifications(updatedNotifications);
    fetch('/financeiro/api/api.php?action=delete-notification', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    });
  };

  const markAllNotificationsAsRead = () => {
    const updatedNotifications = notifications.map(n => ({ ...n, read: true }));
    setNotifications(updatedNotifications);
    
    updatedNotifications.forEach(n => {
      fetch('/financeiro/api/api.php?action=save-notification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...n, isRead: true })
      });
    });
  };



  // Check for due notifications on load and transaction changes
  useEffect(() => {
    if (!notificationSettings.enabled) return;

    const today = new Date();
    const newNotifications: AppNotification[] = [];

    transactions.forEach(t => {
      if (t.status === 'paid' || t.type !== 'expense') return;
      
      const isDueToday = isSameDay(t.dueDate, today);
      
      // Check if we already have a notification for this transaction today
      const alreadyNotified = notifications.some(n => 
        n.relatedTransactionId === t.id && 
        isSameDay(n.date, today)
      );

      if (isDueToday && !alreadyNotified) {
        newNotifications.push({
          id: Math.random().toString(36).substr(2, 9),
          type: 'warning',
          title: 'Conta Vencendo Hoje',
          message: `A conta "${t.description}" no valor de ${formatCurrency(t.amount)} vence hoje.`,
          date: new Date(),
          read: false,
          relatedTransactionId: t.id
        });
      }
    });

    if (newNotifications.length > 0) {
      setNotifications(prev => [...newNotifications, ...prev]);
      newNotifications.forEach(n => {
        fetch('/financeiro/api/api.php?action=save-notification', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...n, isRead: false })
        });
      });
    }
  }, [transactions, notificationSettings]);

  const updateNotificationSettings = (settings: Partial<NotificationSettings>) => {
    const newSettings = { ...notificationSettings, ...settings };
    setNotificationSettings(newSettings);
    fetch('/financeiro/api/api.php?action=save-setting', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: 'notificationSettings', value: newSettings })
    });
  };

  const saveEmail = (email: string) => {
    setNotificationEmail(email);
    fetch('/financeiro/api/api.php?action=save-setting', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: 'notificationEmail', value: email })
    });
  };

  // Category Management (Legacy/Global)
  // These functions are already defined above with the new logic.
  // We need to remove these duplicate declarations.


  // Cost Center Management
  const addCostCenter = (cc: string) => {
    const newCCs = [...costCenters, cc];
    setCostCenters(newCCs);
    fetch('/financeiro/api/api.php?action=save-cost-center', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: cc })
    });
  };

  const removeCostCenter = (cc: string) => {
    const newCCs = costCenters.filter(c => c !== cc);
    setCostCenters(newCCs);
    fetch('/financeiro/api/api.php?action=delete-cost-center', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: cc })
    });
  };

  const updateCostCenter = (oldName: string, newName: string) => {
    const newCCs = costCenters.map(c => c === oldName ? newName : c);
    setCostCenters(newCCs);
    
    // Update in DB
    fetch('/financeiro/api/api.php?action=delete-cost-center', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: oldName }) })
      .then(() => {
        fetch('/financeiro/api/api.php?action=save-cost-center', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: newName })
        });
      });

    // Update transactions
    const updatedTransactions = transactions.map(t => {
      if (t.costCenter === oldName) {
        const updatedT = { ...t, costCenter: newName };
        // Update each transaction in DB
        fetch(`/financeiro/api/api.php?id=${t.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatedT)
        });
        return updatedT;
      }
      return t;
    });
    setTransactions(updatedTransactions);
  };


  const transferFunds = (from: AccountType, to: AccountType, amount: number, date: Date) => {
    const transferId = Math.random().toString(36).substr(2, 9);
    
    // Expense from source
    const expense: Transaction = {
      id: Math.random().toString(36).substr(2, 9),
      description: `Transferência para ${to === 'c6' ? 'Banco C6' : to === 'itau' ? 'Banco Itaú' : 'Caixa Loja'}`,
      amount: amount,
      type: 'expense',
      status: 'paid',
      dueDate: date,
      competenceDate: date,
      entryDate: date,
      category: 'Transferência',
      group: 'DESPESAS FINANCEIRAS',
      costCenter: 'Financeiro',
      costType: 'variable',
      account: from,
      isTransfer: true,
      transferId,
      auditLogs: [{
        id: Math.random().toString(36).substr(2, 9),
        date: new Date(),
        action: 'create',
        user: currentUser,
        details: 'Transferência entre contas'
      }]
    };

    // Income to destination
    const income: Transaction = {
      id: Math.random().toString(36).substr(2, 9),
      description: `Transferência de ${from === 'c6' ? 'Banco C6' : from === 'itau' ? 'Banco Itaú' : 'Caixa Loja'}`,
      amount: amount,
      type: 'income',
      status: 'paid',
      dueDate: date,
      competenceDate: date,
      entryDate: date,
      category: 'Transferência',
      group: 'RECEITA',
      costCenter: 'Financeiro',
      costType: 'variable',
      account: to,
      isTransfer: true,
      transferId,
      auditLogs: [{
        id: Math.random().toString(36).substr(2, 9),
        date: new Date(),
        action: 'create',
        user: currentUser,
        details: 'Transferência entre contas'
      }]
    };

    const newTransactions = [expense, income];
    setTransactions(prev => [...prev, ...newTransactions]);

    // ✅ SALVANDO NO BANCO - COM CONVERSÃO DE DATAS
    newTransactions.forEach(async (transaction) => {
      try {
        // ✅ Converter Dates para strings
        const transactionToSave = {
          ...transaction,
          dueDate: transaction.dueDate instanceof Date 
            ? transaction.dueDate.toISOString().split('T')[0] 
            : transaction.dueDate,
          competenceDate: transaction.competenceDate instanceof Date 
            ? transaction.competenceDate.toISOString().split('T')[0] 
            : transaction.competenceDate,
          paymentDate: transaction.paymentDate instanceof Date 
            ? transaction.paymentDate.toISOString().split('T')[0] 
            : transaction.paymentDate,
          entryDate: transaction.entryDate instanceof Date 
            ? transaction.entryDate.toISOString() 
            : transaction.entryDate,
          auditLogs: (transaction.auditLogs || []).map(log => ({
            ...log,
            date: log.date instanceof Date ? log.date.toISOString() : log.date
          }))
        };

        const response = await fetch('/financeiro/api/api.php?action=save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(transactionToSave)
        });

        if (!response.ok) {
          const error = await response.json();
          console.error('Erro ao salvar transferência:', error);
        }
      } catch (error) {
        console.error('Erro ao salvar transferência:', error);
      }
    });
  };


  const getAccountBalances = () => {
    let physical = 0;
    let c6 = 0;
    let itau = 0;

    transactions.forEach(t => {
      if (t.status === 'paid') {
        const value = t.type === 'income' ? t.amount : -t.amount;
        // Use paymentDate if available, otherwise dueDate
        const date = t.paymentDate || t.dueDate;
        
        // Only count if date is today or in the past
        if (date <= new Date()) {
          if (t.account === 'physical') {
            physical += value;
          } else if (t.account === 'c6') {
            c6 += value;
          } else if (t.account === 'itau') {
            itau += value;
          }
        }
      }
    });

    return { physical, c6, itau };
  };

  const setAccountBalance = async (account: AccountType, targetBalance: number, date: Date) => {
    const currentBalances = getAccountBalances();
    const currentBalance = currentBalances[account];
    const difference = targetBalance - currentBalance;
    
    if (Math.abs(difference) < 0.01) return;
 
    const isIncome = difference > 0;
    const adjustment: Transaction = {
      id: Math.random().toString(36).substr(2, 9),
      description: `Ajuste de Saldo (${account})`,
      amount: Math.abs(difference),
      type: isIncome ? 'income' : 'expense',
      status: 'paid',
      dueDate: date,
      competenceDate: date,
      entryDate: date,
      category: 'Ajuste de Saldo',
      subCategory: 'Ajuste de Saldo',
      masterGroup: 'Financeiro' as any,
      costCenter: 'Loja',
      costType: 'variable',
      account: account,
      auditLogs: [{
        id: Math.random().toString(36).substr(2, 9),
        date: new Date(),
        action: 'create',
        user: currentUser,
        details: `Ajuste de saldo de ${formatCurrency(currentBalance)} para ${formatCurrency(targetBalance)}`
      }]
    };

    setTransactions(prev => [...prev, adjustment]);

    // ✅ SALVANDO NO BANCO - COM CONVERSÃO DE DATAS
    try {
      // ✅ Converter Dates para strings
      const adjustmentToSave = {
        ...adjustment,
        dueDate: adjustment.dueDate instanceof Date 
          ? adjustment.dueDate.toISOString().split('T')[0] 
          : adjustment.dueDate,
        competenceDate: adjustment.competenceDate instanceof Date 
          ? adjustment.competenceDate.toISOString().split('T')[0] 
          : adjustment.competenceDate,
        entryDate: adjustment.entryDate instanceof Date 
          ? adjustment.entryDate.toISOString() 
          : adjustment.entryDate,
        auditLogs: (adjustment.auditLogs || []).map(log => ({
          ...log,
          date: log.date instanceof Date ? log.date.toISOString() : log.date
        }))
      };

      const response = await fetch('/financeiro/api/api.php?action=save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(adjustmentToSave)
      });

      if (!response.ok) {
        const error = await response.json();
        console.error('Erro ao salvar ajuste:', error);
      }
    } catch (error) {
      console.error('Erro ao salvar ajuste:', error);
    }
  };


  const addTransaction = (t: Omit<Transaction, 'id' | 'auditLogs' | 'entryDate'> & { entryDate?: Date }) => {
    // Auto-classify if missing
    let transactionData = { ...t };
    
    // Default account if missing
    if (!transactionData.account) {
      transactionData.account = 'c6';
    }

    if (!transactionData.masterGroup || !transactionData.costCenter) {
      const classification = classifyTransaction(transactionData.description, transactionData.amount);
      transactionData = {
        ...transactionData,
        masterGroup: transactionData.masterGroup || classification.group,
        category: transactionData.category || classification.category || 'Outros',
        costCenter: transactionData.costCenter || classification.costCenter || 'Administrativo',
        costType: transactionData.costType || classification.costType || 'variable',
        confidence: classification.confidence,
        autoClassified: true
      } as any;
    }

    const newTransactions: Transaction[] = [];
    const groupId = Math.random().toString(36).substr(2, 9);
    const auditEntry: AuditLog = {
      id: Math.random().toString(36).substr(2, 9),
      date: new Date(),
      action: 'create',
      user: currentUser,
      details: `Criação do lançamento: ${transactionData.description}`
    };

    if (transactionData.recurrence && transactionData.recurrence.occurrences && transactionData.recurrence.occurrences > 1) {
      // Handle Recurrence
      for (let i = 0; i < transactionData.recurrence.occurrences; i++) {
        let newDate = new Date(transactionData.dueDate);
        if (transactionData.recurrence.frequency === 'monthly') {
          newDate = addMonths(newDate, i);
        } else if (transactionData.recurrence.frequency === 'weekly') {
          newDate = addWeeks(newDate, i);
        } else if (transactionData.recurrence.frequency === 'yearly') {
          newDate = addYears(newDate, i);
        } else {
          newDate = addDays(newDate, i);
        }

        // For recurring, entryDate is 1st of month unless provided
        const entryDate = t.entryDate || startOfMonth(newDate);

        newTransactions.push({
          ...transactionData,
          id: Math.random().toString(36).substr(2, 9),
          dueDate: newDate,
          competenceDate: newDate,
          entryDate,
          description: i > 0 ? `${transactionData.description} (${i + 1}/${transactionData.recurrence.occurrences})` : transactionData.description,
          recurrence: { ...transactionData.recurrence, groupId },
          auditLogs: [auditEntry]
        } as Transaction);
      }
    } else {
      // Single Transaction
      newTransactions.push({
        ...transactionData,
        id: Math.random().toString(36).substr(2, 9),
        entryDate: t.entryDate || new Date(),
        auditLogs: [auditEntry]
      } as Transaction);
    }

    setTransactions(prev => {
      const updated = [...prev, ...newTransactions];
      return updated;
    });

    // ✅ SALVANDO NO BANCO - COM CONVERSÃO DE DATAS
    newTransactions.forEach(async (transaction) => {
      try {
        // ✅ Converter Dates para strings
        const transactionToSave = {
          ...transaction,
          dueDate: transaction.dueDate instanceof Date 
            ? transaction.dueDate.toISOString().split('T')[0] 
            : transaction.dueDate,
          competenceDate: transaction.competenceDate instanceof Date 
            ? transaction.competenceDate.toISOString().split('T')[0] 
            : transaction.competenceDate,
          paymentDate: transaction.paymentDate instanceof Date 
            ? transaction.paymentDate.toISOString().split('T')[0] 
            : transaction.paymentDate,
          entryDate: transaction.entryDate instanceof Date 
            ? transaction.entryDate.toISOString() 
            : transaction.entryDate,
          auditLogs: (transaction.auditLogs || []).map(log => ({
            ...log,
            date: log.date instanceof Date ? log.date.toISOString() : log.date
          }))
        };

        const response = await fetch('/financeiro/api/api.php?action=save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(transactionToSave)
        });

        if (!response.ok) {
          const error = await response.json();
          console.error('Erro ao salvar no banco:', error);
        }
      } catch (error) {
        console.error('Erro ao salvar no banco:', error);
      }
    });

    if (notificationSettings.enabled && notificationEmail && transactionData.type === 'expense') {
      const firstT = newTransactions[0];
      const today = new Date();
      const isSameDay = firstT.dueDate.getDate() === today.getDate() && 
                        firstT.dueDate.getMonth() === today.getMonth() && 
                        firstT.dueDate.getFullYear() === today.getFullYear();

      if (notificationSettings.notifyOnSameDay && isSameDay) {
        alert(`[SIMULAÇÃO DE EMAIL]

Para: ${notificationEmail}
Assunto: ALERTA DE VENCIMENTO HOJE

A conta "${firstT.description}" no valor de ${formatCurrency(firstT.amount)} vence HOJE!`);
      }
    }
  };

  const updateTransaction = (id: string, t: Partial<Transaction>) => {
    const auditEntry: AuditLog = {
      id: Math.random().toString(36).substr(2, 9),
      date: new Date(),
      action: 'update',
      user: currentUser,
      details: `Atualização: ${Object.keys(t).join(', ')}`
    };

    setTransactions(prev => {
      const updated = prev.map(item => {
        if (item.id === id) {
          return { 
            ...item, 
            ...t, 
            entryDate: new Date(), // Update entryDate on modification
            auditLogs: [...(item.auditLogs || []), auditEntry] 
          };
        }
        return item;
      });
      
      // Atualizar no Banco de Dados
      const updatedTransaction = updated.find(item => item.id === id);
      if (updatedTransaction) {
        fetch(`/financeiro/api/api.php?id=${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...updatedTransaction })
        }).catch(err => console.error('Erro ao atualizar no banco:', err));
      }

      return updated;
    });
  };

  const deleteTransaction = (id: string) => {
    // In a real audit system, we might soft-delete. Here we just remove but log to console.
    console.log(`[AUDIT] User ${currentUser} deleted transaction ${id}`);
    setTransactions(prev => {
      const updated = prev.filter(item => item.id !== id);
      
      // Excluir no Banco de Dados
      fetch(`/financeiro/api/api.php?id=${id}`, {
        method: 'DELETE'
      }).catch(err => console.error('Erro ao excluir no banco:', err));

      return updated;
    });
  };

  const importOFX = (fileContent: string) => {
    // Simple OFX Parser (Regex based for demo)
    const transactionsRegex = /<STMTTRN>[\s\S]*?<\/STMTTRN>/g;
    const amountRegex = /<TRNAMT>([-0-9.]+)/;
    const dateRegex = /<DTPOSTED>([0-9]+)/;
    const memoRegex = /<MEMO>(.*)/;

    const matches = fileContent.match(transactionsRegex);
    let imported = 0;
    let skipped = 0;

    if (matches) {
      const newTransactions: Transaction[] = [];
      matches.forEach(block => {
        const amountMatch = block.match(amountRegex);
        const dateMatch = block.match(dateRegex);
        const memoMatch = block.match(memoRegex);

        if (amountMatch && dateMatch && memoMatch) {
          const amount = parseFloat(amountMatch[1]);
          const dateStr = dateMatch[1].substring(0, 8); // YYYYMMDD
          const year = parseInt(dateStr.substring(0, 4));
          const month = parseInt(dateStr.substring(4, 6)) - 1;
          const day = parseInt(dateStr.substring(6, 8));
          const date = new Date(year, month, day);
          const description = memoMatch[1];

          // Check for duplicates (simple check by amount and date)
          const exists = transactions.some(t => 
            Math.abs(t.amount - Math.abs(amount)) < 0.01 && 
            isSameMonth(t.dueDate, date) && 
            t.dueDate.getDate() === date.getDate()
          );

          if (!exists) {
            const classification = classifyTransaction(description, Math.abs(amount));
            
            newTransactions.push({
              id: Math.random().toString(36).substr(2, 9),
              description: description,
              amount: Math.abs(amount),
              type: amount < 0 ? 'expense' : 'income',
              status: 'paid', // OFX usually means it hit the bank
              dueDate: date,
              competenceDate: date,
              paymentDate: date, // OFX is paid
              entryDate: new Date(),
              account: 'c6', // Default to C6 for OFX imports
              category: classification.category || 'Outros',
              masterGroup: (classification.masterGroup || 'Administrativo') as any,
              subCategory: classification.subCategory || 'Diversos',
              costCenter: classification.costCenter || 'Operacional',
              costType: classification.costType || 'variable',
              confidence: classification.confidence,
              autoClassified: true,
              reconciled: true,
              auditLogs: [{
                id: Math.random().toString(36).substr(2, 9),
                date: new Date(),
                action: 'reconcile',
                user: currentUser,
                details: 'Importado via OFX'
              }]
            });
            imported++;
          } else {
            skipped++;
          }
        }
      });
      setTransactions(prev => [...prev, ...newTransactions]);
      
      // Salvar no Banco de Dados
      newTransactions.forEach(async (transaction) => {
        try {
          await fetch('/financeiro/api/api.php?action=save', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(transaction)
          });
        } catch (error) {
          console.error('Erro ao salvar no banco:', error);
        }
      });
    }
    return { imported, skipped };
  };

  const renegotiateTransaction = (originalIds: string[], description: string, totalAmount: number, installments: number, firstDueDate: Date) => {
    // Mark originals as renegotiated
    const updatedTransactions = transactions.map(t => {
      if (originalIds.includes(t.id)) {
        return { ...t, status: 'renegotiated' as const };
      }
      return t;
    });

    // Find one of the originals to copy category/cost center (or use defaults)
    const firstOriginal = transactions.find(t => t.id === originalIds[0]);
    const baseCategory = firstOriginal?.category || 'Outros';
    const baseCostCenter = firstOriginal?.costCenter || 'Matriz';
    const baseSupplier = firstOriginal?.supplier || 'Acordo Comercial';

    // Create installments
    const installmentValue = totalAmount / installments;
    const newTransactions: Transaction[] = [];

    for (let i = 0; i < installments; i++) {
      const dueDate = new Date(firstDueDate);
      dueDate.setMonth(dueDate.getMonth() + i);
      
      const installment: Transaction = {
        id: Math.random().toString(36).substr(2, 9),
        description: `${description} (${i + 1}/${installments})`,
        amount: installmentValue,
        type: 'expense',
        status: 'pending',
        dueDate: dueDate,
        competenceDate: new Date(), // Agreement date
        entryDate: new Date(),
        account: firstOriginal?.account || 'c6',
        category: baseCategory,
        costCenter: baseCostCenter,
        costType: 'fixed', // Agreements usually become fixed obligations
        supplier: baseSupplier
      };
      
      newTransactions.push(installment);
    }

    const allTransactions = [...updatedTransactions, ...newTransactions];
    setTransactions(allTransactions);

    // Salvar no Banco de Dados - Originais (atualizar status)
    originalIds.forEach(async (id) => {
      const trans = updatedTransactions.find(t => t.id === id);
      if (trans) {
        try {
          await fetch(`/financeiro/api/api.php?id=${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'renegotiated' })
          });
        } catch (error) {
          console.error('Erro ao atualizar transação original:', error);
        }
      }
    });

    // Salvar no Banco de Dados - Novas Parcelas
    newTransactions.forEach(async (transaction) => {
      try {
        await fetch('/financeiro/api/api.php?action=save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(transaction)
        });
      } catch (error) {
        console.error('Erro ao salvar no banco:', error);
      }
    });
  };

  const clearTransactions = () => {
    if (window.confirm('Tem certeza que deseja limpar todas as transações? Esta ação não pode ser desfeita.')) {
      setTransactions([]);
      fetch('/financeiro/api/api.php?action=clear-transactions', {
        method: 'POST'
      });
    }
  };

  const exportTransactions = () => {
    const dataStr = JSON.stringify(transactions, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    const exportFileDefaultName = `abc_finance_backup_${new Date().toISOString()}.json`;
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
  };

  const toggleCeoMode = () => setIsCeoMode(prev => !prev);

  const getDashboardKPIs = (startDate?: Date, endDate?: Date) => {
    const today = new Date();
    const start = startDate || startOfMonth(today);
    const end = endDate || endOfMonth(today);

    const periodTransactions = transactions.filter(t => {
      // Use paymentDate if paid, otherwise dueDate
      const date = t.status === 'paid' ? (t.paymentDate || t.dueDate) : t.dueDate;
      
      // Ensure we only count transactions within the interval
      const inInterval = isWithinInterval(date, { start, end });
      
      // For expenses, we also want to avoid counting "renegotiated" ones as they are replaced by installments
      if (t.status === 'renegotiated') return false;
      
      return inInterval;
    });
    
    // 1. Faturamento Mês (Total Revenue)
    const totalRevenue = periodTransactions
      .filter(t => t.type === 'income')
      .reduce((acc, curr) => acc + curr.amount, 0);
      
    // 2. Margem Recebida (Franchise Margin)
    const franchiseMargin = periodTransactions
      .filter(t => t.type === 'income' && (t.category === 'Margem Franquia' || t.description.toLowerCase().includes('franquia')))
      .reduce((acc, curr) => acc + curr.amount, 0);

    // 3. Despesas Totais
    const totalExpense = periodTransactions
      .filter(t => t.type === 'expense')
      .reduce((acc, curr) => acc + curr.amount, 0);

    // 4. Lucro Líquido
    const netProfit = totalRevenue - totalExpense;

    // 5. Margem %
    const margin = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;

    // Insight: Lucro Real da Unidade (Franchise Margin - Store Expenses)
    // Assuming "Store Expenses" = All Expenses for now, or maybe exclude "Corporate Taxes"?
    // The prompt says: "Margem recebida da franquia - Despesas da loja = Lucro real da unidade"
    const realUnitProfit = franchiseMargin - totalExpense;

    // Other existing KPIs
    const pendingPayables = periodTransactions
      .filter(t => t.type === 'expense' && t.status === 'pending')
      .reduce((acc, curr) => acc + curr.amount, 0);

    const pendingReceivables = periodTransactions
      .filter(t => t.type === 'income' && t.status === 'pending')
      .reduce((acc, curr) => acc + curr.amount, 0);

    const cashBalance = transactions
      .filter(t => t.status === 'paid')
      .reduce((acc, curr) => curr.type === 'income' ? acc + curr.amount : acc - curr.amount, 0);

    const overduePayables = transactions
      .filter(t => t.type === 'expense' && (t.status === 'overdue' || (t.status === 'pending' && isBefore(t.dueDate, startOfMonth(today)))))
      .reduce((acc, curr) => acc + curr.amount, 0);

    const next30Days = transactions.filter(t => {
      const diffTime = t.dueDate.getTime() - today.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return diffDays >= 0 && diffDays <= 30;
    });

    const projectedBalance = cashBalance - overduePayables + next30Days.reduce((acc, curr) => {
      return curr.type === 'income' ? acc + curr.amount : acc - curr.amount;
    }, 0);

    // Dynamic Alerts Logic
    const alerts = [];

    if (overduePayables > 0) {
      alerts.push({
        type: 'danger',
        title: 'Contas em Atraso',
        message: `Você possui ${formatCurrency(overduePayables)} em contas vencidas.`
      });
    }

    if (realUnitProfit < 0) {
      alerts.push({
        type: 'danger',
        title: 'Prejuízo Operacional',
        message: `A operação da loja consumiu mais que a margem da franquia (${formatCurrency(realUnitProfit)}).`
      });
    } else if (margin < 10) {
      alerts.push({
        type: 'warning',
        title: 'Margem Baixa',
        message: `Margem líquida de ${margin.toFixed(1)}% está abaixo do ideal.`
      });
    } else {
      alerts.push({
        type: 'success',
        title: 'Operação Saudável',
        message: `Lucro real da unidade: ${formatCurrency(realUnitProfit)}`
      });
    }

    return {
      totalRevenue,
      franchiseMargin, // New
      totalExpense,
      netProfit,
      realUnitProfit, // New
      pendingPayables,
      pendingReceivables,
      cashBalance,
      projectedBalance,
      overduePayables,
      margin,
      alerts
    };
  };

  const getCashFlowData = (startDate?: Date, endDate?: Date) => {
    const today = new Date();
    // Default to: 15 days ago to 30 days future if no dates provided
    const start = startDate || subDays(today, 15);
    const end = endDate || addDays(today, 30);
    
    // Calculate Overdue Payables to impact "Today"
    const overduePayables = transactions
      .filter(t => t.type === 'expense' && (t.status === 'overdue' || (t.status === 'pending' && isBefore(t.dueDate, today))))
      .reduce((acc, curr) => acc + curr.amount, 0);

    const data = [];
    
    // We need a running balance. 
    // If we are looking at a custom range, the "initial balance" should be the balance at the start of that range.
    // Calculating historical balance is expensive (sum of all transactions before start date).
    // For simplicity, let's assume the current global balance is known, and we work backwards or forwards?
    // Or just calculate it from the beginning of time (mock data).
    
    // Let's calculate balance up to 'start'
    let runningBalance = transactions
      .filter(t => {
        const date = t.status === 'paid' ? (t.paymentDate || t.dueDate) : t.dueDate;
        return t.status === 'paid' && isBefore(date, start);
      })
      .reduce((acc, curr) => curr.type === 'income' ? acc + curr.amount : acc - curr.amount, 0);
      
    // Add initial simulated capital if it's mock data, but here we rely on transactions.
    // If runningBalance is too low/negative because we don't have the "Initial Capital" transaction, 
    // we might want to add a base. The previous code had `let runningBalance = 250000`.
    // Let's keep that base for the mock feel if it's the very beginning, or just use the calculated one.
    // To match previous behavior:
    if (transactions.length > 0 && isBefore(start, transactions[0].dueDate)) {
         runningBalance = 250000;
    } else {
         // If we have history, maybe add the base to it? 
         // Let's just use 250000 as a starting point for the *very first* transaction in the system if we were doing a full ledger.
         // But here, let's just stick to the previous logic: 
         // The previous logic was: `let runningBalance = 250000;` then loop from start to end.
         // It didn't actually calculate the balance *at* start date correctly based on history.
         // It just started at 250k.
         // Let's try to be a bit smarter: Start with 250k + (all income - all expense before start).
         runningBalance += 250000; 
    }

    for (let d = new Date(start); d <= end; d = addDays(d, 1)) {
      const isToday = d.getDate() === today.getDate() && d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear();
      
      const dayTransactions = transactions.filter(t => {
        const date = t.status === 'paid' ? (t.paymentDate || t.dueDate) : t.dueDate;
        return date.getDate() === d.getDate() && 
               date.getMonth() === d.getMonth() &&
               date.getFullYear() === d.getFullYear();
      });

      const dayIncome = dayTransactions
        .filter(t => t.type === 'income')
        .reduce((acc, t) => acc + t.amount, 0);
        
      let dayExpense = dayTransactions
        .filter(t => t.type === 'expense')
        .reduce((acc, t) => acc + t.amount, 0);

      // CRITICAL: If it's today, we assume we need to pay the overdue amount to clear the books
      if (isToday) {
        dayExpense += overduePayables;
      }

      const net = dayIncome - dayExpense;
      runningBalance += net;

      data.push({
        date: d.toISOString(),
        balance: runningBalance,
        income: dayIncome,
        expense: dayExpense,
        net: net,
        isToday: isToday,
        hasOverdueImpact: isToday && overduePayables > 0
      });
    }
    return data;
  };

  const getDREData = (startDate: Date, endDate: Date, costCenterFilter?: string) => {
    const periodTrans = transactions.filter(t => 
      !t.isTransfer && 
      isWithinInterval(t.competenceDate, { start: startDate, end: endDate }) &&
      (!costCenterFilter || t.costCenter === costCenterFilter)
    );
    
    // 1. Receita Operacional (Ingressos)
    const incomeTrans = periodTrans.filter(t => t.type === 'income');
    const totalRevenue = incomeTrans.reduce((acc, t) => acc + t.amount, 0);

    const dreRows: any[] = [
      { label: 'RECEITA OPERACIONAL BRUTA', value: totalRevenue, isHeader: true }
    ];

    // Detalhar receitas por categoria (3º nível)
    const incomeCategories = Array.from(new Set(incomeTrans.map(t => t.category || t.description)));
    incomeCategories.forEach(cat => {
      const val = incomeTrans.filter(t => (t.category || t.description) === cat).reduce((acc, t) => acc + t.amount, 0);
      if (val > 0) dreRows.push({ label: `(+) ${cat}`, value: val });
    });

    dreRows.push({ label: '(=) RECEITA LÍQUIDA', value: totalRevenue, isTotal: true });

    // 2. Despesas por Master Group
    const expenseTrans = periodTrans.filter(t => t.type === 'expense');
    const mastersGroup = ['Administrativo', 'Comercial', 'Financeiro', 'Outros'];

    let totalExpenses = 0;

    mastersGroup.forEach(master => {
      const masterTrans = expenseTrans.filter(t => t.masterGroup === master);
      const masterTotal = masterTrans.reduce((acc, t) => acc + t.amount, 0);
      
      if (masterTotal > 0) {
        dreRows.push({ label: `(-) ${master.toUpperCase()}`, value: -masterTotal, isHeader: true });
        
        // Agrupar por Sub-Categoria (2º nível)
        const subCategories = Array.from(new Set(masterTrans.map(t => t.subCategory || 'Diversos')));
        subCategories.forEach(sub => {
          const subTrans = masterTrans.filter(t => (t.subCategory || 'Diversos') === sub);
          const subTotal = subTrans.reduce((acc, t) => acc + t.amount, 0);
          
          if (subTotal > 0) {
            dreRows.push({ label: `  > ${sub}`, value: -subTotal, isTotal: true });
            
            // Itens detalhados (3º nível)
            const items = Array.from(new Set(subTrans.map(t => t.category || 'Geral')));
            items.forEach(item => {
              const itemVal = subTrans.filter(t => (t.category || 'Geral') === item).reduce((acc, t) => acc + t.amount, 0);
              dreRows.push({ label: `    • ${item}`, value: -itemVal });
            });
          }
        });
        
        totalExpenses += masterTotal;
      }
    });

    const netProfit = totalRevenue - totalExpenses;
    dreRows.push({ label: '(=) LUCRO / PREJUÍZO LÍQUIDO', value: netProfit, isBottomLine: true });

    return dreRows;
  };

  return (
    <FinanceContext.Provider value={{
      transactions,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      getDashboardKPIs,
      getCashFlowData,
      getDREData,
      isCeoMode,
      toggleCeoMode,
      clearTransactions,
      exportTransactions,
      notificationEmail,
      saveEmail,
      categories: expenseCategories,
      addCategory,
      removeCategory,
      updateCategory,
      costCenters,
      addCostCenter,
      removeCostCenter,
      updateCostCenter,
      getCategoryGroup,
      getCategoriesByCostCenter,
      getIncomeCategories,
      addRevenueCategory,
      removeRevenueCategory,
      updateRevenueCategory,
      updateCategoryMapping,
      renegotiateTransaction,
      notifications,
      markNotificationAsRead,
      markAllNotificationsAsRead,
      notificationSettings,
      updateNotificationSettings,
      deleteNotification,
      importOFX,
      currentUser,
      transferFunds,
      getAccountBalances,
      setAccountBalance,
      companyInfo,
      updateCompanyInfo,
      masters,
      getSubCategories,
      getDetailedItems
    }}>
      {children}
    </FinanceContext.Provider>
  );
};

export const useFinance = () => {
  const context = useContext(FinanceContext);
  if (context === undefined) {
    throw new Error('useFinance must be used within a FinanceProvider');
  }
  return context;
};
