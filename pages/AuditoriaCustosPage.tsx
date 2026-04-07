
import React, { useState } from 'react';
import { HistoricoConsolidado, AppConfig, AuditItem } from '../types';
import { ScanBarcode, UploadCloud, Truck, DollarSign, Calculator, AlertTriangle, CheckCircle2, Split, Plus, Trash2, X, Save, Crown, HelpCircle, Eye, Search } from 'lucide-react';
import { financeEngine } from '../services/financeEngine';
import * as XLSX from 'xlsx';

interface AuditoriaCustosPageProps {
  history: HistoricoConsolidado;
  config: AppConfig;
}


// -- Constantes removidas -- agora vêm do AppConfig (Configurações)


// PAYMENT_RATES removido — agora vem de config.custosFinanceiros (Configurações)

const DEFAULT_ROYALTY_RATE = 3.0;

// --- HELPER FUNCTIONS ---

const toNumber = (val: any): number => {
  if (val === null || val === undefined || val === '' || val === '-') return 0;
  if (typeof val === 'number') return val;
  const clean = String(val).replace(/[R$\s]/g, '').replace(/\./g, '').replace(',', '.').trim();
  const parsed = parseFloat(clean);
  return isNaN(parsed) ? 0 : parsed;
};

const toPercent = (val: any): number => {
  let n = toNumber(val);
  // Se vier 0.3, converte para 30. Se vier 30, mantem 30.
  if (Math.abs(n) > 0 && Math.abs(n) <= 1) return n * 100;
  return n;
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

const calculateFreight2026 = (
  weight: number,
  type: 'LOJA' | 'CLIENTE' | 'CLIENTE_VIP',
  config: AppConfig
): number => {
  if (weight <= 0) return 0;

  if (type === 'LOJA') {
    const faixas = config.freteLojaFaixas || [];
    const faixa = faixas.find(f => weight <= f.maxKg);
    if (faixa) return faixa.valor;
    return weight * ((config.freteLojaAcimaTon ?? 204.00) / 1000);
  } else if (type === 'CLIENTE_VIP') {
    const vipMin = config.freteClienteVipMin ?? 203.99;
    const vipKg  = config.freteClienteVipKgRate ?? 0.407;
    if (weight <= 500) return vipMin;
    return weight * vipKg;
  } else {
    // CLIENTE padrão
    const minValue = config.freteClienteMin ?? 101.99;
    const kgRate   = config.freteClienteKgRate ?? 0.204;
    if (weight <= 500) return minValue;
    return weight * kgRate;
  }
};

const findMatchingRateKey = (realVal: number, total: number, rateMap: Record<string, number>): string | null => {
  if (total <= 0) return null;
  const pct = (realVal / total) * 100;
  const match = Object.entries(rateMap).find(([_, rate]) => Math.abs(rate - pct) < 0.03);
  return match ? match[0] : null;
};

const excelDateToBR = (serial: any): string => {
  if (!serial) return '';
  if (typeof serial === 'string') return serial;
  try {
    const date = new Date(Math.round((serial - 25569) * 86400 * 1000));
    if (isNaN(date.getTime())) return String(serial);
    return date.toLocaleDateString('pt-BR');
  } catch {
    return String(serial);
  }
};

const determineCategory = (marginPct: number): 'TELEVENDAS' | 'PROMO' | 'NORMAL' | 'OUTRO' => {
  if (Math.abs(marginPct - 8) < 1.5) return 'TELEVENDAS'; // ~8%
  if (Math.abs(marginPct - 20) < 2.5) return 'PROMO'; // ~20%
  if (Math.abs(marginPct - 30) < 5) return 'NORMAL'; // ~30%
  return 'OUTRO';
};

export const AuditoriaCustosPage: React.FC<AuditoriaCustosPageProps> = ({ config }) => {
  const [items, setItems] = useState<AuditItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [splitModal, setSplitModal] = useState<{ isOpen: boolean, itemId: string | null }>({ isOpen: false, itemId: null });
  const [detailsModal, setDetailsModal] = useState<{ isOpen: boolean, itemId: string | null }>({ isOpen: false, itemId: null });
  const [tempSplit, setTempSplit] = useState<{ method: string; value: number }[]>([]);

  const formatCurrency = (val: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

  const calculateFullItem = (base: Partial<AuditItem>): AuditItem => {
     const total = base.totalVenda || 0;
     const freteCob = base.freteCobrado || 0;
     const peso = base.peso || 0;
     const tipoEntrega = base.tipoEntrega || 'LOJA';
     const cat = base.categoria || 'OUTRO';
     
     // 1. Frete — usa motor centralizado date-aware
     const { custo: freteTeorico, faixa: faixaNome } = financeEngine.calculateFreightDateAware(peso, tipoEntrega, base.data || '', config);
     const diffFrete = freteCob - freteTeorico;
     
     // Split ABC (25% sobre o lucro de frete APENAS da parte de Televendas)
     let splitFreteABC = 0;
     const totalVenda = (base.totalFranquia || 0) + (base.totalTelevendas || 0) || total;
     if (diffFrete > 0 && base.totalTelevendas && base.totalTelevendas > 0) {
        const proporcaoTelevendas = base.totalTelevendas / totalVenda;
        splitFreteABC = (diffFrete * proporcaoTelevendas) * 0.25;
     }
     const saldoFreteFinal = diffFrete - splitFreteABC;

     // 2. Financeiro — usa tabela de Configurações
     const rateMap: Record<string, number> = {};
     (config.custosFinanceiros || []).forEach(c => { rateMap[c.id] = c.taxa; });

     let finTeorico = 0;
     let taxaMedia = 0;
     
     if (base.formaPagamentoSelecionada === 'MISTO' && base.splitDetails) {
        base.splitDetails.forEach(s => {
           const r = rateMap[s.method] || 0;
           finTeorico += s.value * (r / 100);
        });
        taxaMedia = total > 0 ? (finTeorico / total) * 100 : 0;
     } else if (base.formaPagamentoSelecionada) {
        const r = rateMap[base.formaPagamentoSelecionada] || 0;
        finTeorico = total * (r / 100);
        taxaMedia = r;
     }

     const diffFinanceiro = (base.taxaFinanceiraCobrada || 0) - finTeorico;

     // 3. Royalties — 3% APENAS sobre a parte da Franquia (Televendas isento)
     const vendaProdutoTotal = Math.max(0, total - freteCob);
     const proporcaoFranquia = totalVenda > 0 ? (base.totalFranquia || 0) / totalVenda : 1;
     const baseProdutoFranquia = vendaProdutoTotal * proporcaoFranquia;
     
     const royaltiesTeorico = baseProdutoFranquia * (DEFAULT_ROYALTY_RATE / 100);
     const diffRoyalties = (base.royaltiesCobrados || 0) - royaltiesTeorico;

     const margemPctAplicavel = cat === 'TELEVENDAS' ? 8.0 : (base.margemPlanilhaPct || 0);
     const receitaBaseProduto = vendaProdutoTotal * (margemPctAplicavel / 100);

     // 4. Resultado Líquido Calculado
     const resultadoLiq = receitaBaseProduto + saldoFreteFinal - finTeorico - royaltiesTeorico;
     
     // 5. Comparação com Planilha (Se existir margem R$ na planilha)
     const margemPlanilhaR$ = base.margemPlanilhaR$ || 0;
     const diffResultadoR$ = resultadoLiq - margemPlanilhaR$;
     // Se a planilha vier zerada, assumimos erro ou ignoramos? Vamos assumir que se vier > 0, comparamos.
     const diffResultadoPct = margemPlanilhaR$ !== 0 ? (diffResultadoR$ / margemPlanilhaR$) * 100 : 0;

     // Tolerância de 10 centavos
     const statusResultado = Math.abs(diffResultadoR$) < 0.10 ? 'ok' : 'erro';

     return {
        ...base,
        freteTeorico,
        diffFrete,
        splitFreteABC,
        statusFrete: diffFrete >= -0.05 ? 'ok' : 'prejuizo',
        custoFinanceiroTeorico: finTeorico,
        taxaTeoricaPct: taxaMedia,
        diffFinanceiro,
        statusFinanceiro: Math.abs(diffFinanceiro) < 0.05 ? 'ok' : 'divergente',
        royaltiesTeorico,
        diffRoyalties,
        receitaBaseProduto,
        saldoFreteFinal,
        resultadoLiquido: resultadoLiq,
        diffResultadoR$,
        diffResultadoPct,
        statusResultado
     } as AuditItem;
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const workbook = XLSX.read(bstr, { type: 'binary' });
        const rows = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], { defval: "" }) as any[];

        if (rows.length === 0) return;
        const first = rows[0];

        const kMU = getActualKey(first, ['Nº Pedido MU', 'Pedido MU', 'MU', 'Pedido', 'Nº']);
        const kData = getActualKey(first, ["Faturado em", "Data Faturamento", "Data", "Data Pedido"]);
        const kTotal = getActualKey(first, ['Total Pedido (R$)', 'Total Pedido', 'Valor Total', 'Venda', 'Total']);
        const kPeso = getActualKey(first, ['Peso Bruto', 'Peso', 'Kg']);
        const kFreteCob = getActualKey(first, ['Valor Frete', 'Frete', 'Frete Cobrado']);
        const kCustoFin = getActualKey(first, ['Custo Fin', 'Taxa Adm', 'Financeiro', 'Valor Taxa']);
        const kLiq = getActualKey(first, ['Valor Liquido', 'Liquido', 'Vlr Liq']);
        
        // Mapeamento Atualizado conforme solicitação
        const kMargemPct = getActualKey(first, ['Margem produto c/frete (%)', 'Margem %', 'Margem Percentual', 'Rentabilidade']);
        const kMargemAbs = getActualKey(first, ['Margem líq. c/ frete', 'Margem R$', 'Margem Contribuicao', 'Margem Bruta R$', 'Resultado']);
        const kRoyalties = getActualKey(first, ["Royalties", "Valor Royalties", "Taxa Franquia"]);
        const kTxFin = getActualKey(first, ["Taxa Financ", "Custo Fin", "Taxa Adm", "Financeiro"]);
        const kFranquia = getActualKey(first, ["Total Franquia", "Venda Franquia"]);
        const kTelevendas = getActualKey(first, ["Total Televendas", "Venda Televendas"]);

        const processedItems: AuditItem[] = [];
        const seenMUs = new Set<string>();

        rows.forEach((r, idx) => {
          const mu = String(r[kMU] || "").trim();
          if (!mu || mu.toUpperCase().includes('TOTAL')) return;
          if (seenMUs.has(mu)) return;
          seenMUs.add(mu);

          const totalVenda = toNumber(r[kTotal]);
          const peso = toNumber(r[kPeso]);
          const freteCobrado = toNumber(r[kFreteCob]);
          const margemPct = toPercent(r[kMargemPct]);
          const margemAbs = toNumber(r[kMargemAbs]);
          
          let custoFin = toNumber(r[kCustoFin]);
          if (custoFin === 0 && r[kLiq]) {
             const liq = toNumber(r[kLiq]);
             if (totalVenda > 0 && liq > 0) custoFin = totalVenda - liq;
          }

          const rateMapForDetect: Record<string, number> = {};
          (config.custosFinanceiros || []).forEach(c => { rateMapForDetect[c.id] = c.taxa; });
          const detectedKey = findMatchingRateKey(custoFin, totalVenda, rateMapForDetect);
          const defaultRateKey = detectedKey || '';
          
          const categoria = determineCategory(margemPct);

          const baseItem: Partial<AuditItem> = {
            id: crypto.randomUUID(),
            mu,
            vendedor: '---',
            totalVenda,
            peso,
            margemPlanilhaPct: margemPct,
            margemPlanilhaR$: margemAbs,
            categoria,
            custoFinanceiroPlanilha: custoFin,
            formaPagamentoSelecionada: defaultRateKey,
            freteCobrado,
            tipoEntrega: 'LOJA', 
            data: excelDateToBR(r[kData]),
            royaltiesCobrados: toNumber(r[kRoyalties]),
            taxaFinanceiraCobrada: toNumber(r[kTxFin]),
            totalFranquia: toNumber(r[kFranquia]),
            totalTelevendas: toNumber(r[kTelevendas]),
          };

          if (!baseItem.totalFranquia && !baseItem.totalTelevendas) {
            // Se não houver rateio na planilha, assume 100% franquia ou usa categoria detectada
            if (categoria === 'TELEVENDAS') baseItem.totalTelevendas = totalVenda;
            else baseItem.totalFranquia = totalVenda;
          }

          processedItems.push(calculateFullItem(baseItem));
        });

        setItems(processedItems);
      } catch (err) {
        alert("Erro ao ler planilha. Verifique o formato.");
      } finally {
        setLoading(false);
        e.target.value = '';
      }
    };
    reader.readAsBinaryString(file);
  };

  const updateItem = (id: string, changes: Partial<AuditItem>) => {
    setItems(prev => prev.map(item => {
      if (item.id !== id) return item;
      const merged = { ...item, ...changes };
      return calculateFullItem(merged);
    }));
  };

  const openSplitModal = (item: AuditItem) => {
     setTempSplit(item.splitDetails || [{ method: '', value: item.totalVenda }]);
     setSplitModal({ isOpen: true, itemId: item.id });
  };

  const saveSplit = () => {
     if (!splitModal.itemId) return;
     updateItem(splitModal.itemId, { splitDetails: tempSplit, formaPagamentoSelecionada: 'MISTO' });
     setSplitModal({ isOpen: false, itemId: null });
  };

  const addSplitRow = () => setTempSplit([...tempSplit, { method: '', value: 0 }]);
  const removeSplitRow = (idx: number) => setTempSplit(tempSplit.filter((_, i) => i !== idx));
  const updateSplitRow = (idx: number, field: keyof typeof tempSplit[0], val: any) => {
     const newSplit = [...tempSplit];
     // @ts-ignore
     newSplit[idx][field] = val;
     setTempSplit(newSplit);
  };

  const getDetailItem = () => items.find(i => i.id === detailsModal.itemId);

  return (
    <div className="space-y-12 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-slate-100">
        <div>
          <h2 className="text-5xl font-black text-slate-950 tracking-tighter">Calculadora de Conferência</h2>
          <div className="flex items-center gap-4 mt-2">
             <p className="text-[#E30613] font-black uppercase text-[10px] tracking-[0.3em]">Auditoria Volátil (Não salva no banco)</p>
          </div>
        </div>
        <label className="flex items-center gap-3 px-8 py-4 bg-[#E30613] text-white rounded-2xl font-black text-[10px] uppercase shadow-[0_10px_40px_-10px_rgba(227,6,19,0.5)] cursor-pointer hover:scale-105 active:scale-95 transition-all">
           <UploadCloud className="w-5 h-5" /> Importar Arquivo
           <input type="file" className="hidden" accept=".xlsx, .xls" onChange={handleFileUpload} />
        </label>
      </div>

      {items.length === 0 ? (
        <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-[3rem] py-32 text-center text-slate-300">
           <ScanBarcode className="w-20 h-20 mx-auto mb-6 opacity-20" />
           <p className="font-black uppercase text-sm tracking-widest text-slate-400">Nenhum dado carregado.</p>
           <p className="text-xs font-medium text-slate-400 mt-2 max-w-md mx-auto">
             Importe a planilha para auditar: Televendas (8%), Promoções (20%), Cheio (30%), Royalties e Fretes 2026.
           </p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-4 items-center justify-between">
             <div className="flex gap-4">
                <div className="bg-emerald-50 px-4 py-2 rounded-xl border border-emerald-100 flex items-center gap-2">
                   <div className="w-3 h-3 rounded-full bg-emerald-500"></div>
                   <span className="text-[10px] font-black uppercase text-emerald-700">Verde: Cálculo Correto</span>
                </div>
                <div className="bg-red-50 px-4 py-2 rounded-xl border border-red-100 flex items-center gap-2">
                   <div className="w-3 h-3 rounded-full bg-[#E30613]"></div>
                   <span className="text-[10px] font-black uppercase text-red-700">Vermelho: Valor Divergente</span>
                </div>
             </div>
             <p className="text-[10px] font-bold text-slate-400 uppercase">Total Linhas: {items.length}</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-[2.5rem] shadow-2xl overflow-hidden min-h-[500px]">
             <div className="overflow-x-auto pb-32">
                <table className="w-full text-left border-collapse">
                   <thead>
                      <tr className="bg-[#0A1121] text-slate-400 text-[9px] font-black uppercase tracking-widest">
                         <th className="px-4 py-4 sticky left-0 bg-[#0A1121] z-10 border-r border-slate-700">MU / Categoria</th>
                         <th className="px-4 py-4 text-right">Produto (s/Frete)</th>
                         <th className="px-4 py-4 text-center border-l border-slate-700">Entrega</th>
                         <th className="px-4 py-4 text-right">Frete Cob.</th>
                         <th className="px-4 py-4 text-right">Frete Custo</th>
                         <th className="px-4 py-4 text-right">Dif. Frete</th>
                         <th className="px-4 py-4 text-right border-l border-slate-700 text-amber-500" title="Split ABC (25% do lucro frete televendas)">Part. ABC</th>
                         <th className="px-4 py-4 text-center border-l border-slate-700 min-w-[140px]">Pagamento</th>
                         <th className="px-4 py-4 text-right">Custo Fin. (Cob. | Teo.)</th>
                         <th className="px-4 py-4 text-right">Royalties (Cob. | Teo.)</th>
                         <th className="px-4 py-4 text-right bg-slate-800 text-white border-l border-slate-700 cursor-pointer" title="Clique no item para ver memória de cálculo">Resultado Calc.</th>
                         <th className="px-4 py-4 text-right bg-slate-800 text-white">Diferença R$</th>
                         <th className="px-4 py-4 text-right bg-slate-800 text-white">Diferença %</th>
                      </tr>
                   </thead>
                   <tbody className="divide-y divide-slate-100">
                      {items.map(item => {
                         let colorFrete = 'text-slate-300';
                         if (Math.abs(item.diffFrete) < 0.05) colorFrete = 'text-emerald-600 bg-emerald-50/50';
                         else if (item.diffFrete > 0) colorFrete = 'text-blue-600 bg-blue-50/50 font-black'; 
                         else colorFrete = 'text-[#E30613] bg-red-50/50 font-black'; 

                         const vendaProduto = Math.max(0, item.totalVenda - item.freteCobrado);
                         const isTelevendas = item.categoria === 'TELEVENDAS';

                         // Cor Resultado Final
                         const resultColor = item.statusResultado === 'ok' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600 animate-pulse';

                         return (
                            <tr key={item.id} className="hover:bg-slate-50 transition-colors text-[10px]">
                               <td className="px-4 py-3 font-black text-slate-900 sticky left-0 bg-white border-r border-slate-100">
                                  <div>{item.mu}</div>
                                  <div className={`mt-1 text-[8px] px-1.5 py-0.5 rounded w-fit uppercase ${isTelevendas ? 'bg-purple-100 text-purple-700' : 'bg-slate-100 text-slate-500'}`}>
                                     {item.categoria} ({item.margemPlanilhaPct.toFixed(1)}%)
                                  </div>
                               </td>
                               <td className="px-4 py-3 text-right font-bold text-slate-600">
                                 {formatCurrency(vendaProduto)}
                                 <div className="text-[8px] text-slate-400 font-normal">Total: {formatCurrency(item.totalVenda)}</div>
                               </td>
                               
                               <td className="px-4 py-3 text-center border-l border-slate-100">
                                  <div className="flex flex-col gap-1">
                                    <span className="text-[8px] font-bold text-slate-400">{item.peso}kg</span>
                                    <select 
                                      className="bg-slate-100 rounded-lg px-2 py-1 text-[8px] font-black uppercase outline-none w-full"
                                      value={item.tipoEntrega}
                                      onChange={(e) => updateItem(item.id, { tipoEntrega: e.target.value as any })}
                                    >
                                       <option value="LOJA">Loja</option>
                                       <option value="CLIENTE">Cliente</option>
                                    </select>
                                  </div>
                               </td>
                               <td className="px-4 py-3 text-right font-bold text-slate-600">{formatCurrency(item.freteCobrado)}</td>
                               <td className="px-4 py-3 text-right text-slate-400">{formatCurrency(item.freteTeorico)}</td>
                               <td className={`px-4 py-3 text-right ${colorFrete}`} title={item.diffFrete < 0 ? "Vermelho = Loja Pagou Frete (Subsídio)" : "Azul = Lucro no Frete"}>
                                  {formatCurrency(item.diffFrete)}
                               </td>
                               <td className="px-4 py-3 text-right border-l border-slate-100 text-amber-600 font-bold bg-amber-50/20">
                                  {item.splitFreteABC > 0 ? `-${formatCurrency(item.splitFreteABC)}` : '-'}
                               </td>

                               <td className="px-4 py-3 text-center border-l border-slate-100">
                                  <div className="flex gap-2 items-center">
                                     <select 
                                       className={`rounded-lg px-1 py-1 text-[8px] font-black uppercase outline-none w-full cursor-pointer transition-colors ${item.formaPagamentoSelecionada ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-400'}`}
                                       value={item.formaPagamentoSelecionada}
                                       onChange={(e) => updateItem(item.id, { formaPagamentoSelecionada: e.target.value })}
                                     >
                                         <option value="">Selecione...</option>
                                         <option value="MISTO">🔀 MISTO (PIX + Cartão)</option>
                                         {(config.custosFinanceiros || []).map(cf => (
                                            <option key={cf.id} value={cf.id}>[{cf.grupo}] {cf.nome} ({cf.taxa}%)</option>
                                         ))}
                                     </select>
                                     {item.formaPagamentoSelecionada === 'MISTO' && (
                                        <button onClick={() => openSplitModal(item)} className="p-1 bg-purple-100 text-purple-600 rounded">
                                           <Split className="w-3 h-3" />
                                        </button>
                                     )}
                                  </div>
                               </td>
                               <td className={`px-4 py-3 text-right font-bold ${item.diffFinanceiro > 0.05 ? 'text-[#E30613]' : 'text-slate-600'}`}>
                                 <div className="flex flex-col items-end">
                                    <span>{formatCurrency(item.taxaFinanceiraCobrada || 0)}</span>
                                    <span className="text-[8px] opacity-50">Teo: {formatCurrency(item.custoFinanceiroTeorico)}</span>
                                 </div>
                               </td>
                               <td className={`px-4 py-3 text-right font-bold ${item.diffRoyalties && item.diffRoyalties > 0.05 ? 'text-[#E30613]' : 'text-slate-600'}`}>
                                  <div className="flex flex-col items-end">
                                    <span>{formatCurrency(item.royaltiesCobrados || 0)}</span>
                                    <span className="text-[8px] opacity-50">Teo: {formatCurrency(item.royaltiesTeorico)}</span>
                                  </div>
                               </td>

                               {/* CLICKABLE CALCULATION RESULT */}
                               <td 
                                  onClick={() => setDetailsModal({ isOpen: true, itemId: item.id })}
                                  className={`px-4 py-3 text-right font-black text-xs border-l border-slate-700 cursor-pointer hover:scale-105 transition-transform ${resultColor}`}
                               >
                                  <div className="flex items-center justify-end gap-2">
                                     {formatCurrency(item.resultadoLiquido)}
                                     <Search className="w-3 h-3 opacity-50" />
                                  </div>
                               </td>

                               <td className={`px-4 py-3 text-right font-bold ${item.statusResultado === 'ok' ? 'text-slate-300' : 'text-[#E30613]'}`}>
                                  {formatCurrency(item.diffResultadoR$)}
                               </td>
                               <td className={`px-4 py-3 text-right font-bold ${item.statusResultado === 'ok' ? 'text-slate-300' : 'text-[#E30613]'}`}>
                                  {item.diffResultadoPct.toFixed(2)}%
                               </td>
                            </tr>
                         );
                      })}
                   </tbody>
                </table>
             </div>
          </div>
        </div>
      )}

      {/* MODAL DE COMPOSIÇÃO DE PAGAMENTO */}
      {splitModal.isOpen && splitModal.itemId && (
         <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-slate-950/80 backdrop-blur-md animate-in fade-in">
            <div className="bg-white rounded-[2rem] shadow-2xl max-w-lg w-full p-8 border border-slate-200">
               <div className="flex justify-between items-center mb-6">
                  <h3 className="text-xl font-black text-slate-900 uppercase">Composição de Pagamento</h3>
                  <button onClick={() => setSplitModal({ isOpen: false, itemId: null })}><X className="w-6 h-6 text-slate-400" /></button>
               </div>
               
               <div className="bg-slate-50 p-4 rounded-xl mb-4 flex justify-between items-center">
                  <span className="text-xs font-bold text-slate-500 uppercase">Total do Pedido</span>
                  <span className="text-lg font-black text-slate-900">
                     {formatCurrency(items.find(i => i.id === splitModal.itemId)?.totalVenda || 0)}
                  </span>
               </div>

               <div className="space-y-3 mb-6 max-h-[300px] overflow-y-auto">
                  {tempSplit.map((split, idx) => (
                     <div key={idx} className="flex gap-2 items-center">
                        <select 
                           value={split.method} 
                           onChange={e => updateSplitRow(idx, 'method', e.target.value)}
                           className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold outline-none uppercase"
                        >
                           <option value="">Selecione...</option>
                           {(config.custosFinanceiros || []).map(cf => (
                              <option key={cf.id} value={cf.id}>[{cf.grupo}] {cf.nome} ({cf.taxa}%)</option>
                           ))}
                        </select>
                        <input 
                           type="number" 
                           value={split.value} 
                           onChange={e => updateSplitRow(idx, 'value', parseFloat(e.target.value))}
                           className="w-28 bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-black outline-none text-right"
                        />
                        <button onClick={() => removeSplitRow(idx)} className="p-2 text-slate-300 hover:text-red-500"><Trash2 className="w-4 h-4" /></button>
                     </div>
                  ))}
                  <button onClick={addSplitRow} className="w-full py-2 border-2 border-dashed border-slate-200 rounded-xl text-slate-400 font-bold text-[10px] uppercase hover:bg-slate-50 flex items-center justify-center gap-2">
                     <Plus className="w-3 h-3" /> Adicionar Parcela
                  </button>
               </div>

               <div className="flex justify-between items-center px-4 py-3 bg-slate-100 rounded-xl mb-6">
                  <span className="text-xs font-bold text-slate-500 uppercase">Total Composto</span>
                  <span className={`text-sm font-black ${Math.abs((items.find(i => i.id === splitModal.itemId)?.totalVenda || 0) - tempSplit.reduce((a,b)=>a+b.value,0)) < 0.05 ? 'text-emerald-600' : 'text-red-500'}`}>
                     {formatCurrency(tempSplit.reduce((a, b) => a + (b.value || 0), 0))}
                  </span>
               </div>

               <button onClick={saveSplit} className="w-full py-4 bg-purple-600 hover:bg-purple-700 text-white rounded-xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2">
                  <Save className="w-4 h-4" /> Salvar Composição
               </button>
            </div>
         </div>
      )}

      {/* NOVO MODAL: MEMÓRIA DE CÁLCULO DETALHADA */}
      {detailsModal.isOpen && detailsModal.itemId && getDetailItem() && (
         <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-slate-950/90 backdrop-blur-lg animate-in fade-in">
            <div className="bg-[#0A1121] text-white rounded-[2.5rem] shadow-2xl max-w-2xl w-full p-10 border border-slate-800 relative overflow-hidden">
               {/* Background Glow */}
               <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
               
               <div className="flex justify-between items-start mb-8 relative z-10">
                  <div>
                     <p className="text-[#E30613] font-black uppercase text-[10px] tracking-[0.3em] mb-2">Memória de Cálculo</p>
                     <h3 className="text-3xl font-black tracking-tighter">Pedido MU {getDetailItem()?.mu}</h3>
                     <div className="flex gap-2 mt-2">
                        <span className="px-2 py-1 bg-slate-800 rounded text-[9px] font-bold uppercase">{getDetailItem()?.categoria}</span>
                        <span className="px-2 py-1 bg-slate-800 rounded text-[9px] font-bold uppercase">{getDetailItem()?.tipoEntrega}</span>
                     </div>
                  </div>
                  <button onClick={() => setDetailsModal({ isOpen: false, itemId: null })} className="bg-slate-800 hover:bg-slate-700 p-2 rounded-full transition-colors"><X className="w-6 h-6" /></button>
               </div>

               <div className="space-y-6 relative z-10">
                  {/* SEÇÃO 1: PRODUTO */}
                  <div className="bg-slate-900/50 p-6 rounded-2xl border border-slate-800">
                     <div className="flex justify-between items-center mb-3">
                        <span className="text-xs font-black uppercase text-slate-400">1. Base Produto (Margem % Aplicada)</span>
                        <span className="text-emerald-400 font-black">{formatCurrency(getDetailItem()!.receitaBaseProduto)}</span>
                     </div>
                     <div className="flex justify-between text-[10px] text-slate-500">
                        <span>Venda Líq. (Sem Frete): {formatCurrency(getDetailItem()!.totalVenda - getDetailItem()!.freteCobrado)}</span>
                        <span>Margem: {getDetailItem()!.categoria === 'TELEVENDAS' ? '8%' : getDetailItem()!.margemPlanilhaPct.toFixed(1)+'%'}</span>
                     </div>
                  </div>

                  {/* SEÇÃO 2: FRETE DETALHADO */}
                  <div className="bg-slate-900/50 p-6 rounded-2xl border border-slate-800">
                     <div className="flex justify-between items-center mb-3">
                        <span className="text-xs font-black uppercase text-slate-400">2. Resultado Frete (Cobrado - Custo)</span>
                        <span className={getDetailItem()!.saldoFreteFinal >= 0 ? 'text-blue-400 font-black' : 'text-red-400 font-black'}>
                           {getDetailItem()!.saldoFreteFinal >= 0 ? '+' : ''}{formatCurrency(getDetailItem()!.saldoFreteFinal)}
                        </span>
                     </div>
                     <div className="grid grid-cols-2 gap-4 text-[10px] text-slate-500 mt-2">
                        <div>
                           <p className="uppercase font-bold text-slate-400">Cálculo Custo ({getDetailItem()!.tipoEntrega}):</p>
                           <p>Peso: {getDetailItem()!.peso}kg</p>
                           <p>Tabela: {formatCurrency(getDetailItem()!.freteTeorico)}</p>
                        </div>
                        <div className="text-right">
                           <p className="uppercase font-bold text-slate-400">Cobrança:</p>
                           <p>Cobrado Cliente: {formatCurrency(getDetailItem()!.freteCobrado)}</p>
                           <p>Diferença Bruta: {formatCurrency(getDetailItem()!.diffFrete)}</p>
                           {getDetailItem()!.splitFreteABC > 0 && <p className="text-amber-500">Split ABC (25%): -{formatCurrency(getDetailItem()!.splitFreteABC)}</p>}
                        </div>
                     </div>
                     {getDetailItem()!.diffFrete < 0 && (
                        <p className="text-[9px] text-[#E30613] mt-2 italic">* Valor em vermelho indica custo absorvido pela loja (Subsídio de frete).</p>
                     )}
                  </div>

                  {/* SEÇÃO 3: DEDUÇÕES */}
                  <div className="grid grid-cols-2 gap-4">
                     <div className="bg-slate-900/50 p-6 rounded-2xl border border-slate-800">
                        <div className="flex justify-between items-center mb-1">
                           <span className="text-[10px] font-black uppercase text-slate-400">3. Financeiro</span>
                           <span className="text-red-400 font-black">-{formatCurrency(getDetailItem()!.custoFinanceiroTeorico)}</span>
                        </div>
                        <p className="text-[9px] text-slate-500">Taxa Média: {getDetailItem()!.taxaTeoricaPct.toFixed(2)}%</p>
                     </div>
                     <div className="bg-slate-900/50 p-6 rounded-2xl border border-slate-800">
                        <div className="flex justify-between items-center mb-1">
                           <span className="text-[10px] font-black uppercase text-slate-400">4. Royalties</span>
                           <span className="text-red-400 font-black">-{formatCurrency(getDetailItem()!.royaltiesTeorico)}</span>
                        </div>
                        <p className="text-[9px] text-slate-500">{getDetailItem()!.categoria === 'TELEVENDAS' ? 'Isento (Televendas)' : '3% sobre Produto'}</p>
                     </div>
                  </div>
               </div>

               <div className="mt-8 pt-8 border-t border-slate-800 flex justify-between items-end relative z-10">
                  <div>
                     <p className="text-[10px] uppercase text-slate-500 font-bold mb-1">Comparativo Final</p>
                     <div className="flex gap-4">
                        <div className="text-left">
                           <p className="text-[9px] text-slate-400">CALCULADO</p>
                           <p className="text-2xl font-black text-white">{formatCurrency(getDetailItem()!.resultadoLiquido)}</p>
                        </div>
                        <div className="text-left opacity-50">
                           <p className="text-[9px] text-slate-400">PLANILHA ("Margem líq. c/ frete")</p>
                           <p className="text-xl font-black text-white">{formatCurrency(getDetailItem()!.margemPlanilhaR$)}</p>
                        </div>
                     </div>
                  </div>
                  <div className={`px-6 py-3 rounded-xl font-black uppercase text-sm ${getDetailItem()!.statusResultado === 'ok' ? 'bg-emerald-500 text-white' : 'bg-[#E30613] text-white'}`}>
                     {getDetailItem()!.statusResultado === 'ok' ? 'Valores Batem' : 'Divergência'}
                  </div>
               </div>
            </div>
         </div>
      )}
    </div>
  );
};
