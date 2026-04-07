import React, { useState, useEffect } from 'react';
import { useFinance } from '../context/FinanceContext';
import { Transaction, TransactionType } from '../types';
import { formatCurrency, cn } from '../lib/utils';
import { format, addMonths, subMonths, isSameMonth, isBefore, startOfMonth, isSameDay, isAfter } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Search, Filter, Plus, MoreHorizontal, CheckCircle, AlertCircle, Clock, Trash2, ChevronLeft, ChevronRight, CheckSquare, Repeat, Paperclip, Eye, Pencil, ArrowUp, ArrowDown, ArrowUpDown, Calendar, Upload } from 'lucide-react';
import { TransactionForm } from './TransactionForm';
import { TransactionDetailsModal } from './TransactionDetailsModal';

interface TransactionTableProps {
  type: TransactionType | 'all';
  limit?: number;
  showFilters?: boolean;
  title?: string;
  filterMonth?: Date;
  allowedStatuses?: ('paid' | 'pending' | 'overdue' | 'renegotiated')[];
  defaultSort?: { key: keyof Transaction; direction: 'asc' | 'desc' };
  hideMonthNavigation?: boolean;
}

export const TransactionTable = ({ 
  type, 
  limit, 
  showFilters = true, 
  title, 
  filterMonth,
  allowedStatuses,
  defaultSort,
  hideMonthNavigation = false
}: TransactionTableProps) => {
  const { transactions, updateTransaction, deleteTransaction, importOFX } = useFinance();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'pending' | 'overdue'>('all');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [sortConfig, setSortConfig] = useState<{ key: keyof Transaction; direction: 'asc' | 'desc' } | null>(defaultSort || null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // Update sort config if defaultSort changes
  useEffect(() => {
    if (defaultSort) {
      setSortConfig(defaultSort);
    }
  }, [defaultSort]);

  const handleImportOFX = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        const result = importOFX(content);
        alert(`Importação concluída!\n${result.imported} lançamentos importados.\n${result.skipped} duplicados ignorados.`);
        if (fileInputRef.current) fileInputRef.current.value = '';
      };
      reader.readAsText(file);
    }
  };

  const targetDate = filterMonth || currentDate;

  const handlePrevMonth = () => setCurrentDate(prev => subMonths(prev, 1));
  const handleNextMonth = () => setCurrentDate(prev => addMonths(prev, 1));

  const handleToggleStatus = (transaction: Transaction) => {
    const newStatus = transaction.status === 'paid' ? 'pending' : 'paid';
    updateTransaction(transaction.id, { status: newStatus });
  };

  const handleEdit = (transaction: Transaction) => {
    setEditingTransaction(transaction);
    setIsFormOpen(true);
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    setEditingTransaction(null);
  };

  const handleSort = (key: keyof Transaction) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const handleDelete = (id: string) => {
    if (window.confirm('Tem certeza que deseja excluir este lançamento? Esta ação não pode ser desfeita.')) {
      deleteTransaction(id);
    }
  };

  const filteredData = transactions
    .filter(t => type === 'all' || t.type === type)
    .filter(t => 
      t.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (t.supplier && t.supplier.toLowerCase().includes(searchTerm.toLowerCase()))
    )
    .filter(t => {
      if (allowedStatuses) {
        return allowedStatuses.includes(t.status);
      }
      return statusFilter === 'all' || t.status === statusFilter;
    })
    .filter(t => {
      // If limit is set AND no filterMonth is provided, show all recent (dashboard behavior default)
      if (limit && !filterMonth) return true;
      
      // Strictly show only the target month
      return isSameMonth(t.dueDate, targetDate);
    })
    .sort((a, b) => {
      if (!sortConfig) {
        // Default fallback if no sort config provided (though we set one in state)
        return b.dueDate.getTime() - a.dueDate.getTime();
      }

      const aValue = a[sortConfig.key];
      const bValue = b[sortConfig.key];

      if (aValue === bValue) return 0;
      
      // Handle undefined/null values
      if (aValue === undefined || aValue === null) return 1;
      if (bValue === undefined || bValue === null) return -1;

      const comparison = aValue < bValue ? -1 : 1;
      return sortConfig.direction === 'asc' ? comparison : -comparison;
    });

  const displayData = limit ? filteredData.slice(0, limit) : filteredData;

  const monthIncome = filteredData.filter(t => t.type === 'income').reduce((acc, t) => acc + t.amount, 0);
  const monthExpense = filteredData.filter(t => t.type === 'expense').reduce((acc, t) => acc + t.amount, 0);
  const monthBalance = monthIncome - monthExpense;

  const getStatusBadge = (transaction: Transaction) => {
    const isOverdue = (transaction.status === 'pending' || transaction.status === 'overdue') && 
                      isBefore(transaction.dueDate, new Date()) && 
                      !isSameDay(transaction.dueDate, new Date());
    
    const isDueToday = (transaction.status === 'pending' || transaction.status === 'overdue') && 
                       isSameDay(transaction.dueDate, new Date());

    if (transaction.status === 'paid') {
      return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800"><CheckCircle size={12} className="mr-1" /> Pago</span>;
    }
    
    if (transaction.status === 'renegotiated') {
      return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800"><CheckSquare size={12} className="mr-1" /> Renegociado</span>;
    }

    if (isOverdue) {
      return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800"><AlertCircle size={12} className="mr-1" /> Atrasado</span>;
    }

    if (isDueToday) {
      return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800"><Calendar size={12} className="mr-1" /> Hoje</span>;
    }

    return <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700"><Clock size={12} className="mr-1" /> Pendente</span>;
  };

  const renderSortIcon = (key: keyof Transaction) => {
    if (!sortConfig || sortConfig.key !== key) {
      return <ArrowUpDown size={14} className="ml-1 text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity" />;
    }
    return sortConfig.direction === 'asc' ? 
      <ArrowUp size={14} className="ml-1 text-slate-600" /> : 
      <ArrowDown size={14} className="ml-1 text-slate-600" />;
  };

  const SortableHeader = ({ label, sortKey, align = 'left' }: { label: string, sortKey: keyof Transaction, align?: 'left' | 'right' | 'center' }) => (
    <th 
      className={cn(
        "px-6 py-3 cursor-pointer hover:bg-slate-100 transition-colors group select-none",
        align === 'right' && "text-right",
        align === 'center' && "text-center"
      )}
      onClick={() => handleSort(sortKey)}
    >
      <div className={cn(
        "flex items-center",
        align === 'right' && "justify-end",
        align === 'center' && "justify-center"
      )}>
        {label}
        {renderSortIcon(sortKey)}
      </div>
    </th>
  );

  return (
    <>
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <h3 className="font-semibold text-slate-800 text-lg">{title || 'Lançamentos'}</h3>
            
            {!limit && !filterMonth && !hideMonthNavigation && (
              <div className="flex items-center bg-slate-100 rounded-lg p-1">
                <button onClick={handlePrevMonth} className="p-1 hover:bg-white rounded-md transition-colors text-slate-600">
                  <ChevronLeft size={16} />
                </button>
                <span className="px-3 text-sm font-medium text-slate-700 w-32 text-center capitalize">
                  {format(targetDate, 'MMMM yyyy', { locale: ptBR })}
                </span>
                <button onClick={handleNextMonth} className="p-1 hover:bg-white rounded-md transition-colors text-slate-600">
                  <ChevronRight size={16} />
                </button>
              </div>
            )}
          </div>
          
          {showFilters && (
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <input 
                  type="text" 
                  placeholder="Buscar..." 
                  className="pl-9 pr-4 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-500 w-full sm:w-64"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              
              {!allowedStatuses && (
                <div className="flex bg-slate-100 rounded-lg p-1">
                  {['all', 'pending', 'paid'].map((s) => (
                    <button
                      key={s}
                      onClick={() => setStatusFilter(s as any)}
                      className={cn(
                        "px-3 py-1.5 text-xs font-medium rounded-md transition-all capitalize",
                        statusFilter === s ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700"
                      )}
                    >
                      {s === 'all' ? 'Todos' : s === 'pending' ? 'Aberto' : 'Pago'}
                    </button>
                  ))}
                </div>
              )}

              <button 
                onClick={() => setIsFormOpen(true)}
                className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
              >
                <Plus size={16} />
                <span className="hidden sm:inline">Novo</span>
              </button>
              
              <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                accept=".ofx" 
                onChange={handleImportOFX} 
              />
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 px-3 py-2 rounded-lg text-sm font-medium transition-colors"
                title="Importar OFX"
              >
                <Upload size={16} />
              </button>
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-500 font-medium border-b border-slate-200">
              <tr>
                <SortableHeader label="Lançamento" sortKey="entryDate" />
                <SortableHeader label="Vencimento" sortKey="dueDate" />
                <SortableHeader label="Descrição" sortKey="description" />
                <SortableHeader label="Categoria" sortKey="category" />
                <SortableHeader label="Centro de Custo" sortKey="costCenter" />
                <SortableHeader label="Valor" sortKey="amount" align="right" />
                <SortableHeader label="Status" sortKey="status" align="center" />
                <th className="px-6 py-3 text-center">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayData.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-slate-400">
                    Nenhum lançamento encontrado para este período.
                  </td>
                </tr>
              ) : (
                displayData.map((t) => {
                  const isOverdue = (t.status === 'pending' || t.status === 'overdue') && 
                                    isBefore(t.dueDate, new Date()) && 
                                    !isSameDay(t.dueDate, new Date());
                  
                  const isDueToday = (t.status === 'pending' || t.status === 'overdue') && 
                                     isSameDay(t.dueDate, new Date());

                  return (
                    <tr key={t.id} className={cn(
                      "hover:bg-slate-50 transition-colors group", 
                      isOverdue && "bg-red-50/30",
                      isDueToday && "bg-amber-50/30"
                    )}>
                      <td className="px-6 py-4 text-slate-400 font-mono text-[10px]">
                        {format(t.entryDate, 'dd/MM/yy')}
                      </td>
                      <td className="px-6 py-4 text-slate-600 font-mono text-xs">
                        <div className="flex flex-col">
                          <span className={cn(
                            isOverdue ? "text-red-600 font-semibold" : "",
                            isDueToday ? "text-amber-600 font-semibold" : ""
                          )}>
                            {format(t.dueDate, 'dd/MM/yyyy')}
                          </span>
                          {isOverdue && !limit && (
                            <span className="text-[10px] text-red-500 font-bold">Atrasado</span>
                          )}
                          {isDueToday && !limit && (
                            <span className="text-[10px] text-amber-500 font-bold">Vence Hoje</span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 max-w-[300px]">
                        <div className="flex items-center gap-2">
                          <div className="font-medium text-slate-900 truncate" title={t.description}>{t.description}</div>
                          {t.recurrence && (
                            <Repeat size={12} className="text-blue-500 shrink-0" title="Recorrente" />
                          )}
                          {t.attachments && t.attachments.length > 0 && (
                            <Paperclip size={12} className="text-slate-400 shrink-0" title="Com anexo" />
                          )}
                        </div>
                        {t.supplier && <div className="text-xs text-slate-500 truncate">{t.supplier}</div>}
                      </td>
                      <td className="px-6 py-4 max-w-[180px]">
                        <div className="flex flex-col">
                          {t.type === 'expense' && t.masterGroup ? (
                            <span className="text-[8px] font-black uppercase text-slate-400 truncate mb-1" title={`${t.masterGroup} > ${t.subCategory}`}>
                              {t.masterGroup} &rsaquo; {t.subCategory}
                            </span>
                          ) : t.type === 'income' ? (
                             <span className="text-[8px] font-black uppercase text-emerald-500/50 truncate mb-1">Receita Operacional</span>
                          ) : null}
                          <span className="inline-flex items-center px-2 py-1 rounded-md bg-slate-100 text-slate-900 font-bold text-[10px] uppercase truncate" title={t.category}>
                            {t.category}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-slate-500 font-bold text-[10px] uppercase">
                        {t.costCenter}
                      </td>
                      <td className={cn(
                        "px-6 py-4 text-right font-medium",
                        t.type === 'income' ? "text-emerald-600" : "text-slate-900"
                      )}>
                        {t.type === 'expense' && '- '}{formatCurrency(t.amount)}
                      </td>
                      <td className="px-6 py-4 text-center">
                        {getStatusBadge(t)}
                      </td>
                      <td className="px-6 py-4 text-center flex justify-center gap-2">
                        {t.status !== 'renegotiated' && (
                          <button 
                            onClick={() => handleToggleStatus(t)}
                            className={cn(
                              "flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-colors",
                              t.status === 'paid'
                                ? "bg-slate-100 text-slate-500 hover:bg-slate-200"
                                : t.type === 'income' 
                                  ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200" 
                                  : "bg-blue-100 text-blue-700 hover:bg-blue-200"
                            )}
                            title={t.status === 'paid' ? "Desfazer Pagamento" : (t.type === 'income' ? "Marcar como Recebido" : "Marcar como Pago")}
                          >
                            {t.status === 'paid' ? <Clock size={14} /> : <CheckCircle size={14} />}
                            {t.status === 'paid' ? 'Desfazer' : (t.type === 'income' ? 'Receber' : 'Pagar')}
                          </button>
                        )}
                        <button 
                          onClick={() => handleEdit(t)}
                          className="text-slate-400 hover:text-amber-600 p-1 rounded-full hover:bg-amber-50 transition-colors"
                          title="Editar"
                        >
                          <Pencil size={16} />
                        </button>
                        <button 
                          onClick={() => setSelectedTransaction(t)}
                          className="text-slate-400 hover:text-blue-600 p-1 rounded-full hover:bg-blue-50 transition-colors"
                          title="Ver Detalhes"
                        >
                          <Eye size={16} />
                        </button>
                        <button 
                          onClick={() => handleDelete(t.id)}
                          className="text-slate-400 hover:text-red-600 p-1 rounded-full hover:bg-red-50 transition-colors"
                          title="Excluir"
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        
        {limit && filteredData.length > limit && (
          <div className="p-3 border-t border-slate-200 bg-slate-50 text-center">
            <button className="text-sm text-slate-600 hover:text-slate-900 font-medium">
              Ver todos os {filteredData.length} lançamentos
            </button>
          </div>
        )}
      </div>

      {isFormOpen && (
        <TransactionForm 
          onClose={handleCloseForm} 
          initialType={type === 'all' ? 'expense' : type} 
          transaction={editingTransaction}
        />
      )}

      {selectedTransaction && (
        <TransactionDetailsModal 
          transaction={selectedTransaction}
          onClose={() => setSelectedTransaction(null)}
          onEdit={() => {
            handleEdit(selectedTransaction);
            setSelectedTransaction(null);
          }}
          onDelete={() => {
            handleDelete(selectedTransaction.id);
            setSelectedTransaction(null);
          }}
          onToggleStatus={() => {
            handleToggleStatus(selectedTransaction);
            setSelectedTransaction(null);
          }}
        />
      )}
    </>
  );
};

