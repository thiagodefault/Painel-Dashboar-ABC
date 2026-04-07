
import React, { useState, useMemo, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { Pedido, MesConferencia } from '../types';
import { OrderTable } from '../components/OrderTable';
import { UploadCloud, FileUp, CheckCircle2, DatabaseBackup, Calendar, AlertCircle, FileSearch, ShieldCheck, RotateCcw, Link2, Search } from 'lucide-react';

interface ConferenciaPageProps {
  data: MesConferencia | null;
  onSetData: (newData: MesConferencia | null, multiMonthData?: Record<string, Pedido[]>) => void;
  onUpdatePedido: (id: string, updates: Partial<Pedido>) => void;
  onDeletePedido: (id: string) => void;
  onNavigateToAjustes: () => void;
  onNavigateToOcorrencias: () => void;
  config: any;
}

export const ConferenciaPage: React.FC<ConferenciaPageProps> = ({ 
  data, 
  onSetData, 
  onUpdatePedido, 
  onDeletePedido,
  onNavigateToAjustes,
  onNavigateToOcorrencias,
  config
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState(data?.mesReferencia || new Date().toISOString().slice(0, 7));

  useEffect(() => {
    if (data?.mesReferencia) {
      setSelectedMonth(data.mesReferencia);
    }
  }, [data?.mesReferencia]);

  const toNumber = (val: any): number => {
    if (val === null || val === undefined || val === '' || val === '-') return 0;
    if (typeof val === 'number') return val;
    let str = String(val).replace(/R\$/g, '').replace(/\s/g, '').trim();
    // Formato brasileiro com ambos separadores: 1.534,13 → ponto=milhar, vírgula=decimal
    if (str.includes(',') && str.includes('.')) {
      str = str.replace(/\./g, '').replace(',', '.');
    } else if (str.includes(',')) {
      // Só vírgula: 1534,13 → vírgula é decimal
      str = str.replace(',', '.');
    }
    // Só ponto ou sem separador: parseFloat trata corretamente (ex: 1534.13)
    const n = parseFloat(str);
    return isNaN(n) ? 0 : n;
  };


  const toPercent = (val: any): number => {
    let n = toNumber(val);
    if (Math.abs(n) > 0 && Math.abs(n) < 1) return n * 100;
    return n;
  };

  const parseTextDate = (str: string): string => {
    if (!str) return '';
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

  const excelDateToBR = (serial: any): string => {
    if (!serial) return '';
    if (typeof serial === 'string') return parseTextDate(serial);
    try {
      const date = new Date(Math.round((serial - 25569) * 86400 * 1000));
      if (isNaN(date.getTime())) return parseTextDate(String(serial));
      return date.toLocaleDateString('pt-BR');
    } catch {
      return parseTextDate(String(serial));
    }
  };

  const extractYearMonth = (dateStr: string): string | null => {
    const parts = dateStr.split('/');
    if (parts.length === 3) {
      return `${parts[2]}-${parts[1]}`; 
    }
    return null;
  };

  const getActualKey = (firstRow: any, targets: string[]): string => {
    const keys = Object.keys(firstRow);
    for (const target of targets) {
      const normalizedTarget = target.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
      const found = keys.find(k => {
        const normalizedK = k.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
        return normalizedK === normalizedTarget || normalizedK.includes(normalizedTarget);
      });
      if (found) return found;
    }
    return targets[0];
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setError(null);
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const bstr = e.target?.result;
        const workbook = XLSX.read(bstr, { type: 'binary' });
        const rows = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], { defval: "" }) as any[];

        if (rows.length === 0) throw new Error("Planilha vazia");

        const firstRow = rows[0];
        const K = {
          MU: getActualKey(firstRow, ["Nº Pedido MU", "Pedido MU", "MU", "Pedido"]),
          DATA: getActualKey(firstRow, ["Faturado em", "Data Faturamento", "Data", "Data Pedido"]),
          VENDEDOR: getActualKey(firstRow, ["Vendedor", "Nome Vendedor"]),
          TOTAL_RESUMO: getActualKey(firstRow, ["Total Pedido (R$)", "Total Pedido", "Valor do pedido", "Total"]),
          PRECO_PRODUTO: getActualKey(firstRow, ["Preço total (R$)", "Preço total", "Preço to", "Preco total"]),
          CANAL: getActualKey(firstRow, ["Canal Venda", "Canal", "Tipo Venda"]),
          MARGEM: getActualKey(firstRow, ["Margem líq. c/ frete", "Margem", "Margem R$", "Margem Contribuicao"]),
          MARGEM_PCT: getActualKey(firstRow, ["Margem produto c/frete (%)", "Margem prod. c/frete", "Margem %"]),
          FRETE_ITEM: getActualKey(firstRow, ["Custo Fr", "Custo Frete", "Frete Item", "Custo Logistico"]),
          STATUS: getActualKey(firstRow, ["Status Pedido", "Situação", "Status"]),
          ROYALTIES: getActualKey(firstRow, ["Royalties", "Valor Royalties", "Taxa Franquia"]),
          TAXA_FIN: getActualKey(firstRow, ["Taxa Financ", "Custo Fin", "Taxa Fin"])
        };

        const currentMUs: Record<string, Pedido> = {};
        if (data?.pedidos) {
          data.pedidos.forEach(p => { 
            // Limpamos o canal se ele for "antigo" para forçar a nova lógica de mix
            currentMUs[p.id] = p; 
          });
        }

        let duplicateCount = 0;
        let overrideCount = 0;
        let finalMonth = selectedMonth;

        // 1. AGRUPAMENTO POR MU
        const groups: Record<string, any[]> = {};
        let lastMUInGrouping = '';
        
        rows.forEach(r => {
           let muRaw = r[K.MU] ? String(r[K.MU]).trim() : '';
           const isTotalRow = muRaw.toUpperCase().includes("TOTAL");
           if (isTotalRow) return;

           if (muRaw) {
              const muMatch = muRaw.match(/\d+/);
              lastMUInGrouping = muMatch ? muMatch[0] : muRaw;
           }
           
           if (lastMUInGrouping) {
              if (!groups[lastMUInGrouping]) groups[lastMUInGrouping] = [];
              groups[lastMUInGrouping].push(r);
           }
        });

        const newInThisSession = new Set<string>();

        // 2. PROCESSAMENTO DE CADA BLOCO MU
        for (const [muID, muRows] of Object.entries(groups)) {
           const firstRowGroup = muRows[0];
           const dateStr = excelDateToBR(firstRowGroup[K.DATA]);
           
           if (finalMonth === selectedMonth) {
              const monthKey = extractYearMonth(dateStr);
              if (monthKey) finalMonth = monthKey;
           }
           
           // Valor Total do Pedido (Fonte: Coluna F - Total Pedido (R$))
           const totalPedidoF = toNumber(firstRowGroup[K.TOTAL_RESUMO]);
           
           // Acumuladores de Bloco
           let sumK_Franquia = 0;
           let sumK_Televendas = 0;
           let sumMargem = 0;
           let sumFrete = 0;
           let sumRoyalties = 0;
           let sumTaxaFin = 0;
           let isCancelado = false;
           let isDevolvido = false;
           const channelsFound = new Set<string>();

           muRows.forEach((r, idx) => {
              // Pegamos o canal de forma mais bruta para evitar falhas de mapeamento
              const canalRaw = String(r[K.CANAL] || "").toUpperCase().trim();
              const valK = toNumber(r[K.PRECO_PRODUTO]);
              const statusStr = String(r[K.STATUS] || "").toUpperCase();
              
              const isSummaryRow = muRows.length > 1 && idx === 0 && valK === 0;

              // Detecção de Canal mais robusta
              if (canalRaw.includes("TELEVENDA")) {
                 sumK_Televendas += valK;
                 channelsFound.add("TELEVENDAS");
              } else {
                 // Se não for Televendas e a linha tiver conteúdo (Preço total > 0 ou for a única linha), assume Franquia
                 if (valK > 0 || muRows.length === 1) {
                    sumK_Franquia += valK;
                    channelsFound.add("FRANQUIA");
                 }
              }
              
              if (!isSummaryRow) {
                sumMargem += toNumber(r[K.MARGEM]);
                sumFrete += toNumber(r[K.FRETE_ITEM]);
                sumRoyalties += toNumber(r[K.ROYALTIES]);
                sumTaxaFin += toNumber(r[K.TAXA_FIN]);
              }
              
              if (statusStr.includes("CANCEL") || statusStr.includes("ESTORN")) isCancelado = true;
              if (statusStr.includes("DEVOL") || statusStr.includes("TROCA")) isDevolvido = true;
           });

           // CÁLCULO DE RATEIO PROPORCIONAL
           const totalKSum = sumK_Franquia + sumK_Televendas;
           let finalTotalFranquia = 0;
           let finalTotalTelevendas = 0;

           if (totalKSum > 0) {
              const pctFranquia = sumK_Franquia / totalKSum;
              finalTotalFranquia = totalPedidoF * pctFranquia;
              finalTotalTelevendas = totalPedidoF - finalTotalFranquia;
           } else {
              if (channelsFound.has("TELEVENDAS") && !channelsFound.has("FRANQUIA")) {
                 finalTotalTelevendas = totalPedidoF;
              } else {
                 finalTotalFranquia = totalPedidoF;
              }
           }

           // Se encontramos ambos os canais no bloco de itens, o status DEVE ser misto
           let canalDisplay = "FRANQUIA";
           if (channelsFound.has("FRANQUIA") && channelsFound.has("TELEVENDAS")) {
              canalDisplay = "FRANQUIA / TELEVENDAS";
           } else if (channelsFound.has("TELEVENDAS")) {
              canalDisplay = "TELEVENDAS";
           }

           const newPedido: Pedido = {
              id: muID,
              data: dateStr,
              canal: canalDisplay,
              vendedor: String(firstRowGroup[K.VENDEDOR] || "").trim(),
              total: totalPedidoF,
              totalFranquia: finalTotalFranquia,
              totalTelevendas: finalTotalTelevendas,
              frete: sumFrete,
              margemInicial: sumMargem,
              margemOriginal: sumMargem,
              margemOriginalPct: toPercent(firstRowGroup[K.MARGEM_PCT]),
              credito: 0,
              debito: 0,
              qtdCobrancasFrete: 0,
              isOcorrencia: false,
              isCancelado,
              isDevolvido,
              margemDeduzidaCancelamento: isCancelado ? sumMargem : 0,
              margemDeduzidaDevolucao: isDevolvido ? sumMargem : 0,
              margemAjustada: sumMargem,
              confirmado: false,
              isDivergente: false,
              royaltiesCobrados: sumRoyalties,
              taxaFinanceiraCobrada: sumTaxaFin
           };

           if (!currentMUs[muID]) {
              currentMUs[muID] = newPedido;
              newInThisSession.add(muID);
           } else if (!newInThisSession.has(muID)) {
              overrideCount++;
              const existing = currentMUs[muID];
              currentMUs[muID] = {
                ...newPedido,
                credito: existing.credito || 0,
                debito: existing.debito || 0,
                creditoMontagens: existing.creditoMontagens || 0,
                debitoMontagens: existing.debitoMontagens || 0,
                isOcorrencia: existing.isOcorrencia || false
              };
              newInThisSession.add(muID);
           }
        }

        const mergedPedidos = Object.values(currentMUs);
        if (mergedPedidos.length === 0) throw new Error("Nenhum dado válido encontrado.");

        onSetData({ 
          mesReferencia: data?.mesReferencia || finalMonth, 
          pedidos: mergedPedidos,
          ajustesExtras: data?.ajustesExtras || []
        });

        setSelectedMonth(data?.mesReferencia || finalMonth);
        if (overrideCount > 0) alert(`Aviso: ${overrideCount} pedidos já estavam no sistema e foram sobrescritos com sucesso pelos novos valores da planilha.`);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Erro na importação.");
      } finally {
        setLoading(false);
        if (event.target) event.target.value = "";
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleComparisonUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !data) return;

    setLoading(true);
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const bstr = e.target?.result;
        const workbook = XLSX.read(bstr, { type: 'binary' });
        const rows = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], { defval: "" }) as any[];

        const firstRow = rows[0];
        const keyMU = getActualKey(firstRow, ["Nº Pedido MU", "Pedido MU", "MU", "Pedido"]);
        const keyTotal = getActualKey(firstRow, ["Total Pedido (R$)", "Total Pedido", "Valor Total"]);

        const updatedPedidos = [...data.pedidos];
        let discrepancies = 0;

        rows.forEach(r => {
          const mu = String(r[keyMU] || "").trim();
          if (!mu) return;
          const valorApoio = toNumber(r[keyTotal]);

          const index = updatedPedidos.findIndex(p => p.id === mu);
          if (index !== -1) {
            const originalTotal = updatedPedidos[index].total;
            if (Math.abs(originalTotal - valorApoio) > 0.05) {
              updatedPedidos[index].isDivergente = true;
              updatedPedidos[index].valorApoio = valorApoio;
              discrepancies++;
            } else {
              updatedPedidos[index].isDivergente = false;
            }
          }
        });

        onSetData({ ...data, pedidos: updatedPedidos });
        alert(`Validação: ${discrepancies} divergências de valores encontradas.`);
      } catch (err) {
        alert("Erro ao cruzar planilhas.");
      } finally {
        setLoading(false);
        if (event.target) event.target.value = "";
      }
    };
    reader.readAsBinaryString(file);
  };

  const summary = useMemo(() => {
    if (!data || data.pedidos.length === 0) return { total: 0, margem: 0, pct: 0, divergentes: 0 };
    const total = data.pedidos.reduce((acc, curr) => acc + (curr.isOcorrencia ? 0 : curr.total), 0);
    const margem = data.pedidos.reduce((acc, curr) => acc + curr.margemAjustada, 0);
    const pct = total > 0 ? (margem / total) * 100 : 0;
    const divergentes = data.pedidos.filter(p => p.isDivergente).length;
    return { total, margem, pct, divergentes };
  }, [data]);

  const formatCurrency = (value: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

  return (
    <div className="space-y-12 max-w-[1400px] mx-auto animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-slate-100">
        <div className="flex flex-col gap-2">
          <h2 className="text-5xl font-black text-slate-950 tracking-tighter">Vendas Base</h2>
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-[#E30613] font-bold uppercase text-[11px] tracking-[0.3em]">Auditoria e Conciliação:</p>
            <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-4 py-2 shadow-sm group">
               <Calendar className="w-4 h-4 text-[#E30613]" />
               <input 
                 type="month" 
                 value={selectedMonth} 
                 onChange={(e) => setSelectedMonth(e.target.value)} 
                 className="bg-transparent text-xs font-black uppercase text-slate-700 outline-none cursor-pointer" 
               />
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          {data && (
            <>
              <button onClick={onNavigateToAjustes} className="flex items-center gap-4 px-10 py-5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl shadow-xl transition-all active:scale-95 font-black text-sm uppercase tracking-wider">
                <CheckCircle2 className="w-5 h-5" /> VALIDAR MÊS
              </button>
            </>
          )}
          <label className="flex items-center gap-4 px-10 py-5 bg-[#E30613] hover:bg-red-700 text-white rounded-2xl cursor-pointer shadow-2xl active:scale-95 font-black text-sm uppercase tracking-wider">
            <UploadCloud className="w-5 h-5" />
            <span>Importar Arquivo</span>
            <input type="file" className="hidden" accept=".xlsx, .xls" onChange={handleFileUpload} />
          </label>
        </div>
      </div>

      {error && (
        <div className="p-10 bg-red-50 border-2 border-red-200 rounded-[2.5rem] flex items-center gap-6 text-[#E30613] animate-bounce">
          <AlertCircle className="w-10 h-10" />
          <div className="flex-1">
            <h3 className="text-xl font-black uppercase">Erro na Importação</h3>
            <p className="text-sm font-bold opacity-80">{error}</p>
          </div>
          <button onClick={() => setError(null)} className="px-6 py-3 bg-red-600 text-white rounded-xl font-black text-xs uppercase">Fechar</button>
        </div>
      )}

      {data && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 animate-in fade-in slide-in-from-top-4 duration-500">
          <div className="bg-[#0A1121] rounded-[2.5rem] p-8 text-white shadow-2xl">
            <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">Faturamento Líquido</span>
            <p className="text-3xl font-black tracking-tighter">{formatCurrency(summary.total)}</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-[2.5rem] p-8 shadow-xl shadow-slate-100">
            <span className="text-[9px] font-black uppercase tracking-widest text-slate-500">Margem R$ Auditada</span>
            <p className="text-3xl font-black tracking-tighter text-slate-900">{formatCurrency(summary.margem)}</p>
          </div>
          {summary.divergentes > 0 ? (
            <div className="bg-red-50 border border-red-100 rounded-[2.5rem] p-8 shadow-xl">
              <span className="text-[9px] font-black uppercase tracking-widest text-red-400">Divergências de Valor</span>
              <p className="text-3xl font-black tracking-tighter text-[#E30613]">{summary.divergentes}</p>
            </div>
          ) : (
            <div className="bg-emerald-50 border border-emerald-100 rounded-[2.5rem] p-8 shadow-xl">
              <span className="text-[9px] font-black uppercase tracking-widest text-emerald-400">Integridade de Dados</span>
              <p className="text-3xl font-black tracking-tighter text-emerald-600 flex items-center gap-2">
                 <ShieldCheck className="w-8 h-8" /> 100% OK
              </p>
            </div>
          )}
          <div className="bg-slate-50 border border-slate-200 rounded-[2.5rem] p-8 flex flex-col justify-center items-center text-center">
             <DatabaseBackup className="w-8 h-8 text-slate-300 mb-2" />
             <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Registros no Mês</p>
             <p className="text-lg font-black text-slate-600">{data.pedidos.filter(p => !p.vendedor.includes('BACKLOG')).length}</p>
          </div>
        </div>
      )}
      
      {!data ? (
        <div className="bg-white border-2 border-dashed border-slate-200 rounded-[4rem] py-64 flex flex-col items-center justify-center text-slate-300">
          <FileSearch className="w-24 h-24 mb-10 opacity-20" />
          <p className="text-3xl font-black text-slate-800 tracking-tight text-center">Conciliação de Vendas</p>
          <p className="text-slate-400 font-medium mt-2 italic text-center max-w-lg px-8">Suba a Planilha Oficial. O sistema identificará duplicatas e estornos automáticos.</p>
        </div>
      ) : (
        <div className="animate-in fade-in slide-in-from-bottom-6 duration-700">
          <OrderTable 
            data={data.pedidos.filter(p => p.vendedor !== 'SISTEMA (BACKLOG)')} 
            onUpdatePedido={onUpdatePedido} 
            onDeletePedido={onDeletePedido} 
          />
        </div>
      )}
    </div>
  );
};
