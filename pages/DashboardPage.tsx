
import React, { useMemo, useState } from 'react';
import { HistoricoConsolidado, Pedido } from '../types';
import { financeEngine } from '../services/financeEngine';
import { Banknote, TrendingUp, Percent, Calendar, ShoppingBag, ArrowUpRight, ChevronLeft, ChevronRight, ShieldAlert } from 'lucide-react';

interface DashboardPageProps {
  history: HistoricoConsolidado;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ history }) => {
  const [selectedMonth, setSelectedMonth] = useState(() => {
    if (history.meses.length > 0) {
       // Pega o mês mais recente fechado
       const sorted = [...history.meses].sort((a, b) => b.mesReferencia.localeCompare(a.mesReferencia));
       return sorted[0].mesReferencia;
    }
    return new Date().toISOString().slice(0, 7);
  });

  const stats = useMemo(() => {
    const mesData = history.meses.find(m => m.mesReferencia === selectedMonth);
    const pedidos = mesData?.pedidos || [];

    const ajustesGlobais = (mesData?.ajustesExtras || []).filter(a => !a.pedidoMU).reduce((acc, a) => acc + (a.tipo === 'credito' ? a.valor : -a.valor), 0);
    const deducaoOcorrencias = (mesData?.ocorrencias || [])
      .filter(o => o.statusValidacao === 'VALIDADO')
      .reduce((acc, o) => {
         const mestre = pedidos.find(m => m.id === o.pedidoOriginalId);
         const sub = pedidos.find(s => s.id === o.pedidoSubstitutoId);
         if (!mestre || !sub) return acc;
         
         let valorEstornoMargem = mestre.margemOriginal || 0;
         if (mestre.vendedor === 'SISTEMA (BACKLOG)') {
             valorEstornoMargem = Math.abs(mestre.margemAjustada || 0);
         } else if (mestre.isDevolvido || mestre.isCancelado) {
             valorEstornoMargem = Math.abs(mestre.margemDeduzidaDevolucao || mestre.margemDeduzidaCancelamento || mestre.margemOriginal || 0);
         }
         return acc + (sub.margemAjustada - valorEstornoMargem);
      }, 0);

    let totalVendas = 0;
    let totalMargem = 0;
    let totalPedidos = 0;
    let totalVazamento = 0;

    let historicoCancelados = 0;
    if (mesData?.cancelamentosLogs) {
        historicoCancelados = mesData.cancelamentosLogs.filter(l => l.status === 'novo_lancamento' || l.status === 'Anterior').reduce((a, b) => a + (b.margem || 0), 0);
    }
    
    let historicoDevolvidos = 0;
    if (mesData?.devolvidosLogs) {
        historicoDevolvidos = mesData.devolvidosLogs.filter(l => l.status === 'REVERSA_ANT').reduce((a, b) => a + (b.margem || 0), 0);
    }

    pedidos.forEach(p => {
      // BACKLOGs processados no segundo loop abaixo
      if (p.vendedor === 'SISTEMA (BACKLOG)') return;

      // Margem: inclui todos (engine já aplicou deduções de cancelamentos e devoluções do mês)
      // REGRA 1: O cálculo usa o valor auditado pelo motor central
      totalMargem += financeEngine.calculateTotalAuditado(p);
      totalVazamento += (p.vazamentoFrete || 0);

      // Faturamento: APENAS vendas efetivas (exclui devolvidos, cancelados e ocorrências)
      // Devolvidos: o produto voltou, não é receita. Cancelados: venda não ocorreu.
      if (!p.isCancelado && !p.isDevolvido && !p.isOcorrencia) {
        totalVendas += p.total;
        totalPedidos++;
      }
    });

    // BACKLOGs de meses anteriores: apenas margem negativa (dedução de histórico)
    pedidos.filter(p => p.vendedor === 'SISTEMA (BACKLOG)').forEach(p => {
      totalMargem += p.margemAjustada; // negativo = dedução
    });

    totalMargem = totalMargem + ajustesGlobais - deducaoOcorrencias;

    const margemPct = totalVendas > 0 ? (totalMargem / totalVendas) * 100 : 0;

    return { totalVendas, totalMargem, totalPedidos, margemPct, totalVazamento, hasData: pedidos.length > 0 };
  }, [history, selectedMonth]);

  const formatCurrency = (val: number) => 
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

  return (
    <div className="space-y-12 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h2 className="text-5xl font-black text-slate-950 tracking-tighter uppercase leading-none">Painel de Controle</h2>
          <div className="flex items-center gap-4 mt-3">
             <p className="text-[#E30613] font-black uppercase text-[10px] tracking-[0.3em]">Performance Mensal — ABC ITU</p>
             <div className="flex items-center gap-2 bg-slate-100 px-3 py-1 rounded-xl border border-slate-200">
                <button onClick={() => {
                  const [y, m] = selectedMonth.split('-');
                  setSelectedMonth(new Date(parseInt(y), parseInt(m) - 2).toISOString().slice(0, 7));
                }}><ChevronLeft className="w-3 h-3"/></button>
                <input type="month" value={selectedMonth} onChange={e => setSelectedMonth(e.target.value)} className="bg-transparent text-[10px] font-black uppercase outline-none" />
                <button onClick={() => {
                  const [y, m] = selectedMonth.split('-');
                  setSelectedMonth(new Date(parseInt(y), parseInt(m)).toISOString().slice(0, 7));
                }}><ChevronRight className="w-3 h-3"/></button>
             </div>
          </div>
        </div>
        <div className="bg-emerald-50 px-6 py-4 rounded-3xl border border-emerald-100 flex items-center gap-4 shadow-sm">
          <div className="p-2 bg-emerald-500 rounded-xl text-white shadow-lg"><ArrowUpRight className="w-5 h-5" /></div>
          <div>
            <p className="text-[9px] font-black text-emerald-800 uppercase tracking-widest">Base Auditada</p>
            <p className="text-sm font-black text-emerald-900 uppercase tracking-tighter">{history.meses.length} Meses Ativos</p>
          </div>
        </div>
      </div>

      {!stats.hasData ? (
        <div className="py-40 bg-slate-50 border-2 border-dashed border-slate-200 rounded-[4rem] flex flex-col items-center justify-center text-slate-300">
           <Calendar className="w-16 h-16 mb-4 opacity-10" />
           <p className="font-black uppercase text-xs tracking-widest">Aguardando Importação para {selectedMonth}</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="bg-[#0A1121] rounded-[2.5rem] p-8 text-white shadow-2xl relative overflow-hidden">
              <div className="flex items-center gap-4 mb-4">
                <div className="p-3 bg-white/10 rounded-2xl"><Banknote className="w-6 h-6 text-[#E30613]" /></div>
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Faturamento Líquido</span>
              </div>
              <p className="text-4xl font-black tracking-tighter">{formatCurrency(stats.totalVendas)}</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-[2.5rem] p-8 shadow-xl">
              <div className="flex items-center gap-4 mb-4">
                <div className="p-3 bg-emerald-50 rounded-2xl"><TrendingUp className="w-6 h-6 text-emerald-600" /></div>
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Margem Auditada</span>
              </div>
              <p className="text-4xl font-black tracking-tighter text-slate-900">{formatCurrency(stats.totalMargem)}</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-[2.5rem] p-8 shadow-xl">
              <div className="flex items-center gap-4 mb-4">
                <div className="p-3 bg-red-50 rounded-2xl"><Percent className="w-6 h-6 text-[#E30613]" /></div>
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Rentabilidade Final</span>
              </div>
              <p className="text-4xl font-black tracking-tighter text-slate-900">{stats.margemPct.toFixed(2)}%</p>
            </div>

            <div className={`rounded-[2.5rem] p-8 shadow-2xl transition-all ${stats.totalVazamento > 0 ? 'bg-red-950 text-white' : 'bg-slate-50 border border-slate-200'}`}>
              <div className="flex items-center gap-4 mb-4">
                <div className="p-3 bg-red-600 rounded-2xl"><ShieldAlert className="w-6 h-6 text-white" /></div>
                <span className={`text-[10px] font-black uppercase tracking-widest ${stats.totalVazamento > 0 ? 'text-red-300' : 'text-slate-400'}`}>Vazamento Logístico</span>
              </div>
              <p className={`text-4xl font-black tracking-tighter ${stats.totalVazamento > 0 ? 'text-white' : 'text-slate-300'}`}>
                {formatCurrency(stats.totalVazamento)}
              </p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-[3rem] p-10 shadow-xl space-y-6">
             <h3 className="text-sm font-black text-slate-950 uppercase tracking-[0.2em] flex items-center gap-3">
                <TrendingUp className="w-5 h-5 text-[#E30613]" /> Performance de Rentabilidade do Mês
             </h3>
             <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {history.meses.find(m => m.mesReferencia === selectedMonth)?.pedidos
                   .filter(p => !p.isCancelado && !p.isDevolvido)
                   .reduce((acc: any[], p) => {
                      const existing = acc.find(x => x.vendedor === p.vendedor);
                      if (existing) {
                         existing.venda += (p.isOcorrencia ? 0 : p.total);
                         existing.margem += p.margemAjustada;
                         existing.vazamento += (p.vazamentoFrete || 0);
                      } else {
                         acc.push({ vendedor: p.vendedor, venda: (p.isOcorrencia ? 0 : p.total), margem: p.margemAjustada, vazamento: (p.vazamentoFrete || 0) });
                      }
                      return acc;
                   }, [])
                   .sort((a, b) => b.margem - a.margem)
                   .map(v => (
                      <div key={v.vendedor} className="bg-slate-50 border border-slate-100 p-6 rounded-[2rem] flex flex-col gap-4 shadow-sm hover:shadow-md transition-all">
                         <div className="flex items-center justify-between">
                            <p className="text-[9px] font-black text-slate-400 uppercase">{v.vendedor}</p>
                            <div className={`px-3 py-1 rounded-lg font-black text-[10px] ${ (v.margem/v.venda*100) > 10 ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-[#E30613]' }`}>
                               {(v.venda > 0 ? (v.margem/v.venda*100) : 0).toFixed(1)}%
                            </div>
                         </div>
                         <div className="flex justify-between items-end">
                            <div>
                               <p className="text-xl font-black text-slate-900">{formatCurrency(v.margem)}</p>
                               {v.vazamento > 0 && <p className="text-[9px] font-bold text-[#E30613] uppercase tracking-tighter">Δ Frete: -{formatCurrency(v.vazamento)}</p>}
                            </div>
                            <div className="text-right">
                               <p className="text-[8px] font-black text-slate-400 uppercase">Venda Total</p>
                               <p className="text-xs font-bold text-slate-500">{formatCurrency(v.venda)}</p>
                            </div>
                         </div>
                      </div>
                   ))
                }
             </div>
          </div>
        </>
      )}
    </div>
  );
};
