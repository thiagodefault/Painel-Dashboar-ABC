import React from 'react';
import { useFinance } from '../context/FinanceContext';
import { formatCurrency } from '../lib/utils';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Legend, ComposedChart, Line } from 'recharts';

interface CashFlowChartProps {
  startDate?: Date;
  endDate?: Date;
}

export const CashFlowChart = ({ startDate, endDate }: CashFlowChartProps) => {
  const { getCashFlowData } = useFinance();
  const data = getCashFlowData(startDate, endDate);

  return (
    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm h-96">
      <div className="flex justify-between items-center mb-6">
        <h3 className="font-semibold text-slate-800">Fluxo de Caixa (Realizado + Projetado)</h3>
        <div className="flex gap-2 text-xs">
          <span className="flex items-center gap-1"><div className="w-3 h-3 bg-emerald-500 rounded-full"></div> Receitas</span>
          <span className="flex items-center gap-1"><div className="w-3 h-3 bg-red-500 rounded-full"></div> Despesas</span>
          <span className="flex items-center gap-1"><div className="w-3 h-3 bg-slate-800 rounded-full"></div> Saldo</span>
        </div>
      </div>
      
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="colorBalance" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#0f172a" stopOpacity={0.1}/>
              <stop offset="95%" stopColor="#0f172a" stopOpacity={0}/>
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
          <XAxis 
            dataKey="date" 
            tickFormatter={(date) => format(new Date(date), 'dd/MM')}
            tick={{ fontSize: 12, fill: '#64748b' }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis 
            tickFormatter={(val) => `R$${val/1000}k`}
            tick={{ fontSize: 12, fill: '#64748b' }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip 
            contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
            formatter={(value: number, name: string, props: any) => {
              if (props.payload.hasOverdueImpact && name === 'Despesas') {
                return [
                  <div key="overdue">
                    <span>{formatCurrency(value)}</span>
                    <div className="text-xs text-red-500 font-bold mt-1">(Inclui atrasados)</div>
                  </div>,
                  name
                ];
              }
              return formatCurrency(value);
            }}
            labelFormatter={(label) => format(new Date(label), 'dd ' + 'MMMM', { locale: ptBR })}
          />
          <Bar dataKey="income" name="Receitas" fill="#10b981" radius={[4, 4, 0, 0]} barSize={8} stackId="a" />
          <Bar dataKey="expense" name="Despesas" fill="#ef4444" radius={[4, 4, 0, 0]} barSize={8} stackId="b" />
          <Area 
            type="monotone" 
            dataKey="balance" 
            name="Saldo Acumulado" 
            stroke="#0f172a" 
            strokeWidth={3}
            fillOpacity={1} 
            fill="url(#colorBalance)" 
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
};
