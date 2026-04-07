import React, { useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import { AccountType } from '../types';
import { X, ArrowRightLeft } from 'lucide-react';
import { formatCurrency } from '../lib/utils';

interface TransferModalProps {
  onClose: () => void;
}

export const TransferModal = ({ onClose }: TransferModalProps) => {
  const { transferFunds, getAccountBalances } = useFinance();
  const balances = getAccountBalances();
  
  const [fromAccount, setFromAccount] = useState<AccountType>('physical');
  const [toAccount, setToAccount] = useState<AccountType>('c6');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || Number(amount) <= 0) return;
    
    // Create date at noon
    const [year, month, day] = date.split('-').map(Number);
    const fixedDate = new Date(year, month - 1, day, 12, 0, 0);

    transferFunds(fromAccount, toAccount, Number(amount), fixedDate);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
        <div className="flex justify-between items-center p-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-800 flex items-center gap-2">
            <ArrowRightLeft size={20} /> Transferência entre Contas
          </h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X size={20} />
          </button>
        </div>
        
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4 items-center">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-500">De (Origem)</label>
              <select 
                className="w-full p-2 border border-slate-200 rounded-lg text-sm bg-slate-50"
                value={fromAccount}
                onChange={e => {
                  setFromAccount(e.target.value as AccountType);
                  if (e.target.value === toAccount) {
                    setToAccount(e.target.value === 'c6' ? 'physical' : 'c6');
                  }
                }}
              >
                <option value="physical">Caixa Loja</option>
                <option value="c6">Banco C6</option>
                <option value="itau">Banco Itaú</option>
              </select>
              <p className="text-xs text-slate-400">
                Saldo: {formatCurrency(fromAccount === 'physical' ? balances.physical : fromAccount === 'c6' ? balances.c6 : balances.itau)}
              </p>
            </div>

            <div className="flex justify-center pt-4">
              <ArrowRightLeft size={24} className="text-slate-300" />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-500">Para (Destino)</label>
              <select 
                className="w-full p-2 border border-slate-200 rounded-lg text-sm bg-emerald-50 border-emerald-100"
                value={toAccount}
                onChange={e => {
                  setToAccount(e.target.value as AccountType);
                  if (e.target.value === fromAccount) {
                    setFromAccount(e.target.value === 'c6' ? 'physical' : 'c6');
                  }
                }}
              >
                <option value="physical">Caixa Loja</option>
                <option value="c6">Banco C6</option>
                <option value="itau">Banco Itaú</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Valor</label>
            <input
              required
              type="number"
              step="0.01"
              className="w-full p-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-500 outline-none text-lg font-medium"
              value={amount}
              onChange={e => setAmount(e.target.value)}
              placeholder="0,00"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Data</label>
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
            Confirmar Transferência
          </button>
        </form>
      </div>
    </div>
  );
};
