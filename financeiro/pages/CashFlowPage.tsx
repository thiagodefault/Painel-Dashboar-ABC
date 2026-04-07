import React, { useState } from 'react';
import { CashFlowSummary } from '../components/CashFlowSummary';
import { CashFlowChart } from '../components/CashFlowChart';
import { TransactionTable } from '../components/TransactionTable';
import { AccountantReport } from '../components/AccountantReport';
import { format, addMonths, subMonths, startOfMonth, endOfMonth } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { ChevronLeft, ChevronRight, LayoutDashboard, FileText } from 'lucide-react';
import { cn } from '../lib/utils';

export const CashFlowPage = ({ config }: { config: any }) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [activeTab, setActiveTab] = useState<'dashboard' | 'accountant'>('dashboard');

  const handlePrevMonth = () => setCurrentDate(prev => subMonths(prev, 1));
  const handleNextMonth = () => setCurrentDate(prev => addMonths(prev, 1));

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-2xl font-bold text-slate-800">Fluxo de Caixa</h2>
          <div className="flex bg-slate-100 p-1 rounded-lg w-fit">
            <button 
              onClick={() => setActiveTab('dashboard')}
              className={cn(
                "flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md transition-all",
                activeTab === 'dashboard' ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
              )}
            >
              <LayoutDashboard size={14} /> Dashboard
            </button>
            <button 
              onClick={() => setActiveTab('accountant')}
              className={cn(
                "flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md transition-all",
                activeTab === 'accountant' ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
              )}
            >
              <FileText size={14} /> Relatório Contador
            </button>
          </div>
        </div>
        
        <div className="flex items-center bg-white border border-slate-200 rounded-lg p-1 shadow-sm">
          <button onClick={handlePrevMonth} className="p-1 hover:bg-slate-50 rounded-md transition-colors text-slate-600">
            <ChevronLeft size={20} />
          </button>
          <span className="px-4 text-sm font-medium text-slate-700 min-w-[140px] text-center capitalize">
            {format(currentDate, 'MMMM yyyy', { locale: ptBR })}
          </span>
          <button onClick={handleNextMonth} className="p-1 hover:bg-slate-50 rounded-md transition-colors text-slate-600">
            <ChevronRight size={20} />
          </button>
        </div>
      </div>

      {activeTab === 'dashboard' ? (
        <>
          <CashFlowSummary month={currentDate} />
          <CashFlowChart startDate={startOfMonth(currentDate)} endDate={endOfMonth(currentDate)} />
          <div className="grid grid-cols-1 gap-6">
            <TransactionTable 
              type="all" 
              title="Detalhamento de Movimentações" 
              filterMonth={currentDate}
              showFilters={true}
            />
          </div>
        </>
      ) : (
        <AccountantReport month={currentDate} config={config} />
      )}
    </div>
  );
};
