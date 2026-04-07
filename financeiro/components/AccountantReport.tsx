import React from 'react';
import { useFinance } from '../context/FinanceContext';
import { formatCurrency, cn } from '../lib/utils';
import { format, startOfMonth, endOfMonth, isWithinInterval } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { FileSpreadsheet, Download, Printer, Building2 } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface AccountantReportProps {
  month: Date;
  config: any;
}

export const AccountantReport = ({ month, config }: AccountantReportProps) => {
  const { transactions } = useFinance();
  const companyInfo = config?.empresa || { nome: 'Empresa', cnpj: '', endereco: '-', telefone: '', email: '' };
  
  const start = startOfMonth(month);
  const end = endOfMonth(month);

  // Only paid transactions (realized movements)
  const realizedTransactions = transactions
    .filter(t => t.status === 'paid')
    .filter(t => {
      const date = t.paymentDate || t.dueDate;
      return isWithinInterval(date, { start, end });
    })
    .sort((a, b) => {
      const dateA = a.paymentDate || a.dueDate;
      const dateB = b.paymentDate || b.dueDate;
      return dateA.getTime() - dateB.getTime();
    });

  const totalIncome = realizedTransactions
    .filter(t => t.type === 'income')
    .reduce((acc, t) => acc + t.amount, 0);

  const totalExpense = realizedTransactions
    .filter(t => t.type === 'expense')
    .reduce((acc, t) => acc + t.amount, 0);

  const generatePDF = () => {
    const doc = new jsPDF();
    
    // Header
    doc.setFontSize(16);
    doc.text('Relatório de Movimentação Financeira (Contador)', 14, 20);
    
    doc.setFontSize(10);
    doc.text(`Empresa: ${companyInfo.nome}`, 14, 30);
    doc.text(`CNPJ: ${companyInfo.cnpj || '-'}`, 14, 35);
    doc.text(`Endereço: ${companyInfo.endereco || '-'}`, 14, 40);
    doc.text(`Período: ${format(start, 'MMMM yyyy', { locale: ptBR })}`, 14, 46);

    const tableData = realizedTransactions.map(t => [
      format(t.paymentDate || t.dueDate, 'dd/MM/yyyy'),
      t.description,
      t.account === 'c6' ? 'C6' : t.account === 'itau' ? 'Itaú' : 'Caixa Loja',
      t.type === 'income' ? formatCurrency(t.amount) : '',
      t.type === 'expense' ? formatCurrency(t.amount) : '',
      t.category
    ]);

    autoTable(doc, {
      startY: 50,
      head: [['Data', 'Descrição', 'Conta', 'Crédito', 'Débito', 'Categoria']],
      body: tableData,
      foot: [
        ['', 'TOTAL', '', formatCurrency(totalIncome), formatCurrency(totalExpense), ''],
        ['', 'SALDO LÍQUIDO', '', '', formatCurrency(totalIncome - totalExpense), '']
      ],
      theme: 'grid',
      headStyles: { fillColor: [15, 23, 42] },
      footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' }
    });

    return doc;
  };

  const handlePrint = () => {
    const doc = generatePDF();
    window.open(doc.output('bloburl'), '_blank');
  };

  const handleExportPDF = () => {
    const doc = generatePDF();
    doc.save(`Relatorio_Contador_${format(month, 'MM_yyyy')}.pdf`);
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden print:shadow-none print:border-none print-content">
      <div className="p-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden no-print">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-slate-100 text-slate-600 rounded-lg">
            <FileSpreadsheet size={20} />
          </div>
          <div>
            <h3 className="font-semibold text-slate-800">Relatório para Contabilidade</h3>
            <p className="text-xs text-slate-500">Apenas movimentos realizados (pagos/recebidos)</p>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <button 
            onClick={handlePrint}
            className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors"
          >
            <Printer size={16} /> Imprimir
          </button>
          <button 
            onClick={handleExportPDF}
            className="flex items-center gap-2 px-3 py-2 text-sm font-medium bg-slate-900 text-white hover:bg-slate-800 rounded-lg transition-colors"
          >
            <Download size={16} /> Exportar PDF
          </button>
        </div>
      </div>

      <div className="p-8 max-w-5xl mx-auto">
        {/* Report Header */}
        <div className="flex justify-between items-start mb-8 border-b-2 border-slate-900 pb-6">
          <div className="flex items-start gap-4">
            {companyInfo.logoUrl && (
              <img src={companyInfo.logoUrl} alt="Logo" className="w-16 h-16 object-contain" />
            )}
            <div className="space-y-1">
              <h1 className="text-2xl font-bold text-slate-900 uppercase tracking-tight">Movimentação Financeira</h1>
              <div className="flex items-center gap-2 text-slate-600">
                <Building2 size={16} />
                <span className="text-sm font-medium">{companyInfo.nome}</span>
              </div>
              <p className="text-xs text-slate-500">CNPJ: {companyInfo.cnpj || '-'}</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs font-bold text-slate-400 uppercase">Período de Referência</p>
            <p className="text-lg font-bold text-slate-900 capitalize">{format(month, 'MMMM yyyy', { locale: ptBR })}</p>
            <p className="text-[10px] text-slate-400 mt-1">Gerado em: {format(new Date(), 'dd/MM/yyyy HH:mm')}</p>
          </div>
        </div>

        {/* Report Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="bg-slate-900 text-white">
                <th className="px-4 py-3 text-left font-bold uppercase text-[10px] tracking-wider border border-slate-900">Data</th>
                <th className="px-4 py-3 text-left font-bold uppercase text-[10px] tracking-wider border border-slate-900">Descrição / Favorecido</th>
                <th className="px-4 py-3 text-center font-bold uppercase text-[10px] tracking-wider border border-slate-900">Conta</th>
                <th className="px-4 py-3 text-right font-bold uppercase text-[10px] tracking-wider border border-slate-900">Crédito (+)</th>
                <th className="px-4 py-3 text-right font-bold uppercase text-[10px] tracking-wider border border-slate-900">Débito (-)</th>
              </tr>
            </thead>
            <tbody>
              {realizedTransactions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-12 text-center text-slate-400 italic border border-slate-200">
                    Nenhuma movimentação realizada neste período.
                  </td>
                </tr>
              ) : (
                realizedTransactions.map((t, idx) => (
                  <tr key={t.id} className={cn(idx % 2 === 0 ? "bg-white" : "bg-slate-50")}>
                    <td className="px-4 py-3 border border-slate-200 font-mono text-xs">
                      {format(t.paymentDate || t.dueDate, 'dd/MM/yyyy')}
                    </td>
                    <td className="px-4 py-3 border border-slate-200 font-medium">
                      {t.description}
                      <div className="text-[10px] text-slate-400 font-normal uppercase mt-0.5">{t.category}</div>
                    </td>
                    <td className="px-4 py-3 border border-slate-200 text-center">
                      <span className={cn(
                        "text-[10px] font-bold px-2 py-0.5 rounded",
                        t.account === 'c6' ? "bg-slate-900 text-white" : 
                        t.account === 'itau' ? "bg-orange-500 text-white" : 
                        "bg-emerald-500 text-white"
                      )}>
                        {t.account === 'c6' ? 'C6' : t.account === 'itau' ? 'ITAÚ' : 'CAIXA'}
                      </span>
                    </td>
                    <td className="px-4 py-3 border border-slate-200 text-right font-medium text-emerald-600">
                      {t.type === 'income' ? formatCurrency(t.amount) : '-'}
                    </td>
                    <td className="px-4 py-3 border border-slate-200 text-right font-medium text-slate-900">
                      {t.type === 'expense' ? formatCurrency(t.amount) : '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr className="bg-slate-100 font-bold">
                <td colSpan={3} className="px-4 py-4 border border-slate-200 text-right uppercase text-xs">Totais do Período</td>
                <td className="px-4 py-4 border border-slate-200 text-right text-emerald-700">{formatCurrency(totalIncome)}</td>
                <td className="px-4 py-4 border border-slate-200 text-right text-slate-900">{formatCurrency(totalExpense)}</td>
              </tr>
              <tr className="bg-slate-900 text-white font-bold">
                <td colSpan={3} className="px-4 py-4 border border-slate-900 text-right uppercase text-xs">Saldo Líquido Movimentado</td>
                <td colSpan={2} className="px-4 py-4 border border-slate-900 text-right text-lg">
                  {formatCurrency(totalIncome - totalExpense)}
                </td>
              </tr>
              {totalIncome > 0 && (
                <tr className={cn(
                  "font-bold",
                  (totalIncome - totalExpense) / totalIncome < 0.08 ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"
                )}>
                  <td colSpan={3} className="px-4 py-3 border border-slate-200 text-right uppercase text-[10px]">Margem Real de Auditoria</td>
                  <td colSpan={2} className="px-4 py-3 border border-slate-200 text-right">
                    {(((totalIncome - totalExpense) / totalIncome) * 100).toFixed(2)}%
                    {(totalIncome - totalExpense) / totalIncome < 0.08 && (
                      <span className="ml-2 text-[8px] bg-red-600 text-white px-1 py-0.5 rounded uppercase animate-pulse">Ponto Crítico</span>
                    )}
                  </td>
                </tr>
              )}
            </tfoot>
          </table>
        </div>

        {/* Footer info */}
        <div className="mt-12 pt-8 border-t border-slate-200 grid grid-cols-2 gap-8">
          <div className="space-y-4">
            <div className="h-px w-48 bg-slate-400 mt-12"></div>
            <p className="text-xs font-medium text-slate-600 uppercase tracking-widest">{companyInfo.owner}</p>
            <p className="text-[10px] text-slate-400">Assinatura do Responsável</p>
          </div>
          <div className="text-right space-y-1">
            <p className="text-[10px] text-slate-400 uppercase font-bold">Informações de Contato</p>
            <p className="text-xs text-slate-600">{companyInfo.telefone || '-'}</p>
            <p className="text-xs text-slate-600">{companyInfo.email || '-'}</p>
            <p className="text-xs text-slate-600">{companyInfo.endereco || '-'}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
