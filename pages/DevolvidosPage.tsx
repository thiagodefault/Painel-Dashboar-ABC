import React, { useState, useEffect, useMemo } from 'react';
import { PackageOpen, FileUp, CheckCircle2, TrendingDown, History, AlertOctagon, ArrowRight, Banknote, Trash2, Link2, Gift, UploadCloud } from 'lucide-react';
import * as XLSX from 'xlsx';
import { MesConferencia, Pedido, CancelamentoLog } from '../types';
import { financeEngine } from '../services/financeEngine';

interface DevolvidosPageProps {
  data: MesConferencia | null;
  onSetData: (newData: MesConferencia | null) => void;
}

export const DevolvidosPage: React.FC<DevolvidosPageProps> = ({ data, onSetData }) => {
  const [loading, setLoading] = useState(false);
  const [processedLog, setProcessedLog] = useState<CancelamentoLog[]>(() => {
    const saved = localStorage.getItem('abc_devolvidos_log_v10');
    return saved ? JSON.parse(saved) : [];
  });

  useEffect(() => {
    localStorage.setItem('abc_devolvidos_log_v10', JSON.stringify(processedLog));
  }, [processedLog]);

  const formatCurrency = (val: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

  const getActualKey = (firstRow: any, targets: string[]): string => {
    const keys = Object.keys(firstRow);
    for (const target of targets) {
      const normalizedTarget = target.toLowerCase().replace(/[^a-z0-9]/g, "");
      const found = keys.find(k => {
        const normalizedK = k.toLowerCase().replace(/[^a-z0-9]/g, "");
        return normalizedK === normalizedTarget || normalizedK.includes(normalizedTarget);
      });
      if (found) return found;
    }
    return targets[0];
  };

  const parseTextDate = (val: any): string => {
    if (!val) return '';
    if (typeof val === 'number') {
      const date = new Date((val - 25569) * 86400 * 1000);
      return date.toLocaleDateString('pt-BR');
    }
    const str = String(val);
    const months: Record<string, string> = { "jan": "01", "fev": "02", "mar": "03", "abr": "04", "mai": "05", "jun": "06", "jul": "07", "ago": "08", "set": "09", "out": "10", "nov": "11", "dez": "12" };
    const lower = str.toLowerCase();
    const match = lower.match(/(?:^|\D)(\d{1,2})\s*de\s*([a-z]{3})/);
    if (match) {
      const day = match[1].padStart(2, '0');
      const month = months[match[2]];
      if (month) return `${day}/${month}/${new Date().getFullYear()}`;
    }
    return str;
  };

  const toNumber = (val: any): number => {
    if (val === null || val === undefined || val === '' || val === '-') return 0;
    if (typeof val === 'number') return val;
    let str = String(val).replace(/R\$/g, '').replace(/\s/g, '').trim();
    if (str.includes(',') && str.includes('.')) {
      str = str.replace(/\./g, '').replace(',', '.');
    } else if (str.includes(',')) {
      str = str.replace(',', '.');
    }
    const parsed = parseFloat(str);
    return isNaN(parsed) ? 0 : parsed;
  };

  const handleImportDevolvidos = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !data) return;
    setLoading(true);
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const dataArray = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(dataArray, { type: 'array' });
        const rows = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], { defval: "" }) as any[];
        
        if (rows.length === 0) return;
        const firstRow = rows[0];
        
        const keyMU = getActualKey(firstRow, ["Nº Pedido MU", "Pedido MU", "MU", "Pedido"]);
        const keyDataFat = getActualKey(firstRow, ["Faturado em", "Data Faturamento", "Faturado"]);
        const keyVendedor = getActualKey(firstRow, ["Vendedor", "Id Vendedor", "Nome Vendedor"]);
        const keyTotalPedido = getActualKey(firstRow, ["Total Pedido", "Valor Pedido"]);
        const keyDataDev = getActualKey(firstRow, ["Devolvido em", "Data Devolucao", "Devolvido"]);
        const keyPrecoTotal = getActualKey(firstRow, ["Preço total", "Preco total"]);
        const keyMargemSfrete = getActualKey(firstRow, ["Margem Ded. s/ frete", "Margem s/ frete"]);
        const keyMargemCfrete = getActualKey(firstRow, ["Margem Ded. c/ frete", "Margem c/ frete"]);

        const newPedidos = [...data.pedidos];
        const log: CancelamentoLog[] = [];
        const muGroups = new Map<string, any>();
        
        let currentMU = "";
        let currentVendedor = "";
        let currentTotalPedido = 0;
        let currentDataFat = "";
        let currentMargemS = 0;
        let currentMargemC = 0;

        const cleanMU = (val: string) => {
           const s = val.toString().replace(/MU\s*/gi, '').replace(/PD\s*\d+/gi, '').trim();
           const match = s.match(/\d+/);
           return match ? match[0] : s;
        };

        for (const row of rows) {
          const rawMU = String(row[keyMU] || "").trim();
          if (rawMU && !rawMU.toLowerCase().includes("total") && rawMU !== "0") {
             currentMU = cleanMU(rawMU);
             currentVendedor = String(row[keyVendedor] || "");
             currentTotalPedido = toNumber(row[keyTotalPedido]);
             currentDataFat = parseTextDate(row[keyDataFat]);
             currentMargemS = toNumber(row[keyMargemSfrete]);
             currentMargemC = toNumber(row[keyMargemCfrete]);
             
             muGroups.set(currentMU, {
                mu: currentMU,
                vendedor: currentVendedor,
                totalPedido: currentTotalPedido,
                dataFat: currentDataFat,
                margemS: currentMargemS,
                margemC: currentMargemC,
                precoTotal: toNumber(row[keyPrecoTotal]),
                dataDev: parseTextDate(row[keyDataDev])
             });
          } else if (currentMU && (!rawMU || !rawMU.toLowerCase().includes("total"))) {
             const group = muGroups.get(currentMU);
             if (group) {
                group.precoTotal += toNumber(row[keyPrecoTotal]);
                const rowDataDev = parseTextDate(row[keyDataDev]);
                if (!group.dataDev && rowDataDev) {
                   group.dataDev = rowDataDev;
                }
             }
          }
        }
        
        muGroups.forEach((group) => {
          const { mu, vendedor, totalPedido, dataFat, dataDev, precoTotal, margemS, margemC } = group;
          if (processedLog.some(l => l.mu === mu) || log.some(l => l.mu === mu)) return;

          const index = newPedidos.findIndex(p => p.id === mu);
          if (index !== -1) {
            newPedidos[index].isDevolvido = true;
            newPedidos[index].margemDeduzidaDevolucao = margemS;
            newPedidos[index].margemAjustada = financeEngine.calculateMargemFinal(newPedidos[index]);
            log.push({ mu, valor: precoTotal, precoTotal, totalPedido, vendedor, margem: margemS, margemSfrete: margemS, margemCfrete: margemC, status: 'REVERSA_MES', dataFat, dataDev, origem: 'PLANILHA', margemOriginalPlanilha: margemS });
          } else {
            const novoAjuste: Pedido = {
              id: mu, data: dataFat || "Mês Anterior", canal: "AJUSTE REVERSA", vendedor: "SISTEMA (BACKLOG)",
              mkt: 0, cac: 0, total: 0, frete: 0, margemOriginal: 0, margemOriginalPct: 0, credito: 0, debito: 0,
              margemDeduzidaDevolucao: margemS,
              margemAjustada: -Math.abs(margemS),
              confirmado: true, isDevolvido: true
            };
            newPedidos.push(novoAjuste);
            log.push({ mu, valor: precoTotal, precoTotal, totalPedido, vendedor, margem: margemS, margemSfrete: margemS, margemCfrete: margemC, status: 'REVERSA_ANT', dataFat, dataDev, origem: 'PLANILHA', margemOriginalPlanilha: margemS });
          }
        });

        onSetData({ ...data, pedidos: newPedidos, devolvidosLogs: [...(data.devolvidosLogs || []), ...log] });
        setProcessedLog(prev => [...prev, ...log]);
      } catch (err) { alert("Erro ao processar planilha."); } finally { setLoading(false); event.target.value = ""; }
    };
    reader.readAsArrayBuffer(file);
  };

  const [creditInputs, setCreditInputs] = useState<Record<string, string>>({});

  const handleVincularCredito = (muDevolucao: string) => {
    if (!data) return;
    const muNovaVenda = (creditInputs[muDevolucao] || '').replace(/\D/g, '').trim();
    if (!muNovaVenda) { alert('Digite o número do MU da nova venda.'); return; }
    const index = data.pedidos.findIndex(p => p.id === muNovaVenda);
    if (index === -1) { alert(`MU ${muNovaVenda} não encontrado no mês atual.`); return; }
    const novosPedidos = [...data.pedidos];
    novosPedidos[index] = { ...novosPedidos[index], usouCredito: true, muOrigemCredito: muDevolucao };
    onSetData({ ...data, pedidos: novosPedidos });
    setCreditInputs(prev => ({ ...prev, [muDevolucao]: '' }));
    alert(`MU ${muNovaVenda} marcado como "Venda com Crédito".`);
  };

  const summary = useMemo(() => {
     return processedLog.reduce((acc, curr) => ({
        sSfrete: acc.sSfrete + (curr.margemSfrete || 0),
        sCfrete: acc.sCfrete + (curr.margemCfrete || 0)
     }), { sSfrete: 0, sCfrete: 0 });
  }, [processedLog]);

  const displayLogs = useMemo(() => {
    return [...processedLog];
  }, [processedLog]);

  const LogRow: React.FC<{ entry: CancelamentoLog }> = ({ entry }) => {
    return (
      <tr className="border-b border-slate-50 hover:bg-slate-50 transition-colors text-[10px]">
        <td className="py-4 px-4 font-black text-slate-900">{entry.mu}</td>
        <td className="py-4 px-4 font-bold text-slate-500">{entry.dataFat}</td>
        <td className="py-4 px-4 font-black">{entry.vendedor}</td>
        <td className="py-4 px-4 text-right font-bold text-slate-400">{formatCurrency(entry.totalPedido || 0)}</td>
        <td className="py-4 px-4 font-bold text-amber-500">{entry.dataDev}</td>
        <td className="py-4 px-4 text-right font-black text-slate-700">{formatCurrency(entry.precoTotal || 0)}</td>
        <td className="py-4 px-4 text-right font-bold text-orange-500">{formatCurrency(entry.margemSfrete || 0)}</td>
        <td className="py-4 px-4 text-right font-black text-red-600">{formatCurrency(entry.margemCfrete || 0)}</td>
        <td className="py-4 px-4 text-right">
          <span className="inline-flex px-2 py-0.5 bg-red-50 text-red-600 rounded-md font-black text-[8px] uppercase">Devolvido</span>
          <div className="mt-2 flex items-center gap-1 justify-end">
            <input type="text" placeholder="MU..." value={creditInputs[entry.mu] || ''} onChange={e => setCreditInputs(prev => ({ ...prev, [entry.mu]: e.target.value }))} className="w-16 text-[8px] font-black border rounded px-1 py-0.5 outline-none" />
            <button onClick={() => handleVincularCredito(entry.mu)} className="bg-amber-500 text-white rounded p-0.5"><Gift className="w-3 h-3"/></button>
          </div>
        </td>
      </tr>
    );
  };

  return (
    <div className="space-y-12 animate-in fade-in duration-500 pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-slate-100">
        <div className="space-y-2">
          <h2 className="text-5xl font-black text-slate-950 tracking-tighter">Devoluções</h2>
          <p className="text-[#E30613] font-bold uppercase text-[11px] tracking-[0.3em]">Auditoria de Reposições e Cadeias Logísticas</p>
        </div>
        <div className="flex gap-4">
          <button onClick={() => { if(confirm("Limpar log?")) setProcessedLog([]) }} className="px-6 py-5 bg-slate-100 text-slate-400 rounded-2xl font-black text-xs uppercase hover:bg-red-50 hover:text-red-500 transition-all">LIMPAR LOG</button>
          <label className="flex items-center gap-3 px-8 py-4 bg-[#E30613] text-white rounded-2xl font-black text-[10px] uppercase shadow-[0_10px_40px_-10px_rgba(227,6,19,0.5)] cursor-pointer hover:scale-105 active:scale-95 transition-all">
            <UploadCloud className="w-5 h-5" /> Importar Arquivo
            <input type="file" className="hidden" onChange={handleImportDevolvidos} accept=".xlsx, .xls" />
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
         <div className="bg-white border border-slate-200 rounded-[2.5rem] p-8 shadow-xl flex items-center justify-between">
            <div>
               <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Soma Margem Ded. s/ frete</p>
               <p className="text-3xl font-black text-orange-500">{formatCurrency(summary.sSfrete)}</p>
            </div>
            <TrendingDown className="w-8 h-8 text-orange-500" />
         </div>
         <div className="bg-white border border-slate-200 rounded-[2.5rem] p-8 shadow-xl flex items-center justify-between">
            <div>
               <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Soma Margem Ded. c/ frete</p>
               <p className="text-3xl font-black text-red-600">{formatCurrency(summary.sCfrete)}</p>
            </div>
            <TrendingDown className="w-8 h-8 text-red-600" />
         </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-[2rem] shadow-xl overflow-hidden">
        <div className="p-8 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
          <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest flex items-center gap-3">
            <Link2 className="w-6 h-6 text-[#E30613]" /> Histórico de Importação (Estornos)
          </h3>
          <p className="text-[10px] font-bold text-slate-400 uppercase">Valores calculados em Margem S/ Frete</p>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50/50">
              <tr className="text-[8px] font-black uppercase text-slate-400 border-b border-slate-100">
                <th className="py-4 px-4">Pedido</th>
                <th className="py-4 px-4">Faturado em</th>
                <th className="py-4 px-4">Id Vendedor</th>
                <th className="py-4 px-4 text-right">Total Pedido</th>
                <th className="py-4 px-4">Devolvido em</th>
                <th className="py-4 px-4 text-right">Preço total</th>
                <th className="py-4 px-4 text-right">Margem Ded. s/ frete</th>
                <th className="py-4 px-4 text-right">Margem Ded. c/ frete</th>
                <th className="py-4 px-4 text-right">Status</th>
              </tr>
            </thead>
            <tbody>
              {displayLogs.length === 0 ? (
                <tr><td colSpan={9} className="py-20 text-center text-[10px] font-black uppercase text-slate-300">Aguardando importação...</td></tr>
              ) : (
                displayLogs.map((entry) => <LogRow key={entry.mu} entry={entry} />)
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};