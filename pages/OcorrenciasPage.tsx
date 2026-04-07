import React, { useState, useMemo, useEffect } from 'react';
import { RefreshCw, RotateCcw, Link2, Search, ArrowRight, ShieldCheck, CheckCircle2, AlertCircle } from 'lucide-react';
import { MesConferencia, Pedido, HistoricoConsolidado } from '../types';

interface OcorrenciasPageProps {
  data: MesConferencia | null;
  history: HistoricoConsolidado | null;
  onSetData: (newData: MesConferencia | null) => void;
}

interface OcorrenciaState {
  id: string;
  pedidoOriginal: string;
  margemEstornada?: number | null;
  statusValidacao: 'PENDENTE' | 'VALIDADO';
}

export const OcorrenciasPage: React.FC<OcorrenciasPageProps> = ({ data, history, onSetData }) => {
  const [loading, setLoading] = useState(false);
  const [ocorrenciasLocal, setOcorrenciasLocal] = useState<OcorrenciaState[]>(() => {
    const saved = localStorage.getItem('abc_ocorrencias_v14_audit');
    return saved ? JSON.parse(saved) : [];
  });

  useEffect(() => {
    localStorage.setItem('abc_ocorrencias_v14_audit', JSON.stringify(ocorrenciasLocal));
  }, [ocorrenciasLocal]);

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);
  };

  const auditData = useMemo(() => {
    if (!data) return [];
    
    const devolvidosLog = JSON.parse(localStorage.getItem('abc_devolvidos_log_v10') || '[]');

    return data.pedidos
      .filter(p => 
        (p.tipoOcorrencia && p.tipoOcorrencia !== '') || 
        (p.statusOcorrencia && p.statusOcorrencia !== '') ||
        (p.idPedidoMestre && p.idPedidoMestre !== '')
      )
      .map(p => {
        const ocorrencia = ocorrenciasLocal.find(o => o.id === p.id);
        const pedidoOriginalID = ocorrencia?.pedidoOriginal || p.idPedidoMestre || '';
        const mestre = data.pedidos.find(orig => orig.id === pedidoOriginalID);
        const devolvidoReal = devolvidosLog.find((d: any) => d.mu === pedidoOriginalID);
        
        let estornoSugerido = 0;
        if (devolvidoReal) {
           estornoSugerido = Math.abs(devolvidoReal.margemSfrete || devolvidoReal.margem || 0);
        } else if (mestre) {
           estornoSugerido = Math.abs(mestre.margemDeduzidaDevolucao || mestre.margemOriginal || 0);
        }
        
        let valorEstornoMargem = ocorrencia?.margemEstornada ?? estornoSugerido;
        if (valorEstornoMargem === null || valorEstornoMargem === undefined) valorEstornoMargem = 0;

        const margemNova = p.margemAjustada || 0;

        let creditosVinculados = 0;
        let debitosVinculados = 0;

        // Soma ajustes extras manuais se houver (para flexibilidade total)
        const allAjustes = [
          ...(data.ajustesExtras || []),
          ...(history?.meses.flatMap(m => m.ajustesExtras || []) || [])
        ];

        allAjustes.forEach(a => {
           if (a.pedidoMU === (ocorrencia?.pedidoOriginal || p.idPedidoMestre)) {
              if (a.tipo === 'credito') creditosVinculados += a.valor;
              else debitosVinculados += a.valor;
           }
        });

        const saldoABC = Math.round((valorEstornoMargem - margemNova - creditosVinculados + debitosVinculados) * 100) / 100;
        const statusValidacao = ocorrencia?.statusValidacao || 'PENDENTE';

        return {
          id: p.id,
          data: p.data,
          filial: p.filial || 'F - ITU',
          status: p.statusOcorrencia || 'Finalizado Reposição',
          tipo: p.tipoOcorrencia || 'Reposição',
          pedidoOriginal: ocorrencia?.pedidoOriginal || p.idPedidoMestre || '',
          valorPedidoOriginal: mestre?.total || 0,
          margemEstornada: Math.round(valorEstornoMargem * 100) / 100,
          valorPedidoNovo: p.total,
          margemNova: Math.round(margemNova * 100) / 100,
          saldoABC,
          statusValidacao
        };
      });
  }, [data, ocorrenciasLocal, history]);

  const summary = useMemo(() => {
    return auditData.reduce((acc, curr) => ({
      totalReposicao: acc.totalReposicao + curr.valorPedidoNovo,
      margemEstornada: acc.margemEstornada + curr.margemEstornada,
      margemNova: acc.margemNova + curr.margemNova,
      saldoABC: acc.saldoABC + curr.saldoABC
    }), { totalReposicao: 0, margemEstornada: 0, margemNova: 0, saldoABC: 0 });
  }, [auditData]);

  const handleUpdateMestre = (id: string, mestreMU: string) => {
    setOcorrenciasLocal(prev => {
      const idx = prev.findIndex(o => o.id === id);
      if (idx >= 0) {
        const newArr = [...prev];
        newArr[idx] = { ...newArr[idx], pedidoOriginal: mestreMU };
        return newArr;
      }
      return [...prev, { id, pedidoOriginal: mestreMU, margemEstornada: null, statusValidacao: 'PENDENTE' }];
    });
  };

  const handleUpdateValorEstorno = (id: string, valStr: string) => {
    const val = parseFloat(valStr.replace(',', '.')) || 0;
    setOcorrenciasLocal(prev => {
      const idx = prev.findIndex(o => o.id === id);
      if (idx >= 0) {
        const newArr = [...prev];
        newArr[idx] = { ...newArr[idx], margemEstornada: val };
        return newArr;
      }
      return [...prev, { id, pedidoOriginal: '', margemEstornada: val, statusValidacao: 'PENDENTE' }];
    });
  };

  const handleToggleValidacao = (id: string) => {
    setOcorrenciasLocal(prev => {
      const idx = prev.findIndex(o => o.id === id);
      const newArr = [...prev];
      if (idx >= 0) {
        newArr[idx] = { ...newArr[idx], statusValidacao: newArr[idx].statusValidacao === 'VALIDADO' ? 'PENDENTE' : 'VALIDADO' };
      } else {
        newArr.push({ id, pedidoOriginal: '', margemEstornada: null, statusValidacao: 'VALIDADO' });
      }
      return newArr;
    });
  };

  return (
    <div className="space-y-10 animate-in fade-in duration-700">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-4xl font-black text-slate-950 tracking-tighter">Ocorrências <span className="text-slate-300 font-light">Audit</span></h2>
          <p className="text-[#E30613] font-bold mt-1 uppercase text-[10px] tracking-[0.2em]">Conciliação de Margem: Reposições vs. Originais</p>
        </div>
        <div className="flex items-center gap-3 bg-slate-50 border border-slate-100 p-2 rounded-2xl shadow-sm">
           <ShieldCheck className="w-5 h-5 text-emerald-500" />
           <span className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">Motor Auditor V1.4 Operacional</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="bg-white border border-slate-200 rounded-[2.5rem] p-8 shadow-xl">
           <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Margem Estornada (Original)</p>
           <p className="text-3xl font-black text-[#E30613]">{formatCurrency(summary.margemEstornada)}</p>
        </div>
        
        <div className="bg-white border border-slate-200 rounded-[2.5rem] p-8 shadow-xl">
           <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Margem Líquida (Nova MU)</p>
           <p className="text-3xl font-black text-blue-600">{formatCurrency(summary.margemNova)}</p>
        </div>

        <div className={`rounded-[2.5rem] p-8 shadow-xl border ${summary.saldoABC > 0.05 ? 'bg-emerald-50 border-emerald-100' : summary.saldoABC < -0.05 ? 'bg-red-50 border-red-100' : 'bg-slate-50 border-slate-100'}`}>
           <p className={`text-[10px] font-black uppercase tracking-widest mb-1 ${summary.saldoABC > 0.05 ? 'text-emerald-500' : summary.saldoABC < -0.05 ? 'text-red-500' : 'text-slate-400'}`}>
             {summary.saldoABC > 0.05 ? 'Crédito Loja (Receber da ABC)' : summary.saldoABC < -0.05 ? 'Débito ABC (Devolver para ABC)' : 'Saldo Compensado'}
           </p>
           <p className={`text-4xl font-black tracking-tighter ${summary.saldoABC > 0.05 ? 'text-emerald-600' : summary.saldoABC < -0.05 ? 'text-red-600' : 'text-slate-900'}`}>
              {summary.saldoABC > 0.05 ? '+' : summary.saldoABC < -0.05 ? '-' : ''}{formatCurrency(Math.abs(summary.saldoABC))}
           </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-[2.5rem] shadow-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0A1121] text-[10px] font-black text-slate-400 uppercase tracking-tighter border-b border-slate-800">
                <th className="px-5 py-5 border-r border-slate-800/50">Data</th>
                <th className="px-5 py-5 border-r border-slate-800/50 text-center bg-red-900/10">MU Original</th>
                <th className="px-5 py-5 border-r border-slate-800/50 text-right">Margem Estornada</th>
                <th className="px-5 py-5 border-r border-slate-800/50 text-center bg-emerald-900/10 text-emerald-400">Nova MU</th>
                <th className="px-5 py-5 border-r border-slate-800/50 text-right">Margem Nova</th>
                <th className="px-5 py-5 text-right bg-slate-800/50">Saldo (Ajuste)</th>
                <th className="px-5 py-5 text-center">Finalizar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-bold italic">
              {auditData.map((item) => (
                <tr key={item.id} className={`${item.statusValidacao === 'VALIDADO' ? 'bg-slate-50/50' : 'bg-white'} hover:bg-slate-50 transition-all text-[11px]`}>
                  <td className="px-5 py-4 border-r border-slate-100 text-slate-400">{item.data}</td>
                  
                  <td className="px-5 py-4 border-r border-slate-100 text-center bg-red-50/10">
                     <input 
                       type="text" 
                       value={item.pedidoOriginal}
                       placeholder="VINCULAR..."
                       onChange={(e) => handleUpdateMestre(item.id, e.target.value)}
                       className="w-full bg-transparent text-center font-black text-[11px] text-[#E30613] outline-none placeholder:text-red-200"
                     />
                  </td>

                  <td className="px-5 py-4 border-r border-slate-100 text-right">
                     <div className="relative flex items-center justify-end">
                       <span className="absolute left-3 text-red-300 text-[10px] font-black pointer-events-none">R$</span>
                       <input 
                         type="text"
                         value={(item.margemEstornada || 0).toString().replace('.', ',')}
                         onChange={(e) => handleUpdateValorEstorno(item.id, e.target.value)}
                         className="w-full bg-slate-100 pl-8 pr-3 py-1.5 rounded-lg border border-transparent focus:border-red-400 text-right font-black text-[11px] text-[#E30613] outline-none transition-all"
                       />
                     </div>
                  </td>
                  
                  <td className="px-5 py-4 border-r border-slate-100 text-center font-black bg-emerald-50/10 text-emerald-700">{item.id}</td>
                  
                  <td className="px-5 py-4 border-r border-slate-100 text-right font-black text-slate-600">{formatCurrency(item.margemNova)}</td>
                  
                  <td className={`px-5 py-4 text-right font-black bg-slate-50/50 ${item.saldoABC > 0.05 ? 'text-emerald-600' : item.saldoABC < -0.05 ? 'text-red-500' : 'text-slate-400'}`}>
                     {item.saldoABC > 0.05 ? '+' : item.saldoABC < -0.05 ? '-' : ''}{formatCurrency(Math.abs(item.saldoABC))}
                  </td>

                  <td className="px-5 py-4 text-center">
                     <div className="flex flex-col items-center gap-1">
                        <span className={`px-4 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-widest shadow-sm ${
                          item.saldoABC > 0.05 ? 'bg-emerald-500 text-white' : 
                          item.saldoABC < -0.05 ? 'bg-red-500 text-white' : 
                          'bg-slate-200 text-slate-500'
                        }`}>
                          {item.statusValidacao === 'VALIDADO' ? '✓ VALIDADO' : 
                           item.saldoABC > 0.05 ? 'Crédito Loja' : 
                           item.saldoABC < -0.05 ? 'Débito ABC' : 
                           'Compensado'}
                        </span>
                        {item.statusValidacao !== 'VALIDADO' && (
                          <button onClick={() => handleToggleValidacao(item.id)} className="text-[7px] font-black text-slate-400 uppercase hover:text-blue-500 mt-1 transition-colors">Marcar Validado</button>
                        )}
                     </div>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-[#0A1121] text-white text-[11px] font-black uppercase tracking-widest border-t-2 border-slate-800">
              <tr>
                <td colSpan={4} className="px-5 py-5 text-right text-slate-500 text-[9px]">TOTAL DO EXERCÍCIO:</td>
                <td className="px-5 py-5 text-right text-blue-400">{formatCurrency(summary.margemNova)}</td>
                <td className={`px-5 py-5 text-right text-base ${summary.saldoABC > 0.05 ? 'text-emerald-400' : 'text-red-500'}`}>
                   {summary.saldoABC > 0.05 ? 'ABC DEVE: ' : 'LOJA DEVE: '} {formatCurrency(Math.abs(summary.saldoABC))}
                </td>
                <td className="px-5 py-5 bg-slate-900"></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};
