import React, { useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import { AccountType } from '../types';
import { X, Settings } from 'lucide-react';
import { formatCurrency } from '../lib/utils';

interface AdjustBalanceModalProps {
  onClose: () => void;
  initialAccount?: AccountType;
}

export const AdjustBalanceModal = ({ onClose, initialAccount = 'physical' }: AdjustBalanceModalProps) => {
  const { setAccountBalance, getAccountBalances } = useFinance();
  const balances = getAccountBalances();
  
  const [account, setAccount] = useState<AccountType>(initialAccount);
  const [targetBalance, setTargetBalance] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);

  const currentBalance = account === 'physical' ? balances.physical : account === 'c6' ? balances.c6 : balances.itau;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (targetBalance === '') return;
    
    // Create date at noon
    const [year, month, day] = date.split('-').map(Number);
    const fixedDate = new Date(year, month - 1, day, 12, 0, 0);

    setAccountBalance(account, Number(targetBalance), fixedDate);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
        <div className="flex justify-between items-center p-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-800 flex items-center gap-2">
            <Settings size={20} /> Ajuste de Saldo
          </h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X size={20} />
          </button>
        </div>
        
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-800 mb-4">
            Atenção: Esta ação criará um lançamento de ajuste (receita ou despesa) para que o saldo final da conta seja igual ao valor informado.
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Conta</label>
            <select 
              className="w-full p-2 border border-slate-200 rounded-lg text-sm bg-white"
              value={account}
              onChange={e => setAccount(e.target.value as AccountType)}
            >
              <option value="physical">Caixa Loja</option>
              <option value="c6">Banco C6</option>
              <option value="itau">Banco Itaú</option>
            </select>
            <p className="text-xs text-slate-400 mt-1">
              Saldo Atual: {formatCurrency(currentBalance)}
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Novo Saldo (Real)</label>
            <input
              required
              type="number"
              step="0.01"
              className="w-full p-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-500 outline-none text-lg font-medium"
              value={targetBalance}
              onChange={e => setTargetBalance(e.target.value)}
              placeholder="0,00"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Data do Ajuste</label>
            <input
              required
              type="date"
              className="w-full p-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-500 outline-none"
              value={date}
              onChange={e => setDate(e.target.value)}
            />
          </div>

          <button 
            type="submit"
            className="w-full bg-slate-900 text-white py-3 rounded-lg font-medium hover:bg-slate-800 transition-colors mt-4"
          >
            Confirmar Ajuste
          </button>
        </form>
      </div>
    </div>
  );
};
