import React from 'react';
import { useFinance } from '../context/FinanceContext';
import { formatCurrency } from '../lib/utils';
import { ArrowUpCircle, ArrowDownCircle, Wallet } from 'lucide-react';
import { startOfMonth, endOfMonth, isWithinInterval } from 'date-fns';

interface CashFlowSummaryProps {
  month?: Date;
}

export const CashFlowSummary = ({ month }: CashFlowSummaryProps) => {
  const { transactions } = useFinance();
  const targetDate = month || new Date();
  const start = startOfMonth(targetDate);
  const end = endOfMonth(targetDate);

  const currentMonthTransactions = transactions.filter(t => 
    isWithinInterval(t.dueDate, { start, end })
  );

  const income = currentMonthTransactions
    .filter(t => t.type === 'income' && t.status === 'paid')
    .reduce((acc, t) => acc + t.amount, 0);

  const expense = currentMonthTransactions
    .filter(t => t.type === 'expense' && t.status === 'paid')
    .reduce((acc, t) => acc + t.amount, 0);

  const balance = income - expense;

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
        <div className="p-3 bg-emerald-100 text-emerald-600 rounded-full">
          <ArrowUpCircle size={24} />
        </div>
        <div>
          <p className="text-sm text-slate-500 font-medium">Entradas (Realizado)</p>
          <h3 className="text-2xl font-bold text-slate-800">{formatCurrency(income)}</h3>
        </div>
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
        <div className="p-3 bg-red-100 text-red-600 rounded-full">
          <ArrowDownCircle size={24} />
        </div>
        <div>
          <p className="text-sm text-slate-500 font-medium">Saídas (Realizado)</p>
          <h3 className="text-2xl font-bold text-slate-800">{formatCurrency(expense)}</h3>
        </div>
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
        <div className={`p-3 rounded-full ${balance >= 0 ? 'bg-blue-100 text-blue-600' : 'bg-amber-100 text-amber-600'}`}>
          <Wallet size={24} />
        </div>
        <div>
          <p className="text-sm text-slate-500 font-medium">Saldo do Mês</p>
          <h3 className={`text-2xl font-bold ${balance >= 0 ? 'text-blue-600' : 'text-amber-600'}`}>
            {formatCurrency(balance)}
          </h3>
        </div>
      </div>
    </div>
  );
};
