import React, { useState } from 'react';
import { useFinance } from '../context/FinanceContext';
import { formatCurrency, cn } from '../lib/utils';
import { format, startOfMonth, endOfMonth, startOfYear, endOfYear, addDays, isWithinInterval, subMonths } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Calendar, ChevronLeft, ChevronRight, FileText, Filter } from 'lucide-react';

export const DREView = () => {
  const { getDREData, transactions, costCenters } = useFinance();
  const [dateRange, setDateRange] = useState<'month' | 'bi-weekly' | 'year' | 'custom'>('month');
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedCostCenter, setSelectedCostCenter] = useState<string>('');
  
  // Custom range state
  const [customStart, setCustomStart] = useState(startOfMonth(new Date()));
  const [customEnd, setCustomEnd] = useState(endOfMonth(new Date()));

  const getRange = () => {
    let start, end;
    
    switch (dateRange) {
      case 'month':
        start = startOfMonth(currentDate);
        end = endOfMonth(currentDate);
        break;
      case 'bi-weekly':
        // First 15 days or rest of month? Let's assume 15 days from current date or just 15 days chunks?
        // User asked for "quinzenal". Let's do 1-15 and 16-end based on currentDate day.
        if (currentDate.getDate() <= 15) {
          start = startOfMonth(currentDate);
          end = new Date(currentDate.getFullYear(), currentDate.getMonth(), 15);
        } else {
          start = new Date(currentDate.getFullYear(), currentDate.getMonth(), 16);
          end = endOfMonth(currentDate);
        }
        break;
      case 'year':
        start = startOfYear(currentDate);
        end = endOfYear(currentDate);
        break;
      case 'custom':
        start = customStart;
        end = customEnd;
        break;
      default:
        start = startOfMonth(currentDate);
        end = endOfMonth(currentDate);
    }
    return { start, end };
  };

  const { start, end } = getRange();
  const data = getDREData(start, end, selectedCostCenter);

  const handlePrev = () => {
    if (dateRange === 'month') {
      setCurrentDate(subMonths(currentDate, 1));
    } else if (dateRange === 'year') {
      setCurrentDate(new Date(currentDate.getFullYear() - 1, 0, 1));
    } else if (dateRange === 'bi-weekly') {
       // Toggle between 1-15 and 16-end, or move to prev month
       if (currentDate.getDate() > 15) {
         setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth(), 1));
       } else {
         const prevMonth = subMonths(currentDate, 1);
         setCurrentDate(endOfMonth(prevMonth));
       }
    }
  };

  const handleNext = () => {
    if (dateRange === 'month') {
      setCurrentDate(addMonths(currentDate, 1));
    } else if (dateRange === 'year') {
      setCurrentDate(new Date(currentDate.getFullYear() + 1, 0, 1));
    } else if (dateRange === 'bi-weekly') {
       if (currentDate.getDate() <= 15) {
         setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth(), 16));
       } else {
         const nextMonth = addMonths(currentDate, 1);
         setCurrentDate(startOfMonth(nextMonth));
       }
    }
  };

  // Helper for addMonths since it's not imported but used in handleNext
  function addMonths(date: Date, amount: number) {
      const newDate = new Date(date);
      newDate.setMonth(date.getMonth() + amount);
      return newDate;
  }

  const handleExportPDF = () => {
    try {
      const doc = new jsPDF();
      const title = `DRE Gerencial - ${format(start, 'dd/MM/yyyy')} a ${format(end, 'dd/MM/yyyy')}`;
      
      doc.setFontSize(18);
      doc.text(title, 14, 22);
      doc.setFontSize(11);
      doc.setTextColor(100);
      doc.text('Demonstrativo de Resultado do Exercício', 14, 30);

      const tableData = data.map(row => {
        const grossRevenue = data[0].value;
        const percent = grossRevenue !== 0 ? (row.value / grossRevenue) * 100 : 0;
        return [
          row.label,
          formatCurrency(row.value),
          `${Math.abs(percent).toFixed(1)}%`
        ];
      });

      autoTable(doc, {
        head: [['Descrição', 'Valor', '%']],
        body: tableData,
        startY: 40,
        theme: 'grid',
        styles: {
          fontSize: 10,
          cellPadding: 3,
        },
        headStyles: {
          fillColor: [241, 245, 249],
          textColor: [100, 116, 139],
          fontStyle: 'bold',
        },
        columnStyles: {
          0: { cellWidth: 'auto' },
          1: { cellWidth: 40, halign: 'right' },
          2: { cellWidth: 30, halign: 'right' },
        },
        didParseCell: (data) => {
          const row = data.row.raw as string[];
          // Highlight total rows
          if (data.section === 'body' && (row[0].includes('(=)') || row[0].includes('Lucro') || row[0].includes('EBITDA'))) {
             data.cell.styles.fontStyle = 'bold';
             data.cell.styles.fillColor = [248, 250, 252];
          }
          // Highlight bottom line
          if (data.section === 'body' && row[0].includes('Líquido')) {
             data.cell.styles.fillColor = [15, 23, 42];
             data.cell.styles.textColor = [255, 255, 255];
          }
          // Red color for negative values
          if (data.section === 'body' && data.column.index === 1 && row[1].includes('-')) {
             if (!row[0].includes('Líquido')) {
               data.cell.styles.textColor = [220, 38, 38];
             }
          }
        }
      });

      doc.save(`dre-gerencial-${format(start, 'yyyy-MM-dd')}.pdf`);
    } catch (error) {
      console.error('Erro ao exportar PDF:', error);
      alert('Ocorreu um erro ao gerar o PDF. Tente novamente.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-slate-100 rounded-lg text-slate-600">
            <Filter size={20} />
          </div>
          <select 
            value={selectedCostCenter} 
            onChange={e => setSelectedCostCenter(e.target.value)}
            className="px-3 py-1.5 border border-slate-200 rounded-lg text-sm outline-none bg-white text-slate-600 font-medium"
          >
            <option value="">Todos os Centros</option>
            {costCenters.map(cc => (
              <option key={cc} value={cc}>{cc}</option>
            ))}
          </select>
          <div className="flex gap-2">
            <button 
              onClick={() => setDateRange('month')}
              className={cn("px-3 py-1.5 text-sm font-medium rounded-lg transition-colors", dateRange === 'month' ? "bg-slate-900 text-white" : "bg-slate-50 text-slate-600 hover:bg-slate-100")}
            >
              Mensal
            </button>
            <button 
              onClick={() => setDateRange('bi-weekly')}
              className={cn("px-3 py-1.5 text-sm font-medium rounded-lg transition-colors", dateRange === 'bi-weekly' ? "bg-slate-900 text-white" : "bg-slate-50 text-slate-600 hover:bg-slate-100")}
            >
              Quinzenal
            </button>
            <button 
              onClick={() => setDateRange('year')}
              className={cn("px-3 py-1.5 text-sm font-medium rounded-lg transition-colors", dateRange === 'year' ? "bg-slate-900 text-white" : "bg-slate-50 text-slate-600 hover:bg-slate-100")}
            >
              Anual
            </button>
            <button 
              onClick={() => setDateRange('custom')}
              className={cn("px-3 py-1.5 text-sm font-medium rounded-lg transition-colors", dateRange === 'custom' ? "bg-slate-900 text-white" : "bg-slate-50 text-slate-600 hover:bg-slate-100")}
            >
              Personalizado
            </button>
          </div>
        </div>

        {dateRange !== 'custom' ? (
          <div className="flex items-center gap-4">
            <button onClick={handlePrev} className="p-1 hover:bg-slate-100 rounded-full transition-colors">
              <ChevronLeft size={20} className="text-slate-600" />
            </button>
            <span className="text-slate-800 font-medium min-w-[140px] text-center">
              {dateRange === 'year' 
                ? format(currentDate, 'yyyy') 
                : dateRange === 'bi-weekly'
                  ? `${currentDate.getDate() <= 15 ? '1ª Quinzena' : '2ª Quinzena'} - ${format(currentDate, 'MMM/yy', { locale: ptBR })}`
                  : format(currentDate, 'MMMM/yyyy', { locale: ptBR })}
            </span>
            <button onClick={handleNext} className="p-1 hover:bg-slate-100 rounded-full transition-colors">
              <ChevronRight size={20} className="text-slate-600" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <input 
              type="date" 
              value={format(customStart, 'yyyy-MM-dd')}
              onChange={(e) => setCustomStart(new Date(e.target.value))}
              className="px-3 py-1.5 border border-slate-200 rounded-lg text-sm"
            />
            <span className="text-slate-400">até</span>
            <input 
              type="date" 
              value={format(customEnd, 'yyyy-MM-dd')}
              onChange={(e) => setCustomEnd(new Date(e.target.value))}
              className="px-3 py-1.5 border border-slate-200 rounded-lg text-sm"
            />
          </div>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-200 flex justify-between items-center">
          <div>
            <h3 className="font-semibold text-slate-800 text-lg">DRE Gerencial</h3>
            <p className="text-sm text-slate-500">
              {format(start, 'dd/MM/yyyy')} até {format(end, 'dd/MM/yyyy')}
            </p>
          </div>
          <button 
            onClick={handleExportPDF}
            className="flex items-center gap-2 text-sm font-medium text-red-600 hover:text-red-700 border border-red-200 hover:bg-red-50 px-4 py-2 rounded-lg transition-colors"
          >
            <FileText size={18} />
            Exportar PDF
          </button>
        </div>
        
        <div className="p-0">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 font-medium">
              <tr>
                <th className="px-6 py-3 text-left w-2/3">Descrição</th>
                <th className="px-6 py-3 text-right">Valor</th>
                <th className="px-6 py-3 text-right">%</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.map((row, index) => {
                const grossRevenue = data[0].value;
                const percent = grossRevenue !== 0 ? (row.value / grossRevenue) * 100 : 0;
                
                return (
                  <tr 
                    key={index} 
                    className={cn(
                      "hover:bg-slate-50 transition-colors",
                      row.isHeader ? "bg-slate-100 font-bold text-slate-800" : "",
                      row.isTotal ? "bg-slate-50 font-bold border-t border-slate-200" : "",
                      row.isBottomLine ? "bg-slate-900 text-white hover:bg-slate-800" : ""
                    )}
                  >
                    <td className={cn(
                      "px-6 py-3",
                      row.isHeader ? "uppercase text-xs tracking-wider" : "",
                      row.isTotal ? "text-slate-900 pl-8" : "text-slate-600",
                      row.isBottomLine ? "text-white text-lg" : ""
                    )}>
                      {row.label}
                    </td>
                    <td className={cn(
                      "px-6 py-3 text-right font-mono",
                      row.isBottomLine ? "text-emerald-400 font-bold text-lg" : (row.value < 0 ? "text-red-600" : "text-slate-900")
                    )}>
                      {formatCurrency(row.value)}
                    </td>
                    <td className={cn(
                      "px-6 py-3 text-right text-xs text-slate-400",
                      row.isBottomLine ? "text-slate-300" : ""
                    )}>
                      {Math.abs(percent).toFixed(1)}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
