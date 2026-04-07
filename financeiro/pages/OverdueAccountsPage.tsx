import React, { useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import { formatCurrency, cn } from '../lib/utils';
import { format, isBefore, startOfToday } from 'date-fns';
import { AlertCircle, Handshake, Calendar, DollarSign, CheckCircle, Square, CheckSquare } from 'lucide-react';

export const OverdueAccountsPage = () => {
  const { transactions, renegotiateTransaction } = useFinance();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  // Agreement Form State
  const [agreementDescription, setAgreementDescription] = useState('');
  const [installments, setInstallments] = useState<string>('1');
  const [totalAmount, setTotalAmount] = useState<string>('0');
  const [firstDueDate, setFirstDueDate] = useState(new Date().toISOString().split('T')[0]);

  const today = startOfToday();

  const overdueTransactions = transactions.filter(t => 
    t.type === 'expense' && 
    t.status !== 'renegotiated' &&
    (t.status === 'overdue' || (t.status === 'pending' && isBefore(t.dueDate, today)))
  ).sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());

  const totalOverdue = overdueTransactions.reduce((acc, t) => acc + t.amount, 0);
  const criticalOverdue = overdueTransactions.filter(t => {
    const days = Math.floor((today.getTime() - t.dueDate.getTime()) / (1000 * 60 * 60 * 24));
    return days > 30;
  }).reduce((acc, t) => acc + t.amount, 0);

  const toggleSelection = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === overdueTransactions.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(overdueTransactions.map(t => t.id));
    }
  };

  const handleOpenAgreement = (specificId?: string) => {
    const idsToRenegotiate = specificId ? [specificId] : selectedIds;
    if (idsToRenegotiate.length === 0) return;

    const selectedTrans = transactions.filter(t => idsToRenegotiate.includes(t.id));
    const totalOriginal = selectedTrans.reduce((acc, t) => acc + t.amount, 0);
    
    // Default description
    const defaultDesc = selectedTrans.length === 1 
      ? `Acordo: ${selectedTrans[0].description}`
      : `Acordo Unificado (${selectedTrans.length} contas)`;

    setSelectedIds(idsToRenegotiate);
    setAgreementDescription(defaultDesc);
    setTotalAmount(totalOriginal.toFixed(2));
    setInstallments('1');
    setFirstDueDate(new Date().toISOString().split('T')[0]);
    setIsModalOpen(true);
  };

  const handleConfirmAgreement = () => {
    if (selectedIds.length > 0 && Number(totalAmount) > 0 && Number(installments) > 0) {
      renegotiateTransaction(
        selectedIds, 
        agreementDescription, 
        Number(totalAmount), 
        Number(installments), 
        new Date(firstDueDate)
      );
      setIsModalOpen(false);
      setSelectedIds([]);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-red-100 text-red-600 rounded-xl">
            <AlertCircle size={24} />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-slate-800">Contas Atrasadas</h2>
            <p className="text-slate-500">Gerencie pendências e realize acordos de pagamento.</p>
          </div>
        </div>

        {selectedIds.length > 0 && (
          <button 
            onClick={() => handleOpenAgreement()}
            className="flex items-center gap-2 bg-slate-900 text-white px-4 py-2 rounded-lg font-medium hover:bg-slate-800 transition-colors shadow-lg"
          >
            <Handshake size={18} />
            Fazer Acordo ({selectedIds.length})
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-red-100 text-red-600 rounded-full">
            <AlertCircle size={24} />
          </div>
          <div>
            <p className="text-sm text-slate-500 font-medium">Total em Atraso</p>
            <h3 className="text-2xl font-bold text-slate-800">{formatCurrency(totalOverdue)}</h3>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-orange-100 text-orange-600 rounded-full">
            <Calendar size={24} />
          </div>
          <div>
            <p className="text-sm text-slate-500 font-medium">Contas Vencidas</p>
            <h3 className="text-2xl font-bold text-slate-800">{overdueTransactions.length}</h3>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-slate-100 text-slate-600 rounded-full">
            <AlertCircle size={24} />
          </div>
          <div>
            <p className="text-sm text-slate-500 font-medium">Crítico ({'>'} 30 dias)</p>
            <h3 className="text-2xl font-bold text-slate-800">{formatCurrency(criticalOverdue)}</h3>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-500 font-medium border-b border-slate-200">
              <tr>
                <th className="px-6 py-3 w-12 text-center">
                  <button onClick={toggleSelectAll} className="text-slate-400 hover:text-slate-600">
                    {selectedIds.length === overdueTransactions.length && overdueTransactions.length > 0 ? (
                      <CheckSquare size={18} className="text-slate-900" />
                    ) : (
                      <Square size={18} />
                    )}
                  </button>
                </th>
                <th className="px-6 py-3">Vencimento Original</th>
                <th className="px-6 py-3">Descrição</th>
                <th className="px-6 py-3">Fornecedor</th>
                <th className="px-6 py-3 text-right">Valor Original</th>
                <th className="px-6 py-3 text-center">Dias em Atraso</th>
                <th className="px-6 py-3 text-center">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {overdueTransactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center gap-2">
                      <CheckCircle size={48} className="text-emerald-200" />
                      <p>Parabéns! Nenhuma conta atrasada encontrada.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                overdueTransactions.map((t) => {
                  const daysOverdue = Math.floor((today.getTime() - t.dueDate.getTime()) / (1000 * 60 * 60 * 24));
                  const isSelected = selectedIds.includes(t.id);
                  
                  return (
                    <tr key={t.id} className={cn("transition-colors", isSelected ? "bg-slate-50" : "hover:bg-slate-50")}>
                      <td className="px-6 py-4 text-center">
                        <button onClick={() => toggleSelection(t.id)} className="text-slate-400 hover:text-slate-600">
                          {isSelected ? (
                            <CheckSquare size={18} className="text-slate-900" />
                          ) : (
                            <Square size={18} />
                          )}
                        </button>
                      </td>
                      <td className="px-6 py-4 text-red-600 font-medium">
                        {format(t.dueDate, 'dd/MM/yyyy')}
                      </td>
                      <td className="px-6 py-4 font-medium text-slate-900">
                        {t.description}
                      </td>
                      <td className="px-6 py-4 text-slate-500">
                        {t.supplier || '-'}
                      </td>
                      <td className="px-6 py-4 text-right font-medium text-slate-900">
                        {formatCurrency(t.amount)}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                          {daysOverdue} dias
                        </span>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <button 
                          onClick={() => handleOpenAgreement(t.id)}
                          className="flex items-center gap-1 mx-auto bg-white border border-slate-200 text-slate-700 px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-slate-50 transition-colors"
                        >
                          <Handshake size={14} /> Individual
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Agreement Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="p-6 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                <Handshake className="text-emerald-600" /> Simular Acordo
              </h3>
              <p className="text-sm text-slate-500 mt-1">
                Renegociando {selectedIds.length} conta(s) selecionada(s).
              </p>
            </div>
            
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Nome do Acordo</label>
                <input
                  type="text"
                  className="w-full p-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-500 outline-none"
                  value={agreementDescription}
                  onChange={e => setAgreementDescription(e.target.value)}
                  placeholder="Ex: Acordo Fornecedor ABC"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Valor Total do Acordo (R$)</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm font-medium">R$</span>
                  <input
                    type="number"
                    step="0.01"
                    className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-500 outline-none font-medium"
                    value={totalAmount}
                    onChange={e => setTotalAmount(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Nº Parcelas</label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    className="w-full p-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-500 outline-none"
                    value={installments}
                    onChange={e => setInstallments(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">1ª Parcela</label>
                  <div className="relative">
                    <input
                      type="date"
                      className="w-full p-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-slate-500 outline-none"
                      value={firstDueDate}
                      onChange={e => setFirstDueDate(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 p-4 rounded-lg border border-slate-200">
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-slate-600">Valor da Parcela:</span>
                  <span className="font-bold text-slate-900">
                    {formatCurrency(Number(totalAmount) / (Number(installments) || 1))}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">Total Final:</span>
                  <span className="font-bold text-emerald-600">{formatCurrency(Number(totalAmount))}</span>
                </div>
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-100 flex gap-3">
              <button 
                onClick={() => setIsModalOpen(false)}
                className="flex-1 px-4 py-2 bg-white border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 font-medium"
              >
                Cancelar
              </button>
              <button 
                onClick={handleConfirmAgreement}
                className="flex-1 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 font-medium"
              >
                Confirmar Acordo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
