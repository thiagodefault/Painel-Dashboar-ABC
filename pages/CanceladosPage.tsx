import React, { useState, useMemo, useEffect } from 'react';
import { FileUp, Trash2, ArrowRightLeft, Search, CheckCircle2, AlertCircle, UploadCloud } from 'lucide-react';
import * as XLSX from 'xlsx';
import { MesConferencia, Pedido } from '../types';

interface CanceladosPageProps {
  data: MesConferencia | null;
  onSetData: (newData: MesConferencia | null) => void;
}

interface LogEntry {
  mu: string;
  dataFat: string;
  vendedorId: string;
  totalOriginal: number;
  dataCancel: string;
  margemDeduzida: number; 
  precoSumItens: number;
  pedidoSubstitutoId: string;
  status: 'Saldo Pendente' | 'Dinheiro Devuelto' | 'Crédito Usado' | 'Finalizado';
}

export const CanceladosPage: React.FC<CanceladosPageProps> = ({ data, onSetData }) => {
  const [loading, setLoading] = useState(false);
  const [processedLog, setProcessedLog] = useState<LogEntry[]>(() => {
    try {
      const saved = localStorage.getItem('abc_cancelados_master_v14_audit');
      return saved ? JSON.parse(saved) : [];
    } catch (e) { return []; }
  });

  useEffect(() => {
    localStorage.setItem('abc_cancelados_master_v14_audit', JSON.stringify(processedLog));
  }, [processedLog]);

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);
  };

  const handleImportCancelados = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);

    const reader = new FileReader();
    reader.onload = (evt) => {
      const bstr = evt.target?.result;
      const wb = XLSX.read(bstr, { type: 'binary' });
      const wsname = wb.SheetNames[0];
      const ws = wb.Sheets[wsname];
      const processed: any[] = XLSX.utils.sheet_to_json(ws);

      // Usando Map inicializado com o que já existe para ACUMULAR (não substituir)
      const aggregated = new Map<string, LogEntry>();
      processedLog.forEach(l => aggregated.set(l.mu, l));

      let lastMU = "";

      const keys = processed[0] ? Object.keys(processed[0]) : [];
      const keyMU = keys.find(k => k.toLowerCase().includes('pedido')) || 'Pedido';
      const keyDataFat = keys.find(k => k.toLowerCase().includes('faturado')) || 'Faturado em';
      const keyVendedor = keys.find(k => k.toLowerCase().includes('vendedor')) || 'Id Vendedor';
      const keyTotalPed = keys.find(k => k.toLowerCase().includes('total pedido')) || 'Total Pedido';
      const keyDataCancel = keys.find(k => k.toLowerCase().includes('cancelado em')) || 'Cancelado em';
      const keyMargem = keys.find(k => k.toLowerCase().includes('margem ded. c/ frete')) || 'Margem Ded. c/ frete';
      const keyPrecoTotal = keys.find(k => k.toLowerCase().includes('preço total')) || 'Preço total';

      // LIMPADOR DE NÚMERO INTELIGENTE
      const parseBRNumber = (val: any) => {
        if (typeof val === 'number') return val;
        const s = String(val || '0').trim();
        // Caso tenha vírgula (formato brasileiro clássico 1.500,00)
        if (s.includes(',')) {
          return parseFloat(s.replace(/\./g, '').replace(',', '.')) || 0;
        }
        // Caso não tenha vírgula, mas tenha ponto (pode ser milhar ou decimal americano)
        // Se houver apenas um ponto e for seguido por 2 dígitos, pode ser centavo americano.
        // Se houver ponto e o número for muito grande, assume americano (XLSX padrão).
        return parseFloat(s) || 0;
      };

      const parseTextDate = (val: any) => {
        if (!val) return '';
        return val.toString().trim();
      };

      const cleanMU = (val: string) => {
        const s = val.toString().replace(/MU\s*/g, '').replace(/PD\s*\d+/g, '').trim();
        const match = s.match(/\d+/);
        return match ? match[0] : s;
      };

      processed.forEach(row => {
        const rawMU = (row[keyMU] || '').toString().trim();
        const mu = cleanMU(rawMU);
        const margemVal = parseBRNumber(row[keyMargem]);
        const precoVal = parseBRNumber(row[keyPrecoTotal]);

        if (mu && mu !== '' && mu !== "0") {
          lastMU = mu;
          // Se já existir, podemos optar por atualizar se vierem valores novos
          aggregated.set(mu, {
            mu,
            dataFat: parseTextDate(row[keyDataFat]) || (aggregated.get(mu)?.dataFat || ''),
            vendedorId: row[keyVendedor] || (aggregated.get(mu)?.vendedorId || ''),
            totalOriginal: parseBRNumber(row[keyTotalPed]) || (aggregated.get(mu)?.totalOriginal || 0),
            dataCancel: parseTextDate(row[keyDataCancel]) || (aggregated.get(mu)?.dataCancel || ''),
            margemDeduzida: margemVal > 0 ? margemVal : (aggregated.get(mu)?.margemDeduzida || 0), 
            precoSumItens: precoVal > 0 ? precoVal : (aggregated.get(mu)?.precoSumItens || 0),
            pedidoSubstitutoId: aggregated.get(mu)?.pedidoSubstitutoId || '',
            status: aggregated.get(mu)?.status || 'Saldo Pendente'
          });
        } else if (lastMU) {
          const current = aggregated.get(lastMU)!;
          if (current.margemDeduzida === 0) current.margemDeduzida += margemVal;
          if (current.precoSumItens === 0 || precoVal > 0) current.precoSumItens += precoVal;
          if (!current.dataCancel) current.dataCancel = parseTextDate(row[keyDataCancel]);
        }
      });

      setProcessedLog(Array.from(aggregated.values()));
      setLoading(false);
    };
    reader.readAsBinaryString(file);
  };

  const handleUpdateLink = (muOrig: string, muNovo: string) => {
    const newLog = processedLog.map(l => l.mu === muOrig ? { ...l, pedidoSubstitutoId: muNovo } : l);
    setProcessedLog(newLog);

    if (data && muNovo) {
      const newPedidos = data.pedidos.map(p => p.id === muNovo ? { ...p, usouCredito: true } : p);
      onSetData({ ...data, pedidos: newPedidos });
    }
  };

  const handleUpdateStatus = (mu: string, status: any) => {
    setProcessedLog(prev => prev.map(l => l.mu === mu ? { ...l, status } : l));
  };

  return (
    <div className="space-y-10 animate-in fade-in duration-700">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-4xl font-black text-slate-950 tracking-tighter">Cancelados</h2>
          <p className="text-[#E30613] font-bold mt-1 uppercase text-[10px] tracking-[0.2em]">Dedução vs. Recuperação de Margem</p>
        </div>
        <div className="flex gap-4">
          <button onClick={() => { if(confirm("Limpar toda a lista?")) setProcessedLog([]); }} className="px-6 py-4 bg-slate-100 text-slate-400 rounded-2xl font-black text-[10px] uppercase hover:bg-slate-200 transition-all">LIMPAR TUDO</button>
          <label className="flex items-center gap-3 px-8 py-4 bg-[#E30613] text-white rounded-2xl font-black text-[10px] uppercase shadow-[0_10px_40px_-10px_rgba(227,6,19,0.5)] cursor-pointer hover:scale-105 active:scale-95 transition-all">
             <UploadCloud className="w-5 h-5" /> Importar Arquivo
             <input type="file" className="hidden" accept=".xlsx, .xls" onChange={handleImportCancelados} />
          </label>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-[2.5rem] shadow-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0A1121] text-[10px] font-black text-slate-400 uppercase tracking-tighter border-b border-slate-800">
                <th className="px-5 py-5 border-r border-slate-800/50">Pedido</th>
                <th className="px-5 py-5 border-r border-slate-800/50">Faturado em</th>
                <th className="px-5 py-5 border-r border-slate-800/50">Id Vendedor</th>
                <th className="px-5 py-5 border-r border-slate-800/50">Total Pedido (R$)</th>
                <th className="px-5 py-5 border-r border-slate-800/50">Cancelado em</th>
                <th className="px-5 py-5 border-r border-slate-800/50 text-[#E30613]">Margem Ded. c/ frete</th>
                <th className="px-5 py-5 border-r border-slate-800/50 text-center bg-red-900/5">Novo Pedido (MU)</th>
                <th className="px-5 py-5 border-r border-slate-800/50 text-emerald-600">Total Novo (R$)</th>
                <th className="px-5 py-5 border-r border-slate-800/50 text-emerald-600">Margem Nova (R$)</th>
                <th className="px-5 py-5 text-center">Status Final</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-bold italic">
              {processedLog.length === 0 ? (
                 <tr>
                    <td colSpan={10} className="py-20 text-center text-slate-300 uppercase font-black text-[10px] tracking-widest italic">Aguardando importação de planilhas...</td>
                 </tr>
              ) : (
                processedLog.map((l) => {
                  const sub = data?.pedidos.find(p => p.id === l.mu || p.id === l.pedidoSubstitutoId);
                  return (
                    <tr key={l.mu} className="hover:bg-slate-50 transition-all text-[11px]">
                      <td className="px-5 py-4 border-r border-slate-100 text-slate-900">{l.mu}</td>
                      <td className="px-5 py-4 border-r border-slate-100 text-slate-400">{l.dataFat}</td>
                      <td className="px-5 py-4 border-r border-slate-100 text-slate-400">{l.vendedorId}</td>
                      <td className="px-5 py-4 border-r border-slate-100 text-slate-400">{formatCurrency(l.totalOriginal)}</td>
                      <td className="px-5 py-4 border-r border-slate-100 text-slate-400">{l.dataCancel}</td>
                      <td className="px-5 py-4 border-r border-slate-100 text-right text-red-500">{formatCurrency(l.margemDeduzida)}</td>
                      
                      <td className="px-5 py-4 border-r border-slate-100 text-center bg-red-50/10">
                         <input 
                           type="text" 
                           placeholder="Vincular..."
                           value={l.pedidoSubstitutoId || ""}
                           onChange={(e) => handleUpdateLink(l.mu, e.target.value)}
                           className="w-full bg-white border border-slate-200 rounded-lg p-2 text-center text-xs font-black text-emerald-600 outline-none"
                         />
                      </td>
                      
                      <td className="px-5 py-4 border-r border-slate-100 text-right text-slate-500">{formatCurrency(sub?.total || 0)}</td>
                      <td className="px-5 py-4 border-r border-slate-100 text-right text-emerald-600">{formatCurrency(sub?.margemAjustada || 0)}</td>
                      
                      <td className="px-5 py-4 text-center">
                         <select 
                           value={l.status}
                           onChange={(e) => handleUpdateStatus(l.mu, e.target.value)}
                           className={`px-3 py-1.5 rounded-xl text-[9px] font-black uppercase outline-none shadow-sm ${
                             l.status === 'Finalizado' ? 'bg-[#0A1121] text-white' : 
                             l.status === 'Crédito Usado' ? 'bg-emerald-500 text-white' : 
                             'bg-slate-100 text-slate-500 hover:bg-slate-200'
                           }`}
                         >
                           <option value="Saldo Pendente">Saldo Pendente</option>
                           <option value="Dinheiro Devuelto">Dinheiro Devolvido</option>
                           <option value="Crédito Usado">Crédito Usado</option>
                           <option value="Finalizado">Finalizado</option>
                         </select>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
