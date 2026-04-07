
import React, { useState, useMemo } from 'react';
import { Plus, Minus, Trash2, Link as LinkIcon, Database, CheckCircle2, Info, TrendingUp, TrendingDown, Scale } from 'lucide-react';
import { MesConferencia, AjusteExtra } from '../types';

interface AjustesVariosPageProps {
  data: MesConferencia | null;
  onSetData: (newData: MesConferencia | null) => void;
}

export const AjustesVariosPage: React.FC<AjustesVariosPageProps> = ({ data, onSetData }) => {
  const [showForm, setShowForm] = useState(false);
  const [newAjuste, setNewAjuste] = useState<Partial<AjusteExtra>>({
    descricao: '',
    valor: 0,
    tipo: 'credito',
    pedidoMU: ''
  });

  const handleAddAjuste = (e: React.FormEvent) => {
    e.preventDefault();
    if (!data || !newAjuste.descricao || !newAjuste.valor) return;

    const ajuste: AjusteExtra = {
      id: crypto.randomUUID(),
      descricao: newAjuste.descricao,
      valor: newAjuste.valor,
      tipo: newAjuste.tipo as 'credito' | 'debito',
      pedidoMU: newAjuste.pedidoMU,
      data: new Date().toLocaleDateString('pt-BR')
    };

    // Se houver MU, já tenta aplicar diretamente no pedido se ele existir
    const newPedidos = [...data.pedidos];
    if (ajuste.pedidoMU) {
      const idx = newPedidos.findIndex(p => p.id === ajuste.pedidoMU);
      if (idx !== -1) {
        if (ajuste.tipo === 'credito') newPedidos[idx].credito += ajuste.valor;
        else newPedidos[idx].debito += ajuste.valor;
        newPedidos[idx].margemAjustada = newPedidos[idx].margemOriginal + newPedidos[idx].credito - newPedidos[idx].debito;
      }
    }

    onSetData({
      ...data,
      pedidos: newPedidos,
      ajustesExtras: [...(data.ajustesExtras || []), ajuste]
    });

    setShowForm(false);
    setNewAjuste({ descricao: '', valor: 0, tipo: 'credito', pedidoMU: '' });
  };

  const deleteAjuste = (id: string) => {
    if (!data) return;
    const a = data.ajustesExtras.find(x => x.id === id);
    const newExtras = data.ajustesExtras.filter(x => x.id !== id);
    
    // Reverter no pedido se houver vínculo
    const newPedidos = [...data.pedidos];
    if (a?.pedidoMU) {
      const idx = newPedidos.findIndex(p => p.id === a.pedidoMU);
      if (idx !== -1) {
        if (a.tipo === 'credito') newPedidos[idx].credito -= a.valor;
        else newPedidos[idx].debito -= a.valor;
        newPedidos[idx].margemAjustada = newPedidos[idx].margemOriginal + newPedidos[idx].credito - newPedidos[idx].debito;
      }
    }

    onSetData({ ...data, pedidos: newPedidos, ajustesExtras: newExtras });
  };

  const formatCurrency = (val: number) => 
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

  const stats = useMemo(() => {
    if (!data || !data.ajustesExtras) return { creditos: 0, debitos: 0, liquido: 0 };
    const creditos = data.ajustesExtras.filter(x => x.tipo === 'credito').reduce((a, b) => a + b.valor, 0);
    const debitos = data.ajustesExtras.filter(x => x.tipo === 'debito').reduce((a, b) => a + b.valor, 0);
    return { creditos, debitos, liquido: creditos - debitos };
  }, [data]);

  return (
    <div className="space-y-12 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-slate-100">
        <div className="space-y-2">
          <h2 className="text-5xl font-black text-slate-950 tracking-tighter">Ajustes Vários</h2>
          <p className="text-[#E30613] font-bold uppercase text-[11px] tracking-[0.3em]">Créditos e Débitos Adicionais</p>
        </div>
        
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-4 px-10 py-5 bg-[#E30613] hover:bg-red-700 text-white rounded-2xl shadow-2xl active:scale-95 font-black text-sm uppercase tracking-wider"
        >
          <Plus className="w-5 h-5" />
          LANÇAR AJUSTE MANUAL
        </button>
      </div>

      {!data ? (
        <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-[3rem] py-40 text-center">
           <Database className="w-16 h-16 text-slate-200 mx-auto mb-4" />
           <p className="text-slate-400 font-black uppercase text-[10px] tracking-[0.3em]">Nenhuma sessão de conferência ativa</p>
        </div>
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="bg-white border border-slate-200 rounded-[2.5rem] p-8 shadow-xl flex items-center justify-between group">
               <div>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Total de Créditos</p>
                  <p className="text-3xl font-black text-emerald-600">{formatCurrency(stats.creditos)}</p>
               </div>
               <div className="p-4 bg-emerald-50 rounded-2xl group-hover:scale-110 transition-transform"><Plus className="text-emerald-600" /></div>
            </div>
            <div className="bg-white border border-slate-200 rounded-[2.5rem] p-8 shadow-xl flex items-center justify-between group">
               <div>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Total de Débitos</p>
                  <p className="text-3xl font-black text-[#E30613]">{formatCurrency(stats.debitos)}</p>
               </div>
               <div className="p-4 bg-red-50 rounded-2xl group-hover:scale-110 transition-transform"><Minus className="text-[#E30613]" /></div>
            </div>
            <div className={`rounded-[2.5rem] p-8 shadow-xl flex items-center justify-between group border ${stats.liquido > 0 ? 'bg-emerald-50 border-emerald-100' : stats.liquido < 0 ? 'bg-red-50 border-red-100' : 'bg-slate-50 border-slate-100'}`}>
               <div>
                  <p className={`text-[10px] font-black uppercase tracking-widest mb-1 ${stats.liquido > 0 ? 'text-emerald-600' : stats.liquido < 0 ? 'text-red-500' : 'text-slate-400'}`}>
                     {stats.liquido > 0 ? 'ABC Deve (Receber)' : stats.liquido < 0 ? 'Loja Deve (Pagar)' : 'Saldo Líquido'}
                  </p>
                  <p className={`text-4xl font-black tracking-tighter ${stats.liquido > 0 ? 'text-emerald-600' : stats.liquido < 0 ? 'text-[#E30613]' : 'text-slate-900'}`}>
                     {stats.liquido > 0 ? '+' : stats.liquido < 0 ? '-' : ''}{formatCurrency(Math.abs(stats.liquido))}
                  </p>
               </div>
               <div className={`p-4 rounded-2xl group-hover:scale-110 transition-transform ${stats.liquido > 0 ? 'bg-emerald-100/50' : stats.liquido < 0 ? 'bg-red-100/50' : 'bg-slate-100'}`}>
                  {stats.liquido > 0 ? <TrendingUp className="text-emerald-600" /> : stats.liquido < 0 ? <TrendingDown className="text-[#E30613]" /> : <Scale className="text-slate-400" />}
               </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-[3rem] shadow-xl overflow-hidden">
             <table className="w-full text-left">
               <thead>
                 <tr className="bg-[#0A1121] text-slate-400">
                   <th className="px-10 py-6 text-[10px] font-black uppercase tracking-widest">Descrição</th>
                   <th className="px-10 py-6 text-[10px] font-black uppercase tracking-widest">Vínculo MU</th>
                   <th className="px-10 py-6 text-[10px] font-black uppercase tracking-widest text-right">Valor</th>
                   <th className="px-10 py-6 text-[10px] font-black uppercase tracking-widest text-center">Tipo</th>
                   <th className="px-10 py-6 text-[10px] font-black uppercase tracking-widest text-center">Ações</th>
                 </tr>
               </thead>
               <tbody className="divide-y divide-slate-100">
                 {(!data.ajustesExtras || data.ajustesExtras.length === 0) ? (
                   <tr><td colSpan={5} className="px-10 py-20 text-center text-slate-300 font-black uppercase text-[10px] tracking-widest italic">Nenhum ajuste manual lançado</td></tr>
                 ) : (
                   data.ajustesExtras.map(a => (
                     <tr key={a.id} className="hover:bg-slate-50 transition-all">
                       <td className="px-10 py-6 font-black text-slate-900 uppercase text-xs">{a.descricao}</td>
                       <td className="px-10 py-6">
                         {a.pedidoMU ? (
                           <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-50 text-blue-600 rounded-lg text-[10px] font-black border border-blue-100">
                             <LinkIcon className="w-3 h-3" /> {a.pedidoMU}
                           </div>
                         ) : <span className="text-slate-300 text-[10px] uppercase font-black">Global (Sem Vínculo)</span>}
                       </td>
                       <td className={`px-10 py-6 text-right font-black ${a.tipo === 'credito' ? 'text-emerald-600' : 'text-[#E30613]'}`}>
                         {formatCurrency(a.valor)}
                       </td>
                       <td className="px-10 py-6 text-center uppercase text-[10px] font-black tracking-widest">
                         {a.tipo}
                       </td>
                       <td className="px-10 py-6 text-center">
                         <button onClick={() => deleteAjuste(a.id)} className="p-3 bg-slate-50 text-slate-400 hover:bg-red-50 hover:text-red-600 rounded-xl transition-all">
                           <Trash2 className="w-4 h-4" />
                         </button>
                       </td>
                     </tr>
                   ))
                 )}
               </tbody>
             </table>
          </div>
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-slate-950/80 backdrop-blur-xl animate-in fade-in duration-300">
          <div className="bg-white rounded-[3rem] shadow-2xl max-w-xl w-full p-12 space-y-8 animate-in zoom-in-95 duration-300">
             <div className="flex items-center justify-between border-b border-slate-100 pb-6">
                <h3 className="text-3xl font-black text-slate-900 tracking-tighter uppercase">Novo Ajuste</h3>
                <button onClick={() => setShowForm(false)} className="text-slate-300 hover:text-red-600 transition-colors"><Plus className="w-8 h-8 rotate-45" /></button>
             </div>
             <form onSubmit={handleAddAjuste} className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                   <button 
                    type="button"
                    onClick={() => setNewAjuste({...newAjuste, tipo: 'credito'})}
                    className={`p-4 rounded-2xl font-black text-[10px] uppercase tracking-widest border-2 transition-all ${newAjuste.tipo === 'credito' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-slate-400 border-slate-100'}`}
                   >Crédito (+)</button>
                   <button 
                    type="button"
                    onClick={() => setNewAjuste({...newAjuste, tipo: 'debito'})}
                    className={`p-4 rounded-2xl font-black text-[10px] uppercase tracking-widest border-2 transition-all ${newAjuste.tipo === 'debito' ? 'bg-[#E30613] text-white border-[#E30613]' : 'bg-white text-slate-400 border-slate-100'}`}
                   >Débito (-)</button>
                </div>
                <div className="space-y-2">
                   <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2">Descrição do Ajuste</label>
                   <input 
                    type="text" 
                    required 
                    placeholder="Ex: Bonificação de Venda..."
                    className="w-full px-6 py-4 bg-slate-50 border border-slate-200 rounded-[1.5rem] font-bold outline-none focus:ring-4 focus:ring-red-500/10"
                    value={newAjuste.descricao}
                    onChange={(e) => setNewAjuste({...newAjuste, descricao: e.target.value})}
                   />
                </div>
                <div className="grid grid-cols-2 gap-6">
                   <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2">Valor (R$)</label>
                       <input 
                        type="text" 
                        required 
                        placeholder="0,00"
                        className="w-full px-6 py-4 bg-slate-50 border border-slate-200 rounded-[1.5rem] font-black text-right outline-none focus:ring-4 focus:ring-red-500/10"
                        value={newAjuste.valor?.toString().replace('.', ',') || ''}
                        onChange={(e) => {
                          const val = e.target.value.replace(/\./g, '').replace(',', '.');
                          setNewAjuste({...newAjuste, valor: parseFloat(val) || 0});
                        }}
                      />
                   </div>
                   <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2">Pedido MU (Opcional)</label>
                      <input 
                        type="text" 
                        placeholder="Ex: 123456"
                        className="w-full px-6 py-4 bg-slate-50 border border-slate-200 rounded-[1.5rem] font-bold outline-none focus:ring-4 focus:ring-red-500/10"
                        value={newAjuste.pedidoMU}
                        onChange={(e) => setNewAjuste({...newAjuste, pedidoMU: e.target.value})}
                      />
                   </div>
                </div>
                <button type="submit" className="w-full py-6 bg-slate-900 text-white rounded-[2rem] font-black text-xs uppercase tracking-[0.2em] hover:bg-black transition-all">SALVAR AJUSTE</button>
             </form>
          </div>
        </div>
      )}
    </div>
  );
};
