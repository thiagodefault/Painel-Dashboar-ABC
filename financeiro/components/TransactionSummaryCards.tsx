import React from 'react';
import { useFinance } from '../context/FinanceContext';
import { formatCurrency } from '../lib/utils';
import { CheckCircle, Clock, AlertCircle, DollarSign } from 'lucide-react';
import { startOfMonth, endOfMonth, isWithinInterval, isBefore, startOfToday, isSameMonth } from 'date-fns';

interface TransactionSummaryCardsProps {
  type: 'income' | 'expense';
  month?: Date;
}

export const TransactionSummaryCards = ({ type, month }: TransactionSummaryCardsProps) => {
  const { transactions } = useFinance();
  const today = startOfToday();
  const targetDate = month || today;
  const start = startOfMonth(targetDate);
  const end = endOfMonth(targetDate);
  const isCurrentMonthView = isSameMonth(targetDate, today);

  // Filter for selected month view
  // If it's the current real month, we also include past overdue/pending items (carry-over)
  // If it's a different month (past or future), we strictly show that month's data
  const relevantTransactions = transactions.filter(t => {
    if (t.type !== type) return false;
    
    const isTargetMonth = isWithinInterval(t.dueDate, { start, end });
    
    if (isCurrentMonthView) {
      const isPastUnpaid = (t.status === 'pending' || t.status === 'overdue') && isBefore(t.dueDate, start);
      return isTargetMonth || isPastUnpaid;
    }
    
    return isTargetMonth;
  });

  const total = relevantTransactions.reduce((acc, t) => acc + t.amount, 0);
  
  const paid = relevantTransactions
    .filter(t => t.status === 'paid')
    .reduce((acc, t) => acc + t.amount, 0);
    
  const pending = relevantTransactions
    .filter(t => t.status === 'pending' || t.status === 'overdue')
    .reduce((acc, t) => acc + t.amount, 0);

  // Overdue calculation:
  // If current month view: items that are overdue OR pending before today
  // If past/future month view: items in that month that are overdue or pending (conceptually "overdue" if the month is past)
  // But strictly speaking, "Em Atraso" usually implies relative to TODAY.
  // If I look at next month, nothing is "overdue" yet.
  // If I look at last month, everything pending is "overdue".
  
  const overdue = relevantTransactions
    .filter(t => {
      if (t.status === 'overdue') return true;
      if (t.status === 'pending' && isBefore(t.dueDate, today)) return true;
      return false;
    })
    .reduce((acc, t) => acc + t.amount, 0);

  const isExpense = type === 'expense';

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-2 mb-2">
          <DollarSign className="text-slate-400" size={18} />
          <span className="text-sm font-medium text-slate-500">
            Total a {isExpense ? 'Pagar' : 'Receber'}
          </span>
        </div>
        <p className="text-2xl font-bold text-slate-800">{formatCurrency(total)}</p>
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-2 mb-2">
          <CheckCircle className="text-emerald-500" size={18} />
          <span className="text-sm font-medium text-slate-500">
            {isExpense ? 'Pago' : 'Recebido'}
          </span>
        </div>
        <p className="text-2xl font-bold text-emerald-600">{formatCurrency(paid)}</p>
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-2 mb-2">
          <Clock className="text-blue-500" size={18} />
          <span className="text-sm font-medium text-slate-500">
            Falta {isExpense ? 'Pagar' : 'Receber'}
          </span>
        </div>
        <p className="text-2xl font-bold text-blue-600">{formatCurrency(pending)}</p>
      </div>

      {overdue > 0 && (
        <div className="bg-red-50 p-4 rounded-xl border border-red-100 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <AlertCircle className="text-red-500" size={18} />
            <span className="text-sm font-medium text-red-600">
              Em Atraso
            </span>
          </div>
          <p className="text-2xl font-bold text-red-600">{formatCurrency(overdue)}</p>
        </div>
      )}
    </div>
  );
};
