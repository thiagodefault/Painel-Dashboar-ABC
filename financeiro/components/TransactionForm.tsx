import React, { useState, useEffect } from 'react';
import { useFinance } from '../context/FinanceContext';
import { TransactionType, CostType, RecurrenceFrequency, Transaction, AccountType } from '../types';
import { X, Repeat, CalendarClock } from 'lucide-react';
import { calculateFranchiseDueDate } from '../lib/utils';

interface TransactionFormProps {
  onClose: () => void;
  initialType?: TransactionType;
  transaction?: Transaction | null;
}

export const TransactionForm = ({ onClose, initialType = 'expense', transaction }: TransactionFormProps) => {
  const { 
    addTransaction, 
    updateTransaction, 
    getCategoryGroup, 
    getIncomeCategories,
    masters,
    getSubCategories,
    getDetailedItems
  } = useFinance();
  
  // Initialize state based on transaction prop or defaults
  const [type, setType] = useState<TransactionType>(transaction?.type || initialType);
  const [description, setDescription] = useState(transaction?.description || '');
  const [account, setAccount] = useState<AccountType>(transaction?.account || 'c6');
  
  // Amount handling with raw value for currency masking
  const [rawValue, setRawValue] = useState(
    transaction?.amount 
      ? Math.round(transaction.amount * 100).toString() 
      : ''
  );

  const [date, setDate] = useState(
    transaction?.dueDate 
      ? new Date(transaction.dueDate).toISOString().split('T')[0] 
      : new Date().toISOString().split('T')[0]
  );
  const [competenceDate, setCompetenceDate] = useState(
    transaction?.competenceDate
      ? new Date(transaction.competenceDate).toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0]
  );
  const [paymentDate, setPaymentDate] = useState(
    transaction?.paymentDate
      ? new Date(transaction.paymentDate).toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0]
  );
  
  // Status handling
  const [status, setStatus] = useState<string>(transaction?.status || 'pending');

  // Hierarchy States
  const [masterGroup, setMasterGroup] = useState<'Administrativo' | 'Comercial' | 'Financeiro' | 'Outros' | undefined>(transaction?.masterGroup);
  const [subCategory, setSubCategory] = useState(transaction?.subCategory || '');
  const [category, setCategory] = useState(transaction?.category || '');
  
  const [costCenter, setCostCenter] = useState(transaction?.costCenter || 'Loja Itu');
  const [costType, setCostType] = useState<CostType>(transaction?.costType || 'variable');
  
  // Recurrence State (Simplified)
  const [isRecurrent, setIsRecurrent] = useState(!!transaction?.recurrence);
  // Default to monthly if recurrent, as requested
  const frequency: RecurrenceFrequency = 'monthly';
  const occurrences = 12;

  // Franchise Rule Logic
  const [applyFranchiseRule, setApplyFranchiseRule] = useState(false);

  // Helper to format currency for display
  const formatCurrencyInput = (value: string) => {
    if (!value) return '';
    const numberValue = Number(value) / 100;
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    }).format(numberValue);
  };

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value.replace(/\D/g, '');
    setRawValue(value);
  };

  // Effect to auto-apply rule if category suggests it
  useEffect(() => {
    if (type === 'income' && category.toLowerCase().includes('franquia')) {
      setApplyFranchiseRule(true);
    }
  }, [category, type]);

  // Effect to calculate due date based on competence date if rule is active
  useEffect(() => {
    if (applyFranchiseRule && type === 'income') {
      const compDate = new Date(competenceDate);
      const userTimezoneOffset = compDate.getTimezoneOffset() * 60000;
      const adjustedDate = new Date(compDate.getTime() + userTimezoneOffset);
      
      const newDueDate = calculateFranchiseDueDate(adjustedDate);
      setDate(newDueDate.toISOString().split('T')[0]);
    }
  }, [competenceDate, applyFranchiseRule, type]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Create date at noon to avoid timezone shifts
    const [year, month, day] = date.split('-').map(Number);
    const fixedDueDate = new Date(year, month - 1, day, 12, 0, 0);

    const [compYear, compMonth, compDay] = competenceDate.split('-').map(Number);
    const fixedCompetenceDate = new Date(compYear, compMonth - 1, compDay, 12, 0, 0);

    let fixedPaymentDate: Date | undefined = undefined;
    if (status === 'paid') {
      const [payYear, payMonth, payDay] = paymentDate.split('-').map(Number);
      fixedPaymentDate = new Date(payYear, payMonth - 1, payDay, 12, 0, 0);
    }

    const transactionData: any = {
      description,
      amount: Number(rawValue) / 100,
      type,
      status: status,
      dueDate: fixedDueDate,
      competenceDate: fixedCompetenceDate,
      paymentDate: fixedPaymentDate,
      category,
      masterGroup,
      subCategory,
      costCenter,
      costType,
      account
    };

    if (type === 'expense' && isRecurrent) {
      transactionData.recurrence = {
        frequency,
        interval: 1,
        occurrences
      };
    }

    if (transaction) {
      updateTransaction(transaction.id, transactionData);
    } else {
      addTransaction(transactionData);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200 flex flex-col max-h-[90vh]">
        <div className="flex justify-between items-center p-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-800">
            {transaction ? 'Editar Lançamento' : 'Novo Lançamento'}
          </h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X size={20} />
          </button>
        </div>
        
        <form onSubmit={handleSubmit} className="p-4 space-y-4 overflow-y-auto">
          <div className="flex gap-2 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setType('income')}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${type === 'income' ? 'bg-white shadow text-emerald-600' : 'text-slate-500'}`}
            >
              Receita
            </button>
            <button
              type="button"
              onClick={() => setType('expense')}
              className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${type === 'expense' ? 'bg-white shadow text-red-600' : 'text-slate-500'}`}
            >
              Despesa
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Descrição</label>
            <input
              required
              type="text"
              className="w-full p-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-500 outline-none"
              value={description}
              onChange={e => setDescription(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Valor</label>
              <input
                required
                type="text"
                placeholder="R$ 0,00"
                className="w-full p-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-500 outline-none"
                value={formatCurrencyInput(rawValue)}
                onChange={handleAmountChange}
              />
            </div>
            
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Status</label>
              <select
                className="w-full p-2 border border-slate-200 rounded-lg outline-none bg-white text-sm"
                value={status}
                onChange={e => setStatus(e.target.value)}
              >
                <option value="pending">Pendente</option>
                <option value="paid">{type === 'income' ? 'Recebido' : 'Pago'}</option>
                <option value="overdue">Atrasado</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                {type === 'income' ? 'Data da Venda (Competência)' : 'Data da Compra (Competência)'}
              </label>
              <input
                required
                type="date"
                className="w-full p-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-500 outline-none"
                value={competenceDate}
                onChange={e => setCompetenceDate(e.target.value)}
              />
            </div>
            
            {status === 'paid' ? (
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  {type === 'income' ? 'Data do Recebimento' : 'Data do Pagamento'}
                </label>
                <input
                  required
                  type="date"
                  className="w-full p-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-500 outline-none bg-emerald-50 border-emerald-200"
                  value={paymentDate}
                  onChange={e => setPaymentDate(e.target.value)}
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  {type === 'income' ? 'Previsão de Recebimento' : 'Data de Vencimento'}
                </label>
                <input
                  required
                  type="date"
                  className={`w-full p-2 border rounded-lg outline-none ${applyFranchiseRule ? 'bg-slate-50 text-slate-500 border-slate-200' : 'border-slate-200 focus:ring-2 focus:ring-slate-500'}`}
                  value={date}
                  onChange={e => setDate(e.target.value)}
                  readOnly={applyFranchiseRule}
                />
              </div>
            )}
          </div>

          {type === 'income' && (
            <div className="bg-blue-50 p-3 rounded-lg border border-blue-100">
              <div className="flex items-center gap-2 mb-2">
                <input 
                  type="checkbox" 
                  id="franchiseRule" 
                  checked={applyFranchiseRule}
                  onChange={(e) => setApplyFranchiseRule(e.target.checked)}
                  className="w-4 h-4 text-blue-600 rounded border-blue-300 focus:ring-blue-500"
                />
                <label htmlFor="franchiseRule" className="text-xs font-medium text-blue-800 flex items-center gap-1">
                  <CalendarClock size={12} /> Aplicar Regra de Recebimento Franquia
                </label>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Conta</label>
              <select
                className="w-full p-2 border border-slate-200 rounded-lg outline-none bg-white text-sm"
                value={account}
                onChange={e => setAccount(e.target.value as AccountType)}
                required
              >
                <option value="c6">Banco C6</option>
                <option value="itau">Banco Itaú</option>
                <option value="physical">Caixa Loja</option>
              </select>
            </div>
            
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Unidade / Responsável</label>
              <select
                className="w-full p-2 border border-slate-200 rounded-lg outline-none bg-white text-sm"
                value={costCenter}
                onChange={e => setCostCenter(e.target.value)}
                required
              >
                <option value="Loja Itu">Loja Itu</option>
                <option value="Escritório">Escritório Central</option>
                <option value="Showroom">Showroom</option>
              </select>
            </div>

            {type === 'expense' ? (
              <div className="col-span-2 space-y-4 pt-2 border-t border-slate-100">
                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">1. Grupo Master</label>
                    <select 
                      className="w-full p-2 border border-slate-200 rounded-lg outline-none bg-slate-50 text-sm font-bold"
                      value={masterGroup}
                      onChange={e => {
                        setMasterGroup(e.target.value as any);
                        setSubCategory('');
                        setCategory('');
                      }}
                      required
                    >
                      <option value="">Selecione...</option>
                      {masters.map(m => <option key={m} value={m}>{m}</option>)}
                    </select>
                  </div>

                  {masterGroup && (
                    <div className="animate-in fade-in slide-in-from-top-1">
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">2. Sub-Grupo / Categoria</label>
                      <select 
                        className="w-full p-2 border border-slate-200 rounded-lg outline-none bg-slate-50 text-sm font-bold"
                        value={subCategory}
                        onChange={e => {
                          setSubCategory(e.target.value);
                          setCategory('');
                        }}
                        required
                      >
                        <option value="">Selecione...</option>
                        {getSubCategories(masterGroup).map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                  )}

                  {subCategory && (
                    <div className="animate-in fade-in slide-in-from-top-1">
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">3. Item Detalhado</label>
                      <select 
                        className="w-full p-2 border border-slate-200 rounded-lg outline-none bg-slate-50 text-sm font-bold border-red-100"
                        value={category}
                        onChange={e => setCategory(e.target.value)}
                        required
                      >
                        <option value="">Selecione...</option>
                        {getDetailedItems(masterGroup!, subCategory).map(i => <option key={i} value={i}>{i}</option>)}
                      </select>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="col-span-2">
                <label className="block text-xs font-medium text-slate-500 mb-1">Categoria de Receita</label>
                <select 
                  className="w-full p-2 border border-slate-200 rounded-lg outline-none bg-white text-sm"
                  value={category}
                  onChange={e => setCategory(e.target.value)}
                  required
                >
                  <option value="">Selecione...</option>
                  {getIncomeCategories().map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {type === 'expense' && (
            <div className="flex justify-between items-center bg-slate-50 p-3 rounded-lg border border-slate-100">
               <div>
                  <label className="block text-xs font-medium text-slate-500">Tipo de Custo</label>
                  <div className="flex gap-4 mt-1">
                    <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input type="radio" checked={costType === 'fixed'} onChange={() => setCostType('fixed')} /> Fixo
                    </label>
                    <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input type="radio" checked={costType === 'variable'} onChange={() => setCostType('variable')} /> Variável
                    </label>
                  </div>
               </div>
               
               <div className="flex items-center gap-2">
                  <input 
                    type="checkbox" 
                    id="recurrence" 
                    checked={isRecurrent}
                    onChange={(e) => setIsRecurrent(e.target.checked)}
                    className="w-4 h-4 text-slate-900 rounded border-slate-300 focus:ring-slate-500"
                  />
                  <label htmlFor="recurrence" className="text-xs font-bold text-slate-700 flex items-center gap-2">
                    <Repeat size={14} className="text-slate-500" /> Repetir Mensalmente
                  </label>
               </div>
            </div>
          )}

          <div className="pt-2">
            <button 
              type="submit"
              className="w-full bg-slate-900 text-white py-3 rounded-xl font-black uppercase text-xs tracking-widest hover:bg-slate-800 transition-all shadow-lg active:scale-95"
            >
              {transaction ? 'Salvar Alterações' : 'Salvar Lançamento'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
