import React from 'react';
import { Transaction } from '../types';
import { X, FileText, History, Calendar, Tag, Building, DollarSign, Pencil, Plus, Trash2, Send } from 'lucide-react';
import { format } from 'date-fns';
import { formatCurrency } from '../lib/utils';

interface TransactionDetailsModalProps {
  transaction: Transaction;
  onClose: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onToggleStatus?: () => void;
}

export const TransactionDetailsModal = ({ transaction, onClose, onEdit, onDelete, onToggleStatus }: TransactionDetailsModalProps) => {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in duration-200 flex flex-col max-h-[90vh]">
        <div className="flex justify-between items-center p-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-800">Detalhes do Lançamento</h3>
          <div className="flex items-center gap-2">
            <button 
              onClick={async () => {
                try {
                  const response = await fetch('/financeiro/api/api.php?action=send-alert', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      to: 'financeiro@abcdaconstrucaoitu.com.br',
                      subject: `Alerta de Lançamento: ${transaction.description}`,
                      message: `Lançamento: ${transaction.description}\nValor: ${formatCurrency(transaction.amount)}\nVencimento: ${format(new Date(transaction.dueDate), 'dd/MM/yyyy')}`
                    })
                  });
                  if (response.ok) alert('Alerta enviado com sucesso!');
                  else alert('Erro ao enviar alerta.');
                } catch (error) {
                  alert('Erro de conexão ao enviar alerta.');
                }
              }}
              className="text-slate-400 hover:text-blue-600 p-1 rounded-full hover:bg-blue-50 transition-colors"
              title="Enviar Alerta por E-mail"
            >
              <Send size={18} />
            </button>
            {onToggleStatus && transaction.status === 'paid' && (
              <button 
                onClick={onToggleStatus}
                className="text-slate-400 hover:text-blue-600 p-1 rounded-full hover:bg-blue-50 transition-colors"
                title="Desfazer Pagamento"
              >
                <History size={18} />
              </button>
            )}
            {onEdit && (
              <button 
                onClick={onEdit}
                className="text-slate-400 hover:text-amber-600 p-1 rounded-full hover:bg-amber-50 transition-colors"
                title="Editar"
              >
                <Pencil size={18} />
              </button>
            )}
            {onDelete && (
              <button 
                onClick={onDelete}
                className="text-slate-400 hover:text-red-600 p-1 rounded-full hover:bg-red-50 transition-colors"
                title="Excluir"
              >
                <Trash2 size={18} />
              </button>
            )}
            <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-50 transition-colors">
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {/* Header Info */}
          <div>
            <h2 className="text-xl font-bold text-slate-900 mb-1">{transaction.description}</h2>
            <div className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
              transaction.type === 'income' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
            }`}>
              {transaction.type === 'income' ? 'Receita' : 'Despesa'}
            </div>
          </div>

          {/* Key Details Grid */}
          <div className="grid grid-cols-2 gap-4">
            <div className="p-3 bg-slate-50 rounded-lg">
              <div className="flex items-center gap-2 text-slate-500 mb-1 text-xs uppercase font-semibold">
                <DollarSign size={14} /> Valor
              </div>
              <div className={`text-lg font-bold ${transaction.type === 'income' ? 'text-emerald-600' : 'text-slate-900'}`}>
                {formatCurrency(transaction.amount)}
              </div>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg">
              <div className="flex items-center gap-2 text-slate-500 mb-1 text-xs uppercase font-semibold">
                <Calendar size={14} /> Vencimento
              </div>
              <div className="text-lg font-medium text-slate-900">
                {format(new Date(transaction.dueDate), 'dd/MM/yyyy')}
              </div>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg">
              <div className="flex items-center gap-2 text-slate-500 mb-1 text-xs uppercase font-semibold">
                <Tag size={14} /> Categoria
              </div>
              <div className="text-base font-medium text-slate-900">
                {transaction.category}
              </div>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg">
              <div className="flex items-center gap-2 text-slate-500 mb-1 text-xs uppercase font-semibold">
                <Building size={14} /> Centro de Custo
              </div>
              <div className="text-base font-medium text-slate-900">
                {transaction.costCenter}
              </div>
            </div>
          </div>

          {/* Attachments */}
          <div>
            <div className="flex justify-between items-center mb-3">
              <h4 className="font-semibold text-slate-800 flex items-center gap-2">
                <FileText size={18} className="text-slate-500" /> Comprovantes / Anexos
              </h4>
              <button 
                onClick={() => document.getElementById('attachment-upload')?.click()}
                className="text-xs font-medium text-blue-600 hover:text-blue-700 flex items-center gap-1"
              >
                <Plus size={14} /> Adicionar
              </button>
              <input 
                id="attachment-upload"
                type="file" 
                className="hidden" 
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    // In a real app, we would upload this to a server
                    console.log('Uploading file:', file.name);
                    alert('Comprovante importado com sucesso!');
                  }
                }}
              />
            </div>
            
            {transaction.attachments && transaction.attachments.length > 0 ? (
              <div className="space-y-2">
                {transaction.attachments.map((file, index) => (
                  <div key={index} className="flex items-center justify-between p-3 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-red-100 text-red-600 rounded flex items-center justify-center">
                        <FileText size={16} />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-slate-700">{file.name}</p>
                        <p className="text-xs text-slate-400">{(file.size / 1024).toFixed(1)} KB</p>
                      </div>
                    </div>
                    <button className="text-xs text-blue-600 hover:underline font-medium">
                      Baixar
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-6 border-2 border-dashed border-slate-100 rounded-xl text-slate-400 text-sm">
                Nenhum comprovante anexado.
              </div>
            )}
          </div>

          {/* Audit Log */}
          {transaction.auditLogs && transaction.auditLogs.length > 0 && (
            <div>
              <h4 className="font-semibold text-slate-800 mb-3 flex items-center gap-2">
                <History size={18} className="text-slate-500" /> Histórico de Alterações
              </h4>
              <div className="border-l-2 border-slate-200 pl-4 space-y-4">
                {transaction.auditLogs.map((log) => (
                  <div key={log.id} className="relative">
                    <div className="absolute -left-[21px] top-1 w-3 h-3 bg-slate-300 rounded-full border-2 border-white"></div>
                    <p className="text-sm text-slate-800 font-medium">{log.details}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs text-slate-500">{format(new Date(log.date), 'dd/MM/yyyy HH:mm')}</span>
                      <span className="text-xs text-slate-400">•</span>
                      <span className="text-xs text-slate-500 font-medium bg-slate-100 px-1.5 py-0.5 rounded">{log.user}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
