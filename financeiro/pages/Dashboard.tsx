import React, { useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import { KPICard } from '../components/KPICard';
import { TransactionTable } from '../components/TransactionTable';
import { CashFlowChart } from '../components/CashFlowChart';
import { DREView } from '../components/DREView';
import { CategoryPieChart } from '../components/CategoryPieChart';
import { BalanceSummary } from '../components/BalanceSummary';
import { AlertTriangle, TrendingUp, Wallet, DollarSign, Activity, Calendar, ChevronLeft, ChevronRight, Minus, Equal, Building2, ArrowDownRight } from 'lucide-react';
import { formatCurrency, cn } from '../lib/utils';
import { startOfMonth, endOfMonth, subMonths, addMonths, format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export const Dashboard = () => {
  const { getDashboardKPIs, isCeoMode } = useFinance();
  
  const [currentDate, setCurrentDate] = useState(new Date());
  
  const startDate = startOfMonth(currentDate);
  const endDate = endOfMonth(currentDate);
  
  const kpis = getDashboardKPIs(startDate, endDate);

  const handlePrevMonth = () => setCurrentDate(prev => subMonths(prev, 1));
  const handleNextMonth = () => setCurrentDate(prev => addMonths(prev, 1));
  const handleCurrentMonth = () => setCurrentDate(new Date());

  const periodLabel = format(currentDate, 'MMMM yyyy', { locale: ptBR });
  const capitalizedPeriodLabel = periodLabel.charAt(0).toUpperCase() + periodLabel.slice(1);

  if (isCeoMode) {
    return (
      <div className="space-y-6 animate-in fade-in duration-500">
        
        {/* Date Filter Header (Shared) */}
        <div className="flex flex-col sm:flex-row justify-between items-center bg-white p-4 rounded-xl border border-slate-200 shadow-sm gap-4">
          <div className="flex items-center gap-2">
            <Calendar className="text-slate-500" size={20} />
            <h2 className="text-lg font-semibold text-slate-800">Visão Geral (CEO)</h2>
          </div>
          
          <div className="flex items-center bg-slate-100 rounded-lg p-1">
            <button 
              onClick={handlePrevMonth}
              className="p-2 hover:bg-white hover:shadow-sm rounded-md transition-all text-slate-600"
            >
              <ChevronLeft size={16} />
            </button>
            <div className="px-4 font-medium text-slate-700 min-w-[140px] text-center">
              {capitalizedPeriodLabel}
            </div>
            <button 
              onClick={handleNextMonth}
              className="p-2 hover:bg-white hover:shadow-sm rounded-md transition-all text-slate-600"
            >
              <ChevronRight size={16} />
            </button>
            <div className="w-px h-6 bg-slate-300 mx-2"></div>
            <button 
              onClick={handleCurrentMonth}
              className="px-3 py-1 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Hoje
            </button>
          </div>
        </div>

        {/* Balance Summary Section */}
        <BalanceSummary />

        {/* CEO Header Alerts */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {kpis.alerts.map((alert: any, index: number) => (
            <div key={index} className={cn(
              "border rounded-xl p-4 flex items-start gap-3",
              alert.type === 'danger' ? "bg-red-50 border-red-200" :
              alert.type === 'warning' ? "bg-amber-50 border-amber-200" :
              "bg-emerald-50 border-emerald-200"
            )}>
              {alert.type === 'danger' ? <AlertTriangle className="text-red-600 shrink-0" /> :
               alert.type === 'warning' ? <AlertTriangle className="text-amber-600 shrink-0" /> :
               <TrendingUp className="text-emerald-600 shrink-0" />}
              <div>
                <h4 className={cn(
                  "font-bold text-sm",
                  alert.type === 'danger' ? "text-red-900" :
                  alert.type === 'warning' ? "text-amber-900" :
                  "text-emerald-900"
                )}>{alert.title}</h4>
                <p className={cn(
                  "text-xs mt-1",
                  alert.type === 'danger' ? "text-red-800" :
                  alert.type === 'warning' ? "text-amber-800" :
                  "text-emerald-800"
                )}>{alert.message}</p>
              </div>
            </div>
          ))}
        </div>

        {/* CEO Big Numbers - Strategic Franchise View */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <KPICard 
            title="Faturamento Mês" 
            value={kpis.totalRevenue} 
            type="neutral"
            icon={DollarSign}
          />
          <KPICard 
            title="Margem Recebida" 
            value={kpis.franchiseMargin} 
            type="success"
            icon={Wallet}
            className="bg-emerald-50 border-emerald-200"
          />
          <KPICard 
            title="Despesas Totais" 
            value={kpis.totalExpense} 
            type="warning"
            icon={ArrowDownRight}
          />
          <KPICard 
            title="Lucro Líquido" 
            value={kpis.netProfit} 
            type={kpis.netProfit >= 0 ? "success" : "danger"}
            icon={TrendingUp}
          />
          <KPICard 
            title="Margem %" 
            value={`${kpis.margin.toFixed(1)}%`}
            isCurrency={false}
            type={kpis.margin >= 10 ? "success" : "danger"}
            icon={Activity}
          />
        </div>

        {/* Strategic Insight */}
        <div className="bg-slate-900 text-white rounded-xl p-6 shadow-lg border border-slate-800 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-4 opacity-10">
            <Building2 size={120} />
          </div>
          
          <div className="relative z-10">
            <h3 className="text-slate-400 text-sm font-semibold uppercase tracking-wider mb-2">Insight Estratégico da Unidade</h3>
            
            <div className="flex flex-col md:flex-row items-center gap-6 md:gap-12 mt-4">
              <div className="text-center md:text-left">
                <p className="text-sm text-slate-400 mb-1">Margem Recebida da Franquia</p>
                <p className="text-2xl font-bold text-emerald-400">{formatCurrency(kpis.franchiseMargin)}</p>
              </div>
              
              <div className="hidden md:block text-slate-600">
                <Minus size={24} />
              </div>
              
              <div className="text-center md:text-left">
                <p className="text-sm text-slate-400 mb-1">Despesas da Loja</p>
                <p className="text-2xl font-bold text-red-400">{formatCurrency(kpis.totalExpense)}</p>
              </div>
              
              <div className="hidden md:block text-slate-600">
                <Equal size={24} />
              </div>
              
              <div className="bg-white/10 p-4 rounded-lg border border-white/10 backdrop-blur-sm">
                <p className="text-sm text-slate-300 mb-1 font-medium">Lucro Real da Unidade</p>
                <p className={cn(
                  "text-3xl font-bold",
                  kpis.realUnitProfit >= 0 ? "text-emerald-400" : "text-red-400"
                )}>
                  {formatCurrency(kpis.realUnitProfit)}
                </p>
              </div>
            </div>
            
            <p className="mt-6 text-sm text-slate-400 max-w-2xl">
              <span className="text-yellow-400 font-bold">Nota:</span> Como franquia, seu indicador principal de sucesso não é o faturamento bruto, mas sim o quanto sobra da margem recebida após pagar a operação da loja.
            </p>
          </div>
        </div>

        {/* Strategic Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <CashFlowChart startDate={startDate} endDate={endDate} />
          <DREView month={currentDate} />
        </div>
      </div>
    );
  }

  // Operational Mode
  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      
      {/* Date Filter Header */}
      <div className="flex flex-col sm:flex-row justify-between items-center bg-white p-4 rounded-xl border border-slate-200 shadow-sm gap-4">
        <div className="flex items-center gap-2">
          <Calendar className="text-slate-500" size={20} />
          <h2 className="text-lg font-semibold text-slate-800">Visão Geral</h2>
        </div>
        
        <div className="flex items-center bg-slate-100 rounded-lg p-1">
          <button 
            onClick={handlePrevMonth}
            className="p-2 hover:bg-white hover:shadow-sm rounded-md transition-all text-slate-600"
          >
            <ChevronLeft size={16} />
          </button>
          <div className="px-4 font-medium text-slate-700 min-w-[140px] text-center">
            {capitalizedPeriodLabel}
          </div>
          <button 
            onClick={handleNextMonth}
            className="p-2 hover:bg-white hover:shadow-sm rounded-md transition-all text-slate-600"
          >
            <ChevronRight size={16} />
          </button>
          <div className="w-px h-6 bg-slate-300 mx-2"></div>
          <button 
            onClick={handleCurrentMonth}
            className="px-3 py-1 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            Hoje
          </button>
        </div>
      </div>

      {/* Balance Summary Section */}
      <BalanceSummary />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <KPICard 
          title="Receitas (Período)" 
          value={kpis.totalRevenue} 
          trend={8}
          type="success"
        />
        <KPICard 
          title="Despesas (Período)" 
          value={kpis.totalExpense} 
          trend={12}
          type="warning"
        />
        <KPICard 
          title="A Pagar (Aberto)" 
          value={kpis.pendingPayables} 
          type="neutral"
        />
        <KPICard 
          title="A Receber (Aberto)" 
          value={kpis.pendingReceivables} 
          type="neutral"
        />
      </div>

      {kpis.overduePayables > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between animate-pulse">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-red-100 rounded-full text-red-600">
              <AlertTriangle size={20} />
            </div>
            <div>
              <h4 className="font-bold text-red-900">Contas em Atraso Detectadas</h4>
              <p className="text-sm text-red-800">
                Você possui <span className="font-bold">{formatCurrency(kpis.overduePayables)}</span> em contas vencidas de meses anteriores.
                Isso está pressionando seu fluxo de caixa imediato.
              </p>
            </div>
          </div>
          <button className="px-4 py-2 bg-red-600 text-white text-sm font-medium rounded-lg hover:bg-red-700 transition-colors">
            Resolver Agora
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <CashFlowChart startDate={startDate} endDate={endDate} />
        </div>
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <h3 className="font-semibold text-slate-800 mb-4">Despesas por Categoria</h3>
          <CategoryPieChart startDate={startDate} endDate={endDate} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <TransactionTable type="expense" title="Últimas Contas a Pagar" limit={5} showFilters={false} filterMonth={currentDate} />
        <TransactionTable type="income" title="Últimas Receitas" limit={5} showFilters={false} filterMonth={currentDate} />
      </div>
    </div>
  );
};
