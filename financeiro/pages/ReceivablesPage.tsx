import React, { useState } from 'react';
import { TransactionSummaryCards } from '../components/TransactionSummaryCards';
import { TransactionTable } from '../components/TransactionTable';
import { BalanceSummary } from '../components/BalanceSummary';
import { addMonths, subMonths, format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export const ReceivablesPage = () => {
  const [currentDate, setCurrentDate] = useState(new Date());

  const handlePrevMonth = () => setCurrentDate(prev => subMonths(prev, 1));
  const handleNextMonth = () => setCurrentDate(prev => addMonths(prev, 1));

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h2 className="text-2xl font-bold text-slate-800">Contas a Receber</h2>
        
        <div className="flex items-center bg-white border border-slate-200 rounded-lg p-1 shadow-sm">
          <button onClick={handlePrevMonth} className="p-1 hover:bg-slate-50 rounded-md transition-colors text-slate-600">
            <ChevronLeft size={20} />
          </button>
          <span className="px-4 text-sm font-medium text-slate-700 w-36 text-center capitalize">
            {format(currentDate, 'MMMM yyyy', { locale: ptBR })}
          </span>
          <button onClick={handleNextMonth} className="p-1 hover:bg-slate-50 rounded-md transition-colors text-slate-600">
            <ChevronRight size={20} />
          </button>
        </div>
      </div>
      
      <BalanceSummary />

      <TransactionSummaryCards type="income" month={currentDate} />
      
      <div className="space-y-8">
        <TransactionTable 
          type="income" 
          title="Recebimentos em Aberto" 
          filterMonth={currentDate}
          showFilters={true}
          allowedStatuses={['pending', 'overdue', 'renegotiated']}
          defaultSort={{ key: 'dueDate', direction: 'asc' }}
          hideMonthNavigation={true}
        />

        <TransactionTable 
          type="income" 
          title="Recebimentos Realizados" 
          filterMonth={currentDate}
          showFilters={false}
          allowedStatuses={['paid']}
          defaultSort={{ key: 'dueDate', direction: 'desc' }}
          hideMonthNavigation={true}
        />
      </div>
    </div>
  );
};
