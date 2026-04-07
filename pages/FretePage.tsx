import React, { useState, useMemo, useEffect } from 'react';
import { 
  Truck, 
  FileUp, 
  RefreshCw,
  TrendingDown,
  TrendingUp,
  Search,
  Layers,
  History,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Share2,
  UploadCloud
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { MesConferencia, HistoricoConsolidado, Pedido } from '../types';
import { financeEngine } from '../services/financeEngine';

interface FretePageProps {
  data: MesConferencia | null;
  onSetData: (newData: MesConferencia | null) => void;
  history: HistoricoConsolidado;
}

const toNum = (val: any): number => {
  if (val === null || val === undefined || val === '') return 0;
  if (typeof val === 'number') return val;
  const clean = String(val).replace(/[R$\s]/g, '').replace(',', '.');
  const parsed = parseFloat(clean);
  return isNaN(parsed) ? 0 : parsed;
};

type FreteLogEntry = {
  mu: string;
  custoCobrado: number;
  custoReal: number;       // custo acumulado total
  divergencia: number;     // cobrado - custoReal (positivo = ganho, negativo = vazamento)
  status: string;          // 'corrente' | 'historico' | 'desconhecido' | 'parcial_2'
  jaEntregue: boolean;     // o pedido já estava com freteConsumido = true na 2ª importação
  pesoReal?: number;
  modalidade?: string;
  erroFaixaDetalhe?: string;
  vazamentoFrete?: number;
  lucroLiquido?: number;
  saldoPedidoLogistico?: number;
};

export const FretePage: React.FC<FretePageProps> = ({ data, onSetData, history }) => {
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  
  const [processedLog, setProcessedLog] = useState<FreteLogEntry[]>(() => {
    const saved = localStorage.getItem('abc_fretes_log_v3');
    return saved ? JSON.parse(saved) : [];
  });

  useEffect(() => {
    localStorage.setItem('abc_fretes_log_v3', JSON.stringify(processedLog));
  }, [processedLog]);

  const getActualKey = (firstRow: any, targets: string[]): string => {
    const keys = Object.keys(firstRow);
    for (const target of targets) {
      const normalizedTarget = target.toLowerCase().replace(/[^a-z0-9]/g, '');
      const found = keys.find(k => {
        const normalizedK = k.toLowerCase().replace(/[^a-z0-9]/g, '');
        return normalizedK === normalizedTarget || normalizedK.includes(normalizedTarget);
      });
      if (found) return found;
    }
    return targets[0];
  };

  const handleTrocaModalidade = (mu: string, novaModalidade: string) => {
    if (!data) return;
    
    const newPedidos = data.pedidos.map(p => {
       if (p.id === mu || p.idPedidoMestre === mu) {
          const updated = { ...p, modalidadeManual: novaModalidade };
          updated.margemAjustada = financeEngine.calculateMargemFinal(updated);
          return updated;
       }
       return p;
    });
    
    onSetData({ ...data, pedidos: newPedidos });
    
    setProcessedLog(prev => prev.map(l => {
       if (l.mu === mu) {
          const updatedPedido = newPedidos.find(p => p.id === mu);
          if (!updatedPedido) return l;
          
          const isTelevendas = updatedPedido.canal?.toUpperCase().includes('TELEVENDAS');
          const custoReal = toNum(updatedPedido.custoFreteAcumulado ?? updatedPedido.custoTotalLogistico);
          const cobrado = toNum(updatedPedido.frete);
          const divergencia = custoReal - cobrado;
          let lucroLogistico = divergencia < -0.10 ? Math.abs(divergencia) : 0;
          let vazamentoLogistico = divergencia > 0.10 ? divergencia : 0;
          const saldoPlanilha = updatedPedido.saldoPedidoLogistico || 0;
          const pctRepasse = isTelevendas ? (updatedPedido.isCadastroInconsistente ? 0.5 : 0.75) : 1.0;
          const impactoLiquido = (lucroLogistico * pctRepasse) - vazamentoLogistico + saldoPlanilha;

          return {
             ...l,
             modalidade: novaModalidade,
             erroFaixaDetalhe: updatedPedido.erroFaixaDetalhe,
             vazamentoFrete: updatedPedido.vazamentoFrete || 0,
             lucroLiquido: impactoLiquido
          };
       }
       return l;
    }));
  };

  const handleToggleInconsistencia = (mu: string) => {
    if (!data) return;
    const newPedidos = data.pedidos.map(p => {
       if (p.id === mu) {
          const updated = { ...p, isCadastroInconsistente: !p.isCadastroInconsistente };
          updated.margemAjustada = financeEngine.calculateMargemFinal(updated);
          return updated;
       }
       return p;
    });
    onSetData({ ...data, pedidos: newPedidos });
    
    // Atualiza o log local
    setProcessedLog(prev => prev.map(l => {
        if (l.mu === mu) {
            const p = newPedidos.find(p => p.id === mu);
            if (!p) return l;
            const isTelevendas = p.canal?.toUpperCase().includes('TELEVENDAS');
            const divergencia = (p.custoFreteAcumulado || 0) - (p.frete || 0);
            let lucroLogistico = divergencia < -0.10 ? Math.abs(divergencia) : 0;
            let vazamentoLogistico = divergencia > 0.10 ? divergencia : 0;
            const pctRepasse = isTelevendas ? (p.isCadastroInconsistente ? 0.5 : 0.75) : 1.0;
            const impactoLiquido = (lucroLogistico * pctRepasse) - vazamentoLogistico + (p.saldoPedidoLogistico || 0);
            
            return { ...l, lucroLiquido: impactoLiquido };
        }
        return l;
    }));
  };

  const handleImportLogistica = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !data) return;

    setLoading(true);
    const reader = new FileReader();

    reader.onload = async (e) => {
      try {
        const bstr = e.target?.result;
        const workbook = XLSX.read(bstr, { type: 'binary' });
        const sheetName = workbook.SheetNames[0];
        const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { defval: '' }) as any[];

        const newPedidos = [...data.pedidos];
        const log: FreteLogEntry[] = [];

        const firstRow = rows[0];
        
        const keyMU           = getActualKey(firstRow, ['Pedido MU', 'Nº Pedido MU', 'MU']);
        const keyPeso         = getActualKey(firstRow, ['Peso']);
        const keyCustoTotal   = getActualKey(firstRow, ['Custo Total', 'Custo Logistico']);
        const keyCredMontagem = getActualKey(firstRow, ['Crédito Montagens', 'Credito Montagens']);
        const keyDebMontagem  = getActualKey(firstRow, ['Débito Montagens', 'Debito Montagens']);
        const keySaldo        = getActualKey(firstRow, ['Saldo Pedido', 'Saldo']);

        const autodetectModalidade = (peso: number, custo: number) => {
          return custo >= 96.22 ? 'Entrega no Cliente' : 'Entrega em Loja';
        };

        const aggregatedRows = new Map<string, any>();
        rows.forEach(row => {
          const rawMU = String(row[keyMU] || '').trim();
          if (!rawMU || rawMU.toLowerCase().includes('total') || rawMU === '0') return;
          const muMatch = rawMU.match(/\d+/);
          const mu = muMatch ? muMatch[0] : rawMU;
          
          const current = aggregatedRows.get(mu) || { 
            mu, 
            peso: 0, 
            custo: 0, 
            credMontagem: 0, 
            debMontagem: 0, 
            saldo: 0, 
            rowsCount: 0 
          };
          
          current.peso += parseFloat(String(row[keyPeso] || 0).replace(',', '.')) || 0;
          current.custo += parseFloat(String(row[keyCustoTotal] || 0).replace(',', '.')) || 0;
          current.credMontagem += parseFloat(String(row[keyCredMontagem] || 0).replace(',', '.')) || 0;
          current.debMontagem += parseFloat(String(row[keyDebMontagem] || 0).replace(',', '.')) || 0;
          current.saldo += parseFloat(String(row[keySaldo] || 0).replace(',', '.')) || 0;
          current.rowsCount += 1;
          
          aggregatedRows.set(mu, current);
        });

        aggregatedRows.forEach((agg) => {
          const { mu, peso, custo: custoNovo, credMontagem, debMontagem, saldo: saldoPlanilha, rowsCount } = agg;

          const index = newPedidos.findIndex(p => p.id === mu);

          if (index !== -1) {
            const pedido = newPedidos[index];
            const jaEntregue = !!pedido.freteConsumido;
            
            const custoCobrado = pedido.frete || 0; 
            const custoAcumulado = (pedido.custoFreteAcumulado || 0) + custoNovo;
            const divergencia = custoAcumulado - custoCobrado; 
            const modalidade = autodetectModalidade(peso, custoNovo);
            
            let lucroLogistico = 0;
            let vazamentoLogistico = 0;

            if (divergencia < -0.10) {
               lucroLogistico = Math.abs(divergencia); 
            } else if (divergencia > 0.10) {
               vazamentoLogistico = divergencia; 
            }

            newPedidos[index] = {
              ...pedido,
              pesoReal: (pedido.pesoReal || 0) + peso,
              custoTotalLogistico: custoNovo,
              custoFreteAcumulado: custoAcumulado,
              creditoMontagens: (pedido.creditoMontagens || 0) + credMontagem + (jaEntregue ? 0 : lucroLogistico),
              debitoMontagens: (pedido.debitoMontagens || 0) + debMontagem,
              saldoPedidoLogistico: (pedido.saldoPedidoLogistico || 0) + saldoPlanilha,
              statusEntrega: 'entregue',
              freteConsumido: true,
              isDivergente: jaEntregue && custoNovo > 1.0, 
            };

            newPedidos[index].margemAjustada = financeEngine.calculateMargemFinal(newPedidos[index]);

            const isTelevendas = pedido.canal?.toUpperCase().includes('TELEVENDAS');
            const pctRepasse = isTelevendas ? (pedido.isCadastroInconsistente ? 0.5 : 0.75) : 1.0;
            const impactoLiquido = (lucroLogistico * pctRepasse) - vazamentoLogistico + saldoPlanilha;

            log.push({
              mu,
              custoCobrado,
              custoReal: custoAcumulado,
              divergencia,
              status: rowsCount > 1 ? 'parcial_2' : (jaEntregue ? 'parcial_2' : 'corrente'),
              jaEntregue: jaEntregue && custoNovo > 1.0,
              pesoReal: newPedidos[index].pesoReal,
              modalidade,
              erroFaixaDetalhe: newPedidos[index].erroFaixaDetalhe,
              vazamentoFrete: vazamentoLogistico,
              lucroLiquido: impactoLiquido,
              saldoPedidoLogistico: newPedidos[index].saldoPedidoLogistico
            });

          } else {
            let historicoCobrado = 0;
            let achouNoHistorico = false;

            if (history?.meses) {
              history.meses.forEach(mes => mes.pedidos.forEach(p => {
                if (p.id === mu) {
                  achouNoHistorico = true;
                  historicoCobrado = p.frete || 0;
                }
              }));
            }

            const divergencia = custoNovo - historicoCobrado;
            const modalidade = autodetectModalidade(peso, custoNovo);
            let lucroLogistico = 0;
            let vazamentoLogistico = 0;

            if (divergencia < -0.10) {
               lucroLogistico = Math.abs(divergencia);
            } else if (divergencia > 0.10) {
               vazamentoLogistico = divergencia;
            }

            log.push({
              mu,
              custoCobrado: historicoCobrado,
              custoReal: custoNovo,
              divergencia,
              status: achouNoHistorico ? 'historico' : 'desconhecido',
              jaEntregue: false,
              pesoReal: peso,
              modalidade,
              vazamentoFrete: vazamentoLogistico,
              lucroLiquido: (lucroLogistico - vazamentoLogistico) + saldoPlanilha,
              saldoPedidoLogistico: saldoPlanilha
            });
          }
        });

        onSetData({ ...data, pedidos: newPedidos, freteLogs: [...(data.freteLogs || []), ...log] });
        setProcessedLog(prev => {
          const base = [...prev];
          log.forEach(entry => {
            const existing = base.findIndex(l => l.mu === entry.mu);
            if (existing !== -1) {
              base[existing] = entry; 
            } else {
              base.push(entry);
            }
          });
          return base;
        });

      } catch (err) {
        console.error(err);
        alert('Erro ao processar planilha de logística. Verifique o formato.');
      } finally {
        setLoading(false);
        if (event.target) event.target.value = '';
      }
    };
    reader.readAsBinaryString(file);
  };

  const formatCurrency = (val: number) => 
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

  const stats = useMemo(() => {
    let custoTotal = 0;
    let vazamentoTotal = 0;
    let saldoPositivo = 0;
    let alertas = 0;

    processedLog.forEach(l => {
      custoTotal += l.custoReal;
      vazamentoTotal += (l.vazamentoFrete || 0);
      if (l.divergencia < -0.02 || (l.saldoPedidoLogistico || 0) > 0.01) {
         saldoPositivo += Math.abs(Math.min(0, l.divergencia)) + (l.saldoPedidoLogistico || 0);
      }
      if (l.jaEntregue) alertas++;
    });

    return { custoTotal, vazamentoTotal, saldoPositivo, alertas, items: processedLog.length };
  }, [processedLog]);

  const filteredLogs = processedLog.filter(l => l.mu.includes(searchTerm));

  const statusLabel = (l: FreteLogEntry) => {
    if (l.status === 'parcial_2') return { label: 'Frete Parcial 2/2', color: 'bg-orange-50 text-orange-600' };
    if (l.status === 'corrente')  return { label: 'Mês Atual',         color: 'bg-blue-50 text-blue-600' };
    if (l.status === 'historico') return { label: 'Histórico',         color: 'bg-amber-50 text-amber-600' };
    return { label: 'Desconhecida', color: 'bg-slate-100 text-slate-500' };
  };

  return (
    <div className="space-y-12 animate-in fade-in duration-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-slate-100">
        <div>
          <h2 className="text-5xl font-black text-slate-950 tracking-tighter uppercase leading-none">Gestão de Fretes</h2>
          <div className="flex items-center gap-4 mt-2">
             <p className="text-[#E30613] font-bold uppercase text-[11px] tracking-[0.3em]">Auditoria Logística e Vinculação</p>
          </div>
        </div>
        
        <div className="flex gap-4">
          <button onClick={() => { if(confirm('Limpar log de importação?')) setProcessedLog([]) }} className="px-6 py-5 bg-slate-100 text-slate-400 rounded-2xl font-black text-xs uppercase hover:bg-red-50 hover:text-red-500 transition-all">LIMPAR LOG</button>
          
          <label className="flex items-center gap-3 px-8 py-4 bg-[#E30613] text-white rounded-2xl font-black text-[10px] uppercase shadow-[0_10px_40px_-10px_rgba(227,6,19,0.5)] cursor-pointer hover:scale-105 active:scale-95 transition-all">
            <UploadCloud className="w-5 h-5" /> Importar Arquivo
            <input type="file" className="hidden" accept=".xlsx, .xls" onChange={handleImportLogistica} />
          </label>
        </div>
      </div>

      {/* CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white border border-slate-200 rounded-[2.5rem] p-8 shadow-xl flex flex-col justify-center relative overflow-hidden">
          <div className="absolute top-0 right-0 p-8 opacity-5"><Layers className="w-32 h-32" /></div>
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 z-10">MUs Lidos</p>
          <p className="text-4xl font-black text-slate-900 z-10">{stats.items}</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-[2.5rem] p-8 shadow-xl">
          <div className="flex items-center gap-4 mb-4">
            <div className="p-3 bg-blue-50 rounded-2xl"><Truck className="w-6 h-6 text-blue-600" /></div>
            <span className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-500">Custo Logístico Real</span>
          </div>
          <p className="text-3xl font-black text-slate-900">{formatCurrency(stats.custoTotal)}</p>
        </div>

        <div className={`rounded-[2.5rem] p-8 shadow-2xl ${stats.vazamentoTotal > 0 ? 'bg-[#E30613] text-white' : 'bg-emerald-50 border border-emerald-100'}`}>
          <div className="flex items-center gap-4 mb-4">
            <div className={`p-3 rounded-2xl ${stats.vazamentoTotal > 0 ? 'bg-white/10' : 'bg-emerald-100'}`}>
              <TrendingDown className={`w-6 h-6 ${stats.vazamentoTotal > 0 ? 'text-white' : 'text-emerald-600'}`} />
            </div>
            <span className={`text-[10px] font-black uppercase tracking-[0.3em] ${stats.vazamentoTotal > 0 ? 'text-red-200' : 'text-emerald-700'}`}>
              Vazamento Total
            </span>
          </div>
          <p className={`text-3xl font-black tracking-tighter ${stats.vazamentoTotal > 0 ? 'text-white' : 'text-emerald-600'}`}>
            {formatCurrency(stats.vazamentoTotal)}
          </p>
        </div>

        <div className={`rounded-[2.5rem] p-8 shadow-xl border ${stats.saldoPositivo > 0 ? 'bg-emerald-50 border-emerald-100' : 'bg-slate-50 border-slate-200'}`}>
          <div className="flex items-center gap-4 mb-4">
            <div className={`p-3 rounded-2xl ${stats.saldoPositivo > 0 ? 'bg-emerald-100' : 'bg-slate-100'}`}>
              <TrendingUp className={`w-6 h-6 ${stats.saldoPositivo > 0 ? 'text-emerald-600' : 'text-slate-400'}`} />
            </div>
            <span className={`text-[10px] font-black uppercase tracking-[0.3em] ${stats.saldoPositivo > 0 ? 'text-emerald-700' : 'text-slate-400'}`}>
              Saldo Positivo Frete
            </span>
          </div>
          <p className={`text-3xl font-black tracking-tighter ${stats.saldoPositivo > 0 ? 'text-emerald-700' : 'text-slate-300'}`}>
            + {formatCurrency(stats.saldoPositivo)}
          </p>
          {stats.alertas > 0 && (
            <p className="text-[9px] font-black text-orange-500 uppercase mt-2">
              ⚠ {stats.alertas} pedido{stats.alertas > 1 ? 's' : ''} com frete parcial
            </p>
          )}
        </div>
      </div>

      {/* TABELA */}
      <div className="bg-white border border-slate-200 rounded-[3rem] shadow-xl overflow-hidden p-10">
        <div className="flex flex-col md:flex-row justify-between items-center mb-8 gap-4">
            <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest flex items-center gap-2">
                 <History className="w-5 h-5 text-[#E30613]" /> Tabela de Auditoria Logística
            </h3>
            <div className="relative max-w-sm w-full">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input 
                type="text" 
                placeholder="Pesquisar MU na tabela..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-12 pr-6 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-[11px] font-bold outline-none"
              />
            </div>
        </div>

        {filteredLogs.length === 0 ? (
            <div className="py-20 flex flex-col items-center justify-center text-slate-300">
                <Truck className="w-16 h-16 mb-4 opacity-10" />
                <p className="font-black uppercase text-xs tracking-widest">Nenhuma planilha lida ainda.</p>
            </div>
        ) : (
            <div className="overflow-x-auto pr-2 pb-2 max-h-[600px] overflow-y-auto">
                <table className="w-full min-w-[1000px] text-left border-collapse">
                   <thead className="sticky top-0 bg-white shadow-[0_4px_6px_-2px_rgba(0,0,0,0.05)] z-10">
                       <tr className="border-b border-slate-100 text-[10px] font-black uppercase text-slate-400">
                          <th className="py-4 px-4 w-28">MU</th>
                          <th className="py-4 px-4 text-left">Status do Pedido</th>
                          <th className="py-4 px-4 text-right">CUSTO ABC</th>
                          <th className="py-4 px-4 text-right">COBRADO CLIENTE</th>
                          <th className="py-4 px-4 text-right">Divergência</th>
                          <th className="py-4 px-4 text-right">Saldo Logístico</th>
                          <th className="py-4 px-4 text-right">Impacto Margem</th>
                          <th className="py-4 px-4 text-center w-20">Aviso</th>
                       </tr>
                   </thead>
                   <tbody>
                      {filteredLogs.map((l, i) => {
                         const st = statusLabel(l);
                         const isVazamento = l.divergencia > 0.10;
                         const isGanho = l.divergencia < -0.10;
                         const isNeutro = !isVazamento && !isGanho;

                        return (
                          <tr key={i} className={`border-b border-slate-50 hover:bg-slate-50 transition-colors ${l.erroFaixaDetalhe ? 'bg-red-50/50' : l.jaEntregue ? 'bg-orange-50/30' : isVazamento ? 'bg-red-50/30' : isGanho ? 'bg-emerald-50/40' : ''}`}>
                             <td className="py-4 px-4 font-black text-sm text-slate-900">{l.mu}</td>
                             <td className="py-4 px-4">
                                <span className={`px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest flex w-max items-center ${st.color}`}>
                                   {st.label}
                                </span>
                                {l.modalidade && (
                                    <div className="flex flex-col gap-1 mt-1.5">
                                       <select
                                          className="px-2 py-1 rounded bg-white text-[8px] font-black uppercase text-slate-500 border border-slate-200 shadow-sm outline-none cursor-pointer hover:border-blue-400 transition-colors"
                                          value={l.modalidade}
                                          onChange={e => handleTrocaModalidade(l.mu, e.target.value)}
                                       >
                                          <option value="Entrega em Loja">Entrega em Loja</option>
                                          <option value="Entrega no Cliente">Entrega no Cliente</option>
                                       </select>
                                       
                                       {data?.pedidos.find(p => p.id === l.mu)?.canal?.toUpperCase().includes('TELEVENDAS') && (
                                          <div className="flex items-center gap-2">
                                             <button 
                                                onClick={() => handleToggleInconsistencia(l.mu)}
                                                className={`px-2 py-0.5 rounded text-[7px] font-black uppercase transition-all ${data.pedidos.find(p => p.id === l.mu)?.isCadastroInconsistente ? 'bg-red-100 text-red-600 border border-red-200' : 'bg-emerald-100 text-emerald-600 border border-emerald-200'}`}
                                             >
                                                {data.pedidos.find(p => p.id === l.mu)?.isCadastroInconsistente ? 'Cadastro Inconsistente' : 'Cadastro OK'}
                                             </button>
                                             <span className="text-[7px] font-bold text-slate-400 uppercase tracking-tighter">Regra 75/25</span>
                                          </div>
                                       )}
                                    </div>
                                 )}
                             </td>
                             <td className="py-4 px-4 text-right font-bold text-slate-500">{formatCurrency(l.custoReal)}</td>
                             <td className="py-4 px-4 text-right font-black text-slate-800">
                                {formatCurrency(l.custoCobrado)}
                                {l.pesoReal ? <span className="block text-[9px] text-slate-400 mt-0.5 uppercase tracking-wider">{l.pesoReal} kg</span> : null}
                             </td>
                             <td className={`py-4 px-4 text-right font-black ${l.divergencia < -0.10 ? 'text-emerald-600' : l.divergencia > 0.10 ? 'text-[#E30613]' : 'text-slate-400'}`}>
                                {l.divergencia < -0.10 ? `+ ${formatCurrency(Math.abs(l.divergencia))}` : formatCurrency(l.divergencia)}
                                {Math.abs(l.divergencia) > 0.10 && (
                                   <span className="block text-[7px] text-[#E30613] font-black uppercase mt-1 flex items-center justify-end gap-1">
                                      <AlertTriangle className="w-2 h-2" /> DIVERGÊNCIA
                                   </span>
                                )}
                             </td>
                             <td className="py-4 px-4 text-right font-black text-blue-600">
                                {formatCurrency(l.saldoPedidoLogistico || 0)}
                             </td>
                             <td className={`py-4 px-4 text-right font-black border-l border-slate-100 ${l.lucroLiquido && l.lucroLiquido > 0 ? 'text-emerald-600' : l.lucroLiquido && l.lucroLiquido < 0 ? 'text-[#E30613]' : 'text-slate-400'}`}>
                                {formatCurrency(l.lucroLiquido || 0)}
                                {data?.pedidos.find(p => p.id === l.mu)?.canal?.toUpperCase().includes('TELEVENDAS') && l.divergencia < -0.10 && (
                                   <span className="block text-[7px] text-slate-400 uppercase tracking-tight mt-0.5">
                                      - {data.pedidos.find(p => p.id === l.mu)?.isCadastroInconsistente ? '50%' : '25%'} Retenção ABC
                                   </span>
                                )}
                             </td>
                             <td className="py-4 px-4 text-center">
                                {l.erroFaixaDetalhe ? (
                                   <div className="flex flex-col items-center gap-1 group relative cursor-help">
                                      <div className="bg-[#E30613] text-white p-1.5 rounded-full shadow-md animate-pulse">
                                         <AlertCircle className="w-4 h-4" />
                                      </div>
                                      <span className="text-[8px] font-black text-[#E30613] uppercase">Erro Tabela</span>
                                      <div className="absolute bottom-full right-0 mb-2 hidden group-hover:block w-56 bg-[#E30613] text-white text-[10px] p-3 rounded-xl shadow-2xl z-50 text-center pointer-events-none">
                                        <p className="font-black text-white mb-1">COBRANÇA INDEVIDA</p>
                                        <p className="font-medium text-white">{l.erroFaixaDetalhe}</p>
                                        <p className="font-black text-red-200 mt-2">Valor impactou o Vazamento Logístico.</p>
                                      </div>
                                   </div>
                                ) : l.jaEntregue ? (
                                   <div className="flex flex-col items-center gap-1 group relative cursor-help">
                                     <div className="bg-orange-500 text-white p-1.5 rounded-full shadow-md animate-pulse">
                                        <AlertTriangle className="w-4 h-4" />
                                     </div>
                                     <span className="text-[8px] font-black text-orange-500 uppercase">Cobrança Duplicada</span>
                                     <div className="absolute bottom-full right-0 mb-2 hidden group-hover:block w-56 bg-slate-900 text-white text-[10px] p-4 rounded-xl shadow-2xl z-50 text-left pointer-events-none border border-orange-500/50">
                                         <p className="font-black text-orange-400 mb-1 uppercase tracking-widest border-b border-slate-700 pb-2">MU Já Processado Antes</p>
                                         <div className="flex justify-between font-medium text-slate-300 mt-2"><span>Total Cobrado:</span> <span>{formatCurrency(l.custoCobrado)}</span></div>
                                         <div className="flex justify-between font-medium text-slate-300 mt-1"><span>Custo Acumulado:</span> <span>{formatCurrency(l.custoReal)}</span></div>
                                         <div className="flex justify-between font-black text-orange-400 mt-2 pt-2 border-t border-slate-700"><span>Prejuízo/Vazamento:</span> <span>{formatCurrency(Math.abs(l.divergencia))}</span></div>
                                     </div>
                                   </div>
                                ) : isVazamento ? (
                                   <div className="flex flex-col items-center gap-1 group relative cursor-help">
                                      <div className="bg-[#E30613] text-white p-1.5 rounded-full shadow-md animate-pulse">
                                         <AlertCircle className="w-4 h-4" />
                                      </div>
                                      <span className="text-[8px] font-black text-[#E30613] uppercase">Vazamento</span>
                                      <div className="absolute bottom-full right-0 mb-2 hidden group-hover:block w-56 bg-[#E30613] text-white text-[10px] p-4 rounded-xl shadow-2xl z-50 text-left pointer-events-none border border-red-500">
                                         <p className="font-black text-white mb-2 tracking-widest border-b border-red-400 pb-2">ALERTA VAZAMENTO</p>
                                         <div className="flex justify-between font-medium text-red-100 mt-2"><span>Cobrado (Cliente):</span> <span>{formatCurrency(l.custoCobrado)}</span></div>
                                         <div className="flex justify-between font-medium text-red-100 mt-1"><span>(-) Custo Real ABC:</span> <span>{formatCurrency(l.custoReal)}</span></div>
                                         <div className="flex justify-between font-black text-white mt-2 pt-2 border-t border-red-400"><span>Prejuízo Loja:</span> <span>{formatCurrency(Math.abs(l.divergencia))}</span></div>
                                       </div>
                                   </div>
                                ) : isGanho ? (
                                   <div className="flex flex-col items-center gap-1 group relative cursor-help">
                                      {data?.pedidos.find(p => p.id === l.mu)?.canal?.toUpperCase().includes('TELEVENDAS') ? (
                                         <>
                                            <div className="bg-blue-500 text-white p-1.5 rounded-full shadow-md">
                                               <Share2 className="w-4 h-4" />
                                            </div>
                                            <span className="text-[8px] font-black text-blue-600 uppercase">Partilha ABC</span>
                                            <div className="absolute bottom-full right-0 mb-2 hidden group-hover:block w-56 bg-slate-900 text-white text-[10px] p-3 rounded-xl shadow-2xl z-50 text-center pointer-events-none">
                                              <p className="font-black text-blue-400 mb-1 tracking-widest">REGRA TELEVENDAS</p>
                                              <p className="font-medium text-slate-300">Lucro Bruto: {formatCurrency(Math.abs(l.divergencia))}</p>
                                              <p className="font-black text-emerald-400">Seu Ganho: {formatCurrency((l.lucroLiquido || 0) - (l.saldoPedidoLogistico || 0))}</p>
                                              <p className="font-medium text-red-400 mt-1">Retido ABC: {formatCurrency(Math.abs(l.divergencia) - ((l.lucroLiquido || 0) - (l.saldoPedidoLogistico || 0)))}</p>
                                              <p className="text-[8px] text-slate-500 mt-2 italic border-t border-slate-800 pt-2">Rateio aplicado conforme status do cadastro (75/25 ou 50/50)</p>
                                            </div>
                                         </>
                                      ) : (
                                         <>
                                            <div className="bg-emerald-500 text-white p-1.5 rounded-full shadow-md">
                                               <TrendingUp className="w-4 h-4" />
                                            </div>
                                            <span className="text-[8px] font-black text-emerald-600 uppercase">Ganho Frete</span>
                                         </>
                                      )}
                                   </div>
                                ) : (
                                   <div className="flex flex-col items-center gap-1">
                                      <div className="bg-emerald-100 text-emerald-600 p-1.5 rounded-full">
                                         <CheckCircle2 className="w-4 h-4" />
                                      </div>
                                      <span className="text-[8px] font-black text-emerald-600 uppercase">OK</span>
                                   </div>
                                )}
                             </td>
                          </tr>
                        );
                      })}
                   </tbody>
                </table>
            </div>
        )}
      </div>
    </div>
  );
};
