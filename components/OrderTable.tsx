
import React, { useState, useMemo } from 'react';
import { Pedido, SortConfig, SortDirection } from '../types';
import { financeEngine } from '../services/financeEngine';
import { ChevronUp, ChevronDown, Check, Trash2, AlertTriangle, FileX, History, AlertOctagon, User, X, CheckCircle2, ShieldAlert, Truck, Star } from 'lucide-react';

interface OrderTableProps {
  data: Pedido[];
  onUpdatePedido?: (id: string, updates: Partial<Pedido>) => void;
  onDeletePedido?: (id: string) => void;
  readOnly?: boolean;
}

export const OrderTable: React.FC<OrderTableProps> = ({ data, onUpdatePedido, onDeletePedido, readOnly = false }) => {
  const [sortConfig, setSortConfig] = useState<SortConfig>({ key: 'id', direction: 'asc' });
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleSort = (key: keyof Pedido) => {
    let direction: SortDirection = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') direction = 'desc';
    setSortConfig({ key, direction });
  };

  const sortedData = useMemo(() => {
    const sortableItems = [...data].map(p => ({
       ...p,
       _pctCalculated: p.total > 0 ? (p.margemAjustada / p.total) * 100 : 0
    }));
    if (sortConfig.direction !== null) {
      sortableItems.sort((a: any, b: any) => {
        let valA = a[sortConfig.key];
        let valB = b[sortConfig.key];
        if (sortConfig.key === 'margemOriginalPct') {
            valA = a._pctCalculated;
            valB = b._pctCalculated;
        }
        if (valA === undefined || valA === null) return 1;
        if (valB === undefined || valB === null) return -1;
        if (typeof valA === 'string' && typeof valB === 'string') {
          return sortConfig.direction === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
        }
        if (typeof valA === 'number' && typeof valB === 'number') {
          return sortConfig.direction === 'asc' ? valA - valB : valB - valA;
        }
        return 0;
      });
    }
    return sortableItems;
  }, [data, sortConfig]);

  const existingSellers = useMemo(() => Array.from(new Set(data.map(p => p.vendedor))).filter(Boolean).sort(), [data]);

  const totals = useMemo(() => {
    return data.reduce(
      (acc, curr) => {
        const valorFaturamento = curr.isOcorrencia ? 0 : (curr.total || 0);
        return {
          total: acc.total + valorFaturamento,
          margemOriginal: acc.margemOriginal + (curr.margemOriginal || 0),
          margemAjustada: acc.margemAjustada + (curr.margemAjustada || 0),
        };
      },
      { total: 0, margemOriginal: 0, margemAjustada: 0 }
    );
  }, [data]);

  const formatCurrency = (value: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
  const formatPercent = (value: number) => new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value) + '%';

  const SortIcon = ({ column }: { column: keyof Pedido }) => {
    if (sortConfig.key !== column) return <ChevronDown className="w-3 h-3 text-slate-300 opacity-30" />;
    return sortConfig.direction === 'asc' ? <ChevronUp className="w-3 h-3 text-[#E30613]" /> : <ChevronDown className="w-3 h-3 text-[#E30613]" />;
  };

  return (
    <>
      {confirmDeleteId && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-slate-950/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-[2.5rem] shadow-2xl max-w-md w-full p-10 space-y-8 border border-slate-200">
            <div className="flex flex-col items-center text-center space-y-4">
              <AlertTriangle className="w-10 h-10 text-[#E30613]" />
              <h3 className="text-2xl font-black text-slate-900 uppercase">Excluir Registro?</h3>
              <p className="text-slate-500 text-sm">Remover permanentemente <span className="font-black">MU {confirmDeleteId}</span>?</p>
            </div>
            <div className="flex flex-col gap-3">
              <button onClick={() => { onDeletePedido?.(confirmDeleteId); setConfirmDeleteId(null); }} className="w-full py-4 bg-[#E30613] text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl">Sim, Excluir</button>
              <button onClick={() => setConfirmDeleteId(null)} className="w-full py-4 bg-slate-100 text-slate-500 rounded-2xl font-black text-xs uppercase tracking-widest">Cancelar</button>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white rounded-[1.5rem] shadow-2xl border border-slate-200 overflow-hidden w-full">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left text-[10px] border-collapse">
            <thead>
              <tr className="bg-[#0A1121] border-b border-slate-800">
                <th className="w-[45px] px-2 py-4 font-black text-slate-400 uppercase text-center">OCORRÊNCIA</th>
                <th onClick={() => handleSort('id')} className="w-[100px] px-3 py-4 font-black text-slate-400 cursor-pointer hover:bg-slate-900 transition-colors uppercase">
                   <div className="flex items-center justify-between">MU <SortIcon column="id" /></div>
                </th>
                <th onClick={() => handleSort('idPedidoMestre')} className="w-[90px] px-2 py-4 font-black cursor-pointer hover:bg-slate-900 text-slate-400 uppercase text-center">
                   <div className="flex items-center justify-center gap-1">ID MESTRE <SortIcon column="idPedidoMestre" /></div>
                </th>
                <th onClick={() => handleSort('data')} className="w-[85px] px-2 py-4 font-black hover:bg-slate-900 text-slate-400 cursor-pointer uppercase text-center">
                   <div className="flex items-center justify-center gap-1">FATURADO EM <SortIcon column="data" /></div>
                </th>
                <th onClick={() => handleSort('vendedor')} className="px-3 py-4 font-black text-slate-400 hover:bg-slate-900 cursor-pointer uppercase min-w-[180px]">
                   <div className="flex items-center justify-between">VENDEDOR <SortIcon column="vendedor" /></div>
                </th>
                <th onClick={() => handleSort('canal')} className="px-3 py-4 font-black text-slate-400 hover:bg-slate-900 cursor-pointer uppercase min-w-[120px]">
                   <div className="flex items-center justify-between">CANAL <SortIcon column="canal" /></div>
                </th>
                <th onClick={() => handleSort('total')} className="w-[100px] px-2 py-4 font-black text-slate-400 hover:bg-slate-900 cursor-pointer uppercase text-right">
                   <div className="flex items-center justify-end gap-1">TOTAL DO PEDIDO <SortIcon column="total" /></div>
                </th>
                <th onClick={() => handleSort('frete')} className="w-[90px] px-2 py-4 font-black cursor-pointer hover:bg-slate-900 text-slate-400 uppercase text-right bg-slate-900/40">
                   <div className="flex items-center justify-end gap-1">FRETE <SortIcon column="frete" /></div>
                </th>
                <th onClick={() => handleSort('margemAjustada')} className="w-[115px] px-3 py-4 font-black text-slate-700 cursor-pointer hover:bg-slate-100 uppercase bg-slate-50 text-right">
                   <div className="flex items-center justify-end gap-1 text-[9px]">MARGEM LÍQ. C/ FRETE (R$) <SortIcon column="margemAjustada" /></div>
                </th>
                <th onClick={() => handleSort('margemOriginalPct')} className="w-[90px] px-3 py-4 font-black text-slate-700 cursor-pointer hover:bg-slate-200 text-right uppercase bg-slate-100/50">
                   <div className="flex items-center justify-end gap-1 text-[9px]">MARGEM PRODUTO C/ FRETE (%) <SortIcon column="margemOriginalPct" /></div>
                </th>
                <th className="w-[50px] px-2 py-4 font-black text-slate-400 text-center uppercase">AÇÕES</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedData.map((p) => {
                const isRetroativo = p.data.includes("Anterior") || p.vendedor.includes("SISTEMA");
                const margemAjustadaPct = p.total > 0 ? (p.margemAjustada / p.total) * 100 : 0;

                return (
                  <tr key={p.id} className={`${p.alertaFreteDuplicado ? 'bg-red-100/40' : p.isOcorrencia ? 'bg-amber-50/60' : 'bg-white'} hover:bg-slate-50 transition-all`}>
                    <td className="px-2 py-2.5 text-center">
                       {p.alertaFreteDuplicado && (
                         <div title="ALERTA: Possível Bitributação de Frete detectada!" className="inline-flex items-center justify-center p-1.5 bg-red-600 text-white rounded-lg animate-bounce">
                            <Truck className="w-3.5 h-3.5" />
                         </div>
                       )}
                       {!p.alertaFreteDuplicado && (
                         <button onClick={() => {
                           if (readOnly) return;
                           if (!p.isOcorrencia) {
                             const mestre = window.prompt(`Registrar MU ${p.id} como Ocorrência?\nO pedido sairá do faturamento. Digite o ID MESTRE associado:`, p.idPedidoMestre || '');
                             if (mestre !== null) {
                               onUpdatePedido?.(p.id, { isOcorrencia: true, idPedidoMestre: mestre });
                             }
                           } else {
                             if (window.confirm(`Remover MU ${p.id} das ocorrências?`)) {
                               onUpdatePedido?.(p.id, { isOcorrencia: false });
                             }
                           }
                         }} className={`p-1.5 rounded-lg transition-all min-w-[44px] min-h-[44px] flex items-center justify-center ${p.isOcorrencia ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-lg' : 'bg-slate-100 hover:bg-slate-200 text-slate-400'}`}>
                           {p.isOcorrencia ? <AlertOctagon className="w-4 h-4" /> : <ShieldAlert className="w-4 h-4" />}
                         </button>
                       )}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-col gap-1">
                        <span className="text-slate-900 font-black">{p.id}</span>
                        {(() => {
                           const status = financeEngine.auditarMargemVenda(p.total, p.margemAjustada, p.canal || '');
                           if (status === 'VIP_ALTO') return (
                             <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-500 text-white rounded text-[7px] font-black uppercase max-w-fit shadow-sm animate-pulse">
                               <Star className="w-2 h-2" /> VIP ALTO
                             </span>
                           );
                           if (status === 'ALERTA_DESCONTO') return (
                             <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-orange-400 text-white rounded text-[7px] font-black uppercase max-w-fit shadow-sm">
                               <AlertTriangle className="w-2 h-2" /> DESCONTO
                             </span>
                           );
                           return null;
                        })()}
                      </div>
                    </td>
                    <td className="px-2 py-2.5 text-center">
                        <input 
                          type="text" value={p.idPedidoMestre || ''}
                          onChange={(e) => onUpdatePedido?.(p.id, { idPedidoMestre: e.target.value })}
                          className="w-full bg-transparent border-b border-transparent hover:border-slate-200 text-center font-black text-[10px] focus:border-[#E30613] outline-none min-h-[44px]"
                        />
                    </td>
                    <td className={`px-2 py-2.5 font-black text-center text-slate-500`}>{p.data}</td>
                    <td className="px-3 py-2.5">
                       <select 
                         value={p.vendedor} 
                         onChange={(e) => onUpdatePedido?.(p.id, { vendedor: e.target.value })}
                         disabled={readOnly}
                         className="w-full bg-transparent uppercase font-black text-[9px] text-slate-600 outline-none cursor-pointer min-h-[44px]"
                       >
                         {existingSellers.map(s => <option key={s} value={s}>{s}</option>)}
                         {!existingSellers.includes(p.vendedor) && <option value={p.vendedor}>{p.vendedor}</option>}
                       </select>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={`inline-flex items-center px-2 py-1 rounded text-[9px] font-black uppercase shadow-sm border ${
                        (p.canal || '').includes('/') 
                          ? 'bg-indigo-50 text-indigo-700 border-indigo-200' 
                          : (p.canal || '').includes('TELEVENDA') 
                            ? 'bg-blue-50 text-blue-700 border-blue-200' 
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}>
                        {p.canal || 'FRANQUIA'}
                      </span>
                    </td>
                    <td className={`px-2 py-2.5 font-black text-right ${p.isOcorrencia ? 'text-slate-400 line-through opacity-50' : 'text-slate-900'}`}>{formatCurrency(p.total || 0)}</td>
                    
                    <td className={`px-2 py-2.5 text-right font-bold ${p.alertaFreteDuplicado ? 'text-red-600' : 'text-blue-500'}`}>
                       {formatCurrency(p.frete)}
                       {p.alertaFreteDuplicado && <span className="block text-[7px] font-black uppercase">DUPLICADO!</span>}
                    </td>

                    <td className="px-3 py-2.5 font-black text-slate-900 bg-slate-50/50 text-right">{formatCurrency(p.margemAjustada)}</td>
                    <td className={`px-3 py-2.5 font-black text-right bg-slate-100/20 ${margemAjustadaPct < 8 ? 'text-red-600' : margemAjustadaPct < 10 ? 'text-amber-500' : 'text-emerald-600'}`}>
                      {formatPercent(margemAjustadaPct)}
                    </td>
                    
                    <td className="px-2 py-2.5 text-center">
                      {!readOnly && <button onClick={() => setConfirmDeleteId(p.id)} className="p-1.5 text-slate-300 hover:text-[#E30613] rounded-lg transition-all min-w-[44px] min-h-[44px] inline-flex items-center justify-center"><Trash2 className="w-4 h-4" /></button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="bg-[#0A1121] text-white sticky bottom-0 z-30 shadow-[0_-4px_10px_rgba(0,0,0,0.2)]">
              <tr className="border-t border-slate-800 font-black">
                <td colSpan={6} className="px-4 py-4 text-right text-[9px] uppercase tracking-[0.2em] text-slate-400">TOTAIS AUDITADOS:</td>
                <td className="px-2 py-4 text-right text-sm">{formatCurrency(totals.total)}</td>
                <td></td>
                <td className="px-3 py-4 text-right bg-slate-800 text-lg border-l border-slate-700">{formatCurrency(totals.margemAjustada)}</td>
                <td className="px-3 py-4 text-right text-lg bg-slate-900">
                  {formatPercent(totals.total > 0 ? (totals.margemAjustada / totals.total) * 100 : 0)}
                </td>
                <td className="bg-slate-900"></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </>
  );
};
