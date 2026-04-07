
import React, { useMemo, useState } from 'react';
import { MesConferencia, Pedido } from '../types';
import { OrderTable } from '../components/OrderTable';
import { CheckCircle2, Info, Settings2, FileDown } from 'lucide-react';
import * as XLSX from 'xlsx';

interface AjustesFinaisPageProps {
  data: MesConferencia | null;
  onUpdatePedido: (id: string, updates: Partial<Pedido>) => void;
  onDeletePedido: (id: string) => void;
  onCloseMonth: (consolidatedData: MesConferencia) => void;
}

export const AjustesFinaisPage: React.FC<AjustesFinaisPageProps> = ({ data, onUpdatePedido, onDeletePedido, onCloseMonth }) => {
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const handleConfirm = () => {
    if (!data) return;
    onCloseMonth(data);
    setShowConfirmModal(false);
  };

  const handleExportExcel = () => {
    if (!data || data.pedidos.length === 0) return;
    const exportData = data.pedidos.map(p => ({
      "Nº Pedido MU": p.id,
      "Data Faturamento": p.data,
      "Canal Venda": p.canal,
      "Vendedor": p.vendedor,
      "Total Faturado (R$)": p.total,
      "Margem Original (R$)": p.margemOriginal,
      "Créditos Manuais (R$)": p.credito || 0,
      "Débitos Manuais (R$)": p.debito || 0,
      "Impacto Cancelamento (R$)": p.margemDeduzidaCancelamento || 0,
      "Impacto Devolução (R$)": p.margemDeduzidaDevolucao || 0,
      "Margem Final Auditada (R$)": p.margemAjustada,
      "Rentabilidade (%)": (p.total > 0 ? (p.margemAjustada / p.total) * 100 : 0).toFixed(2) + "%"
    }));
    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Resultado Auditado");
    XLSX.writeFile(workbook, `ABC_Auditoria_Final_${data.mesReferencia}.xlsx`);
  };

  const summary = useMemo(() => {
    if (!data || data.pedidos.length === 0) return { total: 0, margemOriginal: 0, deducaoCancelados: 0, deducaoDevolvidos: 0, ajustesManuais: 0, margemFinal: 0, pct: 0, saldoOcorrencias: 0, ajustesFrete: 0 };
    
    const idsReposicao = new Set((data.ocorrencias || []).map(o => o.pedidoSubstitutoId).filter(id => !!id));

    const total = data.pedidos.reduce((acc, curr) => {
      // Excluir se o ID for uma reposição de ocorrência vinculada
      if (curr.isOcorrencia || curr.isCancelado || curr.isDevolvido || curr.usouCredito || curr.vendedor === 'SISTEMA (BACKLOG)' || idsReposicao.has(curr.id)) return acc;
      return acc + (curr.total || 0);
    }, 0);

    const margemOriginal = data.pedidos.reduce((acc, curr) => {
       if (curr.vendedor === 'SISTEMA (BACKLOG)') return acc;
       return acc + (curr.margemOriginal || 0);
    }, 0);

    const savedCancelLog = JSON.parse(localStorage.getItem('abc_cancelados_master_v14_audit') || '[]');
    const deducaoCancelados = savedCancelLog.reduce((acc: number, l: any) => acc + Math.abs(l.margem || l.margemDeduzida || 0), 0);
    
    // Devolvidos da tela correta (LocalStorage)
    const savedDevolvidosLog = JSON.parse(localStorage.getItem('abc_devolvidos_log_v10') || '[]');
    const deducaoDevolvidos = savedDevolvidosLog.reduce((acc: number, l: any) => acc + Math.abs(l.margemSfrete || l.margem || 0), 0);

    const savedOcorrenciasLog = JSON.parse(localStorage.getItem('abc_ocorrencias_v14_audit') || '[]');
    const saldoOcorrenciasCalculado = savedOcorrenciasLog.reduce((acc: number, o: any) => {
        const pNova = data.pedidos.find(p => p.id === o.id);
        if (!pNova) return acc;
        const margemNova = pNova.margemAjustada || 0;
        
        let creditosVinculados = 0; let debitosVinculados = 0;
        (data.ajustesExtras || []).forEach(a => {
           if (a.pedidoMU === o.pedidoOriginal) {
              if (a.tipo === 'credito') creditosVinculados += a.valor;
              else debitosVinculados += a.valor;
           }
        });

        const saldoABC = o.margemEstornada - margemNova - creditosVinculados + debitosVinculados;
        return acc + saldoABC;
    }, 0);

    let vazamentoBruto = 0;
    let ganhoPartilha = 0;

    const ajustesFrete = (data.freteLogs || []).reduce((acc, l) => {
       const pedido = data.pedidos.find(p => p.id === l.mu);
       const isTelevendas = pedido?.canal?.toUpperCase().includes('TELEVENDAS');
       const pctRepasse = isTelevendas ? (pedido?.isCadastroInconsistente ? 0.5 : 0.75) : 1.0;
       
       let impactoFrete = l.saldoPedidoLogistico || 0;
       if (l.divergencia < -0.10) { 
          const ganho = Math.abs(l.divergencia) * pctRepasse;
          ganhoPartilha += ganho;
          impactoFrete += ganho; 
       } 
       else if (l.divergencia > 0.10) { 
          const vaz = -Math.abs(l.divergencia);
          vazamentoBruto += Math.abs(l.divergencia);
          impactoFrete += vaz; 
       }
       return acc + impactoFrete;
    }, 0);

    const ajustesExtrasGlobais = (data.ajustesExtras || [])
      .reduce((acc, a) => acc + (a.tipo === 'credito' ? a.valor : -a.valor), 0);
    
    const margemFinal = margemOriginal - deducaoCancelados - deducaoDevolvidos + saldoOcorrenciasCalculado + ajustesFrete + ajustesExtrasGlobais;
    const pct = total > 0 ? (margemFinal / total) * 100 : 0;

    return { total, margemOriginal, deducaoCancelados, deducaoDevolvidos, saldoOcorrencias: saldoOcorrenciasCalculado, ajustesFrete, vazamentoBruto, ganhoPartilha, ajustesExtrasGlobais, margemFinal, pct };
  }, [data]);

  const formatCurrency = (value: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

  if (!data) return (
    <div className="bg-slate-50 border border-slate-200 rounded-[3rem] p-24 text-center">
      <Info className="w-16 h-16 text-slate-300 mx-auto mb-4" />
      <h3 className="text-3xl font-black text-slate-900 tracking-tighter uppercase">Auditagem Pendente</h3>
      <p className="text-slate-400 font-bold max-w-md mx-auto mt-2">Importe as planilhas para processar a validação final.</p>
    </div>
  );

  return (
    <div className="space-y-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-8 pb-4">
        <div className="flex items-center gap-6">
          <div className="bg-[#E30613] p-5 rounded-3xl shadow-2xl shadow-red-100"><Settings2 className="w-8 h-8 text-white"/></div>
          <div>
            <h2 className="text-5xl font-black text-slate-950 tracking-tighter">Validação Final</h2>
            <p className="text-[#E30613] font-bold mt-1 uppercase text-[11px] tracking-[0.3em]">Consolidação Auditada — {data.mesReferencia}</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <button onClick={handleExportExcel} className="flex items-center gap-4 px-8 py-5 bg-white border-2 border-slate-200 hover:border-[#E30613] text-slate-600 rounded-2xl shadow-xl transition-all font-black text-sm uppercase"><FileDown className="w-5 h-5" /> EXPORTAR EXCEL</button>
          <button onClick={() => setShowConfirmModal(true)} className="flex items-center gap-4 px-12 py-5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl shadow-2xl transition-all font-black text-sm uppercase"><CheckCircle2 className="w-5 h-5" /> FECHAR MÊS</button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
         <div className="bg-[#0A1121] rounded-[2.5rem] p-8 text-white shadow-2xl col-span-1 border border-slate-800">
            <span className="text-[9px] font-black uppercase tracking-widest text-slate-500">Faturamento Líquido</span>
            <p className="text-4xl font-black tracking-tighter mt-1">{formatCurrency(summary.total)}</p>
            <div className="mt-4 pt-4 border-t border-slate-800/50">
               <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-1">Margem Real Final</p>
               <div className="flex items-center gap-3">
                  <p className="text-2xl font-black text-emerald-400">{formatCurrency(summary.margemFinal)}</p>
                  <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 rounded text-[10px] font-black">{summary.pct.toFixed(2)}%</span>
               </div>
            </div>
         </div>
         <div className="bg-white border border-slate-200 rounded-[2.5rem] p-8 shadow-xl">
            <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">1. Margem Original (S/ frete)</span>
            <p className="text-3xl font-black text-slate-900 mt-1">{formatCurrency(summary.margemOriginal)}</p>
            <p className="text-[8px] font-bold text-slate-400 uppercase mt-4">Base Bruta de Vendas</p>
         </div>
         <div className="bg-white border border-slate-200 rounded-[2.5rem] p-8 shadow-xl">
            <span className="text-[9px] font-black uppercase tracking-widest text-[#E30613]">2. (-) Cancelamentos</span>
            <p className="text-3xl font-black text-[#E30613] mt-1">{formatCurrency(summary.deducaoCancelados)}</p>
            <p className="text-[8px] font-bold text-slate-400 uppercase mt-4">Baixas de Faturamento</p>
         </div>
         <div className="bg-white border border-slate-200 rounded-[2.5rem] p-8 shadow-xl">
            <span className="text-[9px] font-black uppercase tracking-widest text-orange-600">3. (-) Devoluções</span>
            <p className="text-3xl font-black text-orange-600 mt-1">{formatCurrency(summary.deducaoDevolvidos)}</p>
            <p className="text-[8px] font-bold text-slate-400 uppercase mt-4">Estornos de Mercadoria</p>
         </div>
         
         <div className="bg-white border border-slate-200 rounded-[2.5rem] p-8 shadow-xl">
            <span className="text-[9px] font-black uppercase tracking-widest text-blue-600">4. (+/-) Saldo Ocorrências</span>
            <p className={`text-3xl font-black mt-1 ${summary.saldoOcorrencias >= 0 ? 'text-emerald-600' : 'text-[#E30613]'}`}>
               {summary.saldoOcorrencias >= 0 ? '+' : ''}{formatCurrency(summary.saldoOcorrencias)}
            </p>
            <p className="text-[8px] font-bold text-slate-400 uppercase mt-4">Diferença Trocas Auditadas</p>
         </div>
         <div className="bg-white border border-slate-200 rounded-[2.5rem] p-8 shadow-xl">
            <span className="text-[9px] font-black uppercase tracking-widest text-slate-700">5. (+/-) Ajustes de Frete</span>
            <p className={`text-3xl font-black mt-1 ${summary.ajustesFrete >= 0 ? 'text-emerald-600' : 'text-[#E30613]'}`}>
               {summary.ajustesFrete >= 0 ? '+' : ''}{formatCurrency(summary.ajustesFrete)}
            </p>
            <p className="text-[8px] font-bold text-slate-400 uppercase mt-4">Vazamentos vs Ganhos</p>
         </div>
         <div className="bg-white border border-slate-200 rounded-[2.5rem] p-8 shadow-xl">
            <span className="text-[9px] font-black uppercase tracking-widest text-slate-500">6. Outros Ajustes</span>
            <p className={`text-3xl font-black mt-1 ${summary.ajustesExtrasGlobais >= 0 ? 'text-slate-900' : 'text-[#E30613]'}`}>
               {formatCurrency(summary.ajustesExtrasGlobais)}
            </p>
            <p className="text-[8px] font-bold text-slate-400 uppercase mt-4">Créditos/Débitos Manuais</p>
         </div>
         <div className="bg-emerald-600 rounded-[2.5rem] p-8 shadow-2xl text-white">
            <span className="text-[9px] font-black uppercase tracking-widest text-emerald-200">7. MARGEM REAL FINAL</span>
            <p className="text-4xl font-black text-white mt-1">{formatCurrency(summary.margemFinal)}</p>
            <p className="text-[8px] font-black text-emerald-100 uppercase mt-4 italic">Equação de Auditoria Consolidada</p>
         </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-[3rem] p-2 shadow-xl overflow-hidden">
        <OrderTable 
          data={data.pedidos.filter(p => p.vendedor !== 'SISTEMA (BACKLOG)')} 
          onUpdatePedido={onUpdatePedido} 
          onDeletePedido={onDeletePedido} 
        />
      </div>

      {showConfirmModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-300">
          <div className="bg-white rounded-[3rem] shadow-2xl max-w-md w-full p-12 space-y-8 border border-slate-100">
            <div className="text-center space-y-4">
               <div className="w-20 h-20 bg-emerald-50 rounded-full flex items-center justify-center mx-auto"><CheckCircle2 className="w-10 h-10 text-emerald-600" /></div>
               <h3 className="text-3xl font-black text-slate-900 uppercase tracking-tighter">Gravar Auditoria?</h3>
               <p className="text-slate-500 text-sm font-medium">Os dados serão consolidados no histórico permanente.</p>
            </div>
            <div className="flex flex-col gap-3">
               <button onClick={handleConfirm} className="w-full py-5 bg-emerald-600 text-white rounded-2xl font-black uppercase tracking-widest shadow-xl">CONSOLIDAR AGORA</button>
               <button onClick={() => setShowConfirmModal(false)} className="w-full py-5 bg-slate-100 text-slate-400 rounded-2xl font-black uppercase tracking-widest">CANCELAR</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
