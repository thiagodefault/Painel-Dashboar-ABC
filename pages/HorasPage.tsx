
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  FileUp, Search, ShieldCheck, CheckCircle2, FileIcon,
  IdCard, AlertOctagon, Printer, Fingerprint, AlertTriangle, Users, Database, CalendarRange, Clock, AlertCircle, FilePlus, FileDown, UploadCloud
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

// --- MODELO DE DADOS ---
type Punch = { id: string; dayISO: string; time: string; nsr: string };
type Person = { 
  name: string; 
  ids: string[]; // Aliases canonicalizados (12 digits)
};
type Justification = { type: string; fileUrl?: string; filename?: string };
type Store = {
  people: Person[];
  punches: Punch[];
  justifications: Record<string, Justification>;
  lastImport?: { 
    file: string; 
    stats: { punches: number; users: number; range: string } 
  };
};

// --- MOTOR DE PARSING ---
const canon12 = (d: string) => d.replace(/\D/g, '').padStart(12, '0').slice(-12);
const RX_CADASTRO = /^\d{9}5\d{8}\d{4}[IAE](\d{12})([A-ZÀ-Üa-z\s\-\']+)/i;
const RX_BATIDA = /^(\d{9})3(\d{8})(\d{4})(\d{12})/;

const getWeekDay = (iso: string) => {
  const d = new Date(iso + 'T12:00:00Z');
  const days = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB'];
  return isNaN(d.getTime()) ? '' : days[d.getDay()];
};

export const HorasPage: React.FC = () => {
  const [store, setStore] = useState<Store>(() => {
    const saved = localStorage.getItem('abc_ponto_v10');
    const parsed = saved ? JSON.parse(saved) : null;
    return parsed ? { ...parsed, justifications: parsed.justifications || {} } : { people: [], punches: [], justifications: {} };
  });

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7)); 
  const [activePersonId, setActivePersonId] = useState<string | null>(null);
  
  const [justModal, setJustModal] = useState<{ iso: string, pId: string } | null>(null);
  const [justType, setJustType] = useState('Atestado Médico');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSaveJustification = (file?: File) => {
    if (!justModal) return;
    const key = `${justModal.pId}_${justModal.iso}`;
    const cb = (fUrl?: string, fName?: string) => {
        setStore(prev => ({
           ...prev,
           justifications: {
              ...prev.justifications,
              [key]: { type: justType, fileUrl: fUrl, filename: fName }
           }
        }));
        setJustModal(null);
    };

    if (file) {
      if (file.size > 2 * 1024 * 1024) { alert('Arquivo muito grande! (Max 2MB)'); return; }
      const reader = new FileReader();
      reader.onload = (e) => cb(e.target?.result as string, file.name);
      reader.readAsDataURL(file);
    } else {
      cb();
    }
  };

  // Efeito corrigido para salvar apenas quando o 'store' mudar
  useEffect(() => {
    localStorage.setItem('abc_ponto_v10', JSON.stringify(store));
  }, [store]);

  const handleImportAFD = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.readAsText(file, "ISO-8859-1"); 
    
    reader.onload = (e) => {
      const content = e.target?.result as string;
      const lines = content.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 20);
      
      const newPunches: Punch[] = [];
      const userMap = new Map<string, string>(); 
      const foundMonths = new Set<string>();

      lines.forEach((raw) => {
        const userMatch = raw.match(RX_CADASTRO);
        if (userMatch) {
          const id = canon12(userMatch[1]);
          const name = userMatch[2].trim().toUpperCase();
          if (name.length > 2) userMap.set(id, name);
          return;
        }

        const punchMatch = raw.match(RX_BATIDA);
        if (punchMatch) {
          const [, nsr, ddmmyyyy, hhmm, idRaw] = punchMatch;
          const dayISO = `${ddmmyyyy.slice(4, 8)}-${ddmmyyyy.slice(2, 4)}-${ddmmyyyy.slice(0, 2)}`;
          foundMonths.add(`${ddmmyyyy.slice(4, 8)}-${ddmmyyyy.slice(2, 4)}`);
          newPunches.push({
            nsr, dayISO,
            time: `${hhmm.slice(0, 2)}:${hhmm.slice(2, 4)}`,
            id: canon12(idRaw)
          });
        }
      });

      if (newPunches.length > 0) {
        setStore(prev => {
          const people = [...prev.people];
          userMap.forEach((name, id) => {
            let person = people.find(p => p.name === name);
            if (!person) people.push({ name, ids: [id] });
            else if (!person.ids.includes(id)) person.ids.push(id);
          });

          const existingNsrs = new Set(prev.punches.map(p => p.nsr));
          const filteredNew = newPunches.filter(p => !existingNsrs.has(p.nsr));
          const allPunches = [...prev.punches, ...filteredNew];
          const allDates = allPunches.map(p => p.dayISO).sort();
          const range = allDates.length > 0 ? `${allDates[0]} até ${allDates[allDates.length-1]}` : "N/A";

          return {
            people,
            punches: allPunches,
            lastImport: { file: file.name, stats: { punches: newPunches.length, users: userMap.size, range } }
          };
        });
      }
    };
    event.target.value = '';
  };

  const auditData = useMemo(() => {
    const punchesInMonth = store.punches.filter(p => p.dayISO.startsWith(selectedMonth));
    const uniqueIdsInMonth = Array.from(new Set<string>(punchesInMonth.map(p => p.id)));

    const employees = uniqueIdsInMonth.map(id => {
      const person = store.people.find(p => p.ids.includes(id));
      return { id, name: person ? person.name : `COLABORADOR ${id.slice(-6)}`, isResolved: !!person };
    });

    const filtered = employees
      .filter(e => e.name.includes(searchTerm.toUpperCase()) || e.id.includes(searchTerm))
      .sort((a, b) => a.name.localeCompare(b.name));

    return { employees: filtered, stats: { totalGlobal: store.punches.length, idsInMonth: uniqueIdsInMonth.length } };
  }, [store, selectedMonth, searchTerm]);

  const activeEmployee = auditData.employees.find(e => e.id === activePersonId);
  const punchesForDisplay = useMemo(() => {
    if (!activePersonId) return [];
    return store.punches
      .filter(p => p.id === activePersonId && p.dayISO.startsWith(selectedMonth))
      .sort((a, b) => a.dayISO.localeCompare(b.dayISO) || a.time.localeCompare(b.time));
  }, [activePersonId, store.punches, selectedMonth]);

  const calculateDayMins = (p: Punch[]) => {
    if (p.length < 2) return 0;
    let total = 0;
    for (let i = 0; i < p.length - 1; i += 2) {
      const [h1, m1] = p[i].time.split(':').map(Number);
      const [h2, m2] = p[i+1].time.split(':').map(Number);
      total += (h2 * 60 + m2) - (h1 * 60 + m1);
    }
    return total;
  };

  const employeeSummary = useMemo(() => {
    if (!activePersonId || !activeEmployee) return null;
    let expectedMins = 0;
    let workedMins = 0;
    let missingDaysCount = 0;
    
    const year = parseInt(selectedMonth.split('-')[0]);
    const month = parseInt(selectedMonth.split('-')[1]);
    const lastDay = new Date(year, month, 0).getDate();

    for (let i = 1; i <= lastDay; i++) {
        const day = i.toString().padStart(2, '0');
        const iso = `${selectedMonth}-${day}`;
        const dp = store.punches.filter(p => p.id === activePersonId && p.dayISO === iso);
        const mins = calculateDayMins(dp);
        const isSunday = getWeekDay(iso) === 'DOM';
        const isSaturday = getWeekDay(iso) === 'SAB';
        
        const justKey = `${activePersonId}_${iso}`;
        const just = store.justifications?.[justKey];
        
        const expected = isSunday ? 0 : (isSaturday ? 7 * 60 : 8 * 60);
        expectedMins += expected;
        
        if (just && (just.type === 'Atestado Médico' || just.type === 'Falta Justificada' || just.type === 'Folga')) {
             if (just.type === 'Atestado Médico' || just.type === 'Falta Justificada') {
                 workedMins += expected; 
             }
        } else {
             workedMins += mins;
             if (!isSunday && mins === 0 && dp.length === 0) {
                 missingDaysCount++;
             }
        }
    }
    
    const balanceMins = workedMins - expectedMins;
    const formatHrs = (m: number) => `${m < 0 ? '-' : ''}${Math.floor(Math.abs(m)/60).toString().padStart(2, '0')}h${(Math.abs(m)%60).toString().padStart(2, '0')}`;
    
    return {
       totalWorked: formatHrs(workedMins),
       totalExpected: formatHrs(expectedMins),
       balance: formatHrs(balanceMins),
       isPositive: balanceMins >= 0,
       missingDays: missingDaysCount,
       workedMins, expectedMins
    };
  }, [activePersonId, store, selectedMonth, activeEmployee]);

  const handlePrintPDF = () => {
    if (!activeEmployee) return;

    const doc = new jsPDF('p', 'pt', 'a4');
    const totalPagesExp = '{totalPages}';
    
    const year = parseInt(selectedMonth.split('-')[0]);
    const month = parseInt(selectedMonth.split('-')[1]);
    const lastDay = new Date(year, month, 0).getDate();
    
    doc.setFontSize(26);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(60, 60, 60);
    doc.text("Espelho", 40, 50);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(20);
    doc.text("de Ponto Eletrônico", 40, 72);
    
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(227, 6, 19); 
    doc.text(`DE 01/${selectedMonth.split('-')[1]}/${year} ATÉ ${lastDay}/${selectedMonth.split('-')[1]}/${year}`, doc.internal.pageSize.getWidth() - 40, 72, { align: "right" });
    
    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.5);
    doc.line(40, 85, doc.internal.pageSize.getWidth() - 40, 85);
    
    doc.setFontSize(8);
    doc.setTextColor(50, 50, 50);
    let y = 100;
    const dy = 16;

    doc.setFont("helvetica", "bold"); doc.text("EMPRESA: ", 40, y); doc.setFont("helvetica", "normal"); doc.text("ABC DA CONSTRUÇÃO ITU LTDA", 90, y);
    doc.setFont("helvetica", "bold"); doc.text("CNPJ: ", 320, y); doc.setFont("helvetica", "normal"); doc.text("43.717.337/0001-27", 350, y);
    doc.setFont("helvetica", "bold"); doc.text("CEI: ", 460, y); doc.setFont("helvetica", "normal"); doc.text("", 480, y);
    doc.line(40, y + 4, 555, y + 4); y += dy;
    
    doc.setFont("helvetica", "bold"); doc.text("ENDEREÇO: ", 40, y); doc.setFont("helvetica", "normal"); doc.text("- - - -", 95, y);
    doc.line(40, y + 4, 555, y + 4); y += dy;

    doc.setFont("helvetica", "bold"); doc.text("NOME: ", 40, y); doc.setFont("helvetica", "normal"); doc.text(activeEmployee.name, 75, y);
    doc.setFont("helvetica", "bold"); doc.text("PIS/PASEP: ", 320, y); doc.setFont("helvetica", "normal"); doc.text(activeEmployee.id || "", 375, y);
    doc.setFont("helvetica", "bold"); doc.text("ADMISSÃO: ", 460, y); doc.setFont("helvetica", "normal"); doc.text("06/04/2024", 510, y);
    doc.line(40, y + 4, 555, y + 4); y += dy;

    doc.setFont("helvetica", "bold"); doc.text("CENTRO DE CUSTO: ", 40, y); doc.setFont("helvetica", "normal"); doc.text("", 125, y);
    doc.setFont("helvetica", "bold"); doc.text("CPF: ", 320, y); doc.setFont("helvetica", "normal"); doc.text("", 345, y);
    doc.setFont("helvetica", "bold"); doc.text("MATRÍCULA: ", 460, y); doc.setFont("helvetica", "normal"); doc.text("", 515, y);
    doc.line(40, y + 4, 555, y + 4); y += dy;

    doc.setFont("helvetica", "bold"); doc.text("DEPARTAMENTO: ", 40, y); doc.setFont("helvetica", "normal"); doc.text("DEPARTAMENTO PADRÃO", 115, y);
    doc.setFont("helvetica", "bold"); doc.text("CARGO: ", 460, y); doc.setFont("helvetica", "normal"); doc.text("PADRÃO", 495, y);
    doc.line(40, y + 4, 555, y + 4); 
    
    const tableData = [];
    let sumDurMins = 0;
    let sumExpectedMins = 0;
    for (let i = 1; i <= lastDay; i++) {
        const day = i.toString().padStart(2, '0');
        const iso = `${selectedMonth}-${day}`;
        const dp = punchesForDisplay.filter(p => p.dayISO === iso);
        const mins = calculateDayMins(dp);
        const isSunday = getWeekDay(iso) === 'DOM';
        const isSaturday = getWeekDay(iso) === 'SAB';
        
        const just = store.justifications?.[`${activePersonId}_${iso}`];
        const expected = isSunday ? 0 : (isSaturday ? 7 * 60 : 8 * 60);

        sumExpectedMins += expected;
        
        let dDurMins = mins;
        if (just && (just.type === 'Atestado Médico' || just.type === 'Falta Justificada')) {
            dDurMins += expected;
        }
        sumDurMins += dDurMins;
        
        tableData.push([
            `${day}/${selectedMonth.split('-')[1]} - ${getWeekDay(iso)}`,
            dp.map(p => p.time).join(' '),
            dp[0]?.time || '',
            dp[1]?.time || '',
            dp[2]?.time || '',
            dp[3]?.time || '',
            dp[4]?.time || '',
            dp[5]?.time || '',
            dDurMins > 0 ? `${Math.floor(dDurMins/60).toString().padStart(2,'0')}:${(Math.abs(dDurMins)%60).toString().padStart(2,'0')}` : '',
            isSunday ? '' : (isSaturday ? '00007' : '00008'),
            '', 
            just && (just.type === 'Atestado Médico' || just.type === 'Falta Justificada' || just.type === 'Folga') ? 'D' : '', 
            just ? just.type.toUpperCase() : ''
        ]);
    }
    
    tableData.push([
      'TOTAL DO PERÍODO', '', '', '', '', '', '', '',
      `${Math.floor(sumDurMins/60).toString().padStart(2,'0')}:${(Math.abs(sumDurMins)%60).toString().padStart(2,'0')}`,
      `${Math.floor(sumExpectedMins/60).toString().padStart(2,'0')}:${(Math.abs(sumExpectedMins)%60).toString().padStart(2,'0')}`,
      '', '', ''
    ]);

    
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    autoTable(doc, {
        startY: 185,
        head: [
          [
            { content: 'DIA', rowSpan: 2, styles: { valign: 'middle' } },
            { content: 'MARCAÇÕES REGISTRADAS\nNO PONTO ELETRÔNICO', rowSpan: 2, styles: { valign: 'middle' } },
            { content: 'JORNADA REALIZADA', colSpan: 6, styles: { halign: 'center' } },
            { content: 'DURAÇÃO', rowSpan: 2, styles: { valign: 'middle' } },
            { content: 'CH', rowSpan: 2, styles: { valign: 'middle' } },
            { content: 'TRATAMENTOS EFETUADOS SOBRE OS DADOS ORIGINAIS', colSpan: 3, styles: { halign: 'center' } }
          ],
          [
            'ENT. 1', 'SAÍ. 1', 'ENT. 2', 'SAÍ. 2', 'ENT. 3', 'SAÍ. 3',
            'HORÁRIO', 'OCORR', 'MOTIVO'
          ]
        ],
        body: tableData,
        theme: 'plain',
        styles: { fontSize: 6, halign: 'center', cellPadding: 2, textColor: [50, 50, 50] },
        headStyles: { textColor: [0,0,0], fontStyle: 'bold', fontSize: 5 },
        columnStyles: { 0: { halign: 'left', cellWidth: 50 }, 1: { halign: 'left', cellWidth: 80 } },
        margin: { left: 30, right: 30 },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        willDrawCell: function (data: any) {
            if (data.row.section === 'body') {
                doc.setDrawColor(230, 230, 230);
                doc.setLineWidth(0.5);
                doc.line(data.cell.x, data.cell.y + data.cell.height, data.cell.x + data.cell.width, data.cell.y + data.cell.height);
            }
        },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        didDrawPage: function () {
          const printDate = new Date();
          doc.setFontSize(7);
          doc.setFont("helvetica", "bold");
          doc.setTextColor(227, 6, 19); 
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          doc.text(`Página ${(doc.internal as any).getNumberOfPages().toString().padStart(2, '0')} de ${totalPagesExp}`, 555, 30, { align: 'right' });
          doc.setFont("helvetica", "normal");
          doc.setTextColor(150, 150, 150);
          const dateStr = `${printDate.toLocaleDateString('pt-BR')} às ${printDate.toLocaleTimeString('pt-BR', {hour: '2-digit', minute:'2-digit'})}`;
          doc.text(`Emitido em ${dateStr}`, 555, 40, { align: 'right' });
        }
    });
    
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let finalY = (doc as any).lastAutoTable.finalY + 15;
    
    if (finalY + 120 > doc.internal.pageSize.getHeight()) {
      doc.addPage();
      finalY = 80;
    }

    doc.setFontSize(7);
    doc.setTextColor(150, 150, 150);
    doc.text("(I)=Incluído, (P)=Pré-assinalado, (D)=Desconsiderado", 40, finalY);
    
    doc.setFontSize(14);
    doc.setTextColor(80, 80, 80);
    doc.text("Horários Contratuais\ndo Empregado", 40, finalY + 25);
    
    autoTable(doc, {
      startY: finalY + 45,
      head: [['CÓDIGO DO HORÁRIO(CH)', 'ENT', 'SAI', 'ENT', 'SAI']],
      body: [
        ['00008', '09:00', '12:00', '13:00', '18:00'],
        ['00007', '09:00', '13:00', '', '']
      ],
      theme: 'plain',
      styles: { fontSize: 7, textColor: [50, 50, 50], cellPadding: 2 },
      headStyles: { fontStyle: 'bold', fontSize: 6, textColor: [0,0,0] },
      margin: { left: 40 },
      tableWidth: 250,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      willDrawCell: function (data: any) {
          if (data.row.section === 'body' || data.row.section === 'head') {
              doc.setDrawColor(200, 200, 200);
              doc.setLineWidth(0.5);
              doc.line(data.cell.x, data.cell.y + data.cell.height, data.cell.x + data.cell.width, data.cell.y + data.cell.height);
          }
      }
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const signY = (doc as any).lastAutoTable.finalY + 60;
    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.5);
    doc.line(100, signY, 260, signY);
    doc.setFontSize(7);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 100, 100);
    doc.text(activeEmployee.name, 180, signY + 12, { align: "center" });
    
    doc.line(340, signY, 500, signY);
    doc.text("ABC DA CONSTRUÇÃO ITU LTDA", 420, signY + 12, { align: "center" });

    if (typeof doc.putTotalPages === 'function') {
      doc.putTotalPages(totalPagesExp);
    }

    doc.save(`Espelho_${activeEmployee.name.replace(/\s+/g, '_')}_${selectedMonth}.pdf`);
  };

  const handleExportExcel = () => {
    if (!activeEmployee) return;

    const year = parseInt(selectedMonth.split('-')[0]);
    const month = parseInt(selectedMonth.split('-')[1]);
    const lastDay = new Date(year, month, 0).getDate();
    
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const sheetData: any[][] = [
      ["ESPELHO DE PONTO ELETRÔNICO", "", "", "", "", "", "COMPETÊNCIA:", selectedMonth],
      ["NOME:", activeEmployee.name, "", "", "PIS/PASEP:", activeEmployee.id],
      ["EMPRESA:", "ABC DA CONSTRUÇÃO ITU LTDA", "", "", "CNPJ:", "43.717.337/0001-27"],
      [],
      [
        "DIA", "ENT. 1", "SAÍ. 1", "ENT. 2", "SAÍ. 2", "ENT. 3", "SAÍ. 3", "DURAÇÃO", "CH", "STATUS"
      ]
    ];
    
    let sumDurMins = 0;
    let sumExpectedMins = 0;
    const punchesForDisplay = store.punches.filter(p => p.id === activePersonId && p.dayISO.startsWith(selectedMonth));

    for (let i = 1; i <= lastDay; i++) {
        const day = i.toString().padStart(2, '0');
        const iso = `${selectedMonth}-${day}`;
        const dp = punchesForDisplay.filter(p => p.dayISO === iso);
        const mins = calculateDayMins(dp);
        const isSunday = getWeekDay(iso) === 'DOM';
        const isSaturday = getWeekDay(iso) === 'SAB';
        
        const just = store.justifications?.[`${activePersonId}_${iso}`];
        const expected = isSunday ? 0 : (isSaturday ? 7 * 60 : 8 * 60);

        sumExpectedMins += expected;
        
        let dDurMins = mins;
        if (just && (just.type === 'Atestado Médico' || just.type === 'Falta Justificada')) {
            dDurMins += expected;
        }
        sumDurMins += dDurMins;
        
        sheetData.push([
            `${day}/${selectedMonth.split('-')[1]} - ${getWeekDay(iso)}`,
            dp[0]?.time || '',
            dp[1]?.time || '',
            dp[2]?.time || '',
            dp[3]?.time || '',
            dp[4]?.time || '',
            dp[5]?.time || '',
            dDurMins > 0 ? `${Math.floor(dDurMins/60).toString().padStart(2,'0')}:${(Math.abs(dDurMins)%60).toString().padStart(2,'0')}` : '',
            isSunday ? '' : (isSaturday ? '07:00' : '08:00'),
            just ? just.type.toUpperCase() : ''
        ]);
    }
    
    sheetData.push([]);
    sheetData.push([
      "TOTAL DO PERÍODO", "", "", "", "", "", "",
      `${Math.floor(sumDurMins/60).toString().padStart(2,'0')}:${(Math.abs(sumDurMins)%60).toString().padStart(2,'0')}`,
      `${Math.floor(sumExpectedMins/60).toString().padStart(2,'0')}:${(Math.abs(sumExpectedMins)%60).toString().padStart(2,'0')}`,
      ""
    ]);

    const worksheet = XLSX.utils.aoa_to_sheet(sheetData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Folha de Ponto");
    XLSX.writeFile(workbook, `Espelho_${activeEmployee.name.replace(/\s+/g, '_')}_${selectedMonth}.xlsx`);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-8 rounded-[2.5rem] border border-slate-200 shadow-xl flex flex-col md:flex-row justify-between items-center gap-6">
        <div className="flex items-center gap-5">
          <div className="bg-[#E30613] p-4 rounded-2xl shadow-lg"><ShieldCheck className="text-white w-6 h-6" /></div>
          <div>
            <h2 className="text-2xl font-black uppercase text-[#0A1121]">Folha de Ponto</h2>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest bg-slate-50 px-3 py-1 rounded-full">Competência: {selectedMonth}</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <input type="month" value={selectedMonth} onChange={e => { setSelectedMonth(e.target.value); setActivePersonId(null); }} className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 text-xs font-black outline-none" />
          <label className="flex items-center gap-3 px-8 py-4 bg-[#E30613] text-white rounded-2xl font-black text-[10px] uppercase shadow-[0_10px_40px_-10px_rgba(227,6,19,0.5)] cursor-pointer hover:scale-105 active:scale-95 transition-all">
            <UploadCloud className="w-5 h-5" /> Importar Arquivo
            <input type="file" className="hidden" onChange={handleImportAFD} />
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        <div className="bg-white border border-slate-200 rounded-[2.5rem] p-6 shadow-sm min-h-[60vh] flex flex-col">
          <div className="relative mb-6">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300" />
            <input type="text" placeholder="Buscar..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="w-full pl-10 pr-4 py-3 bg-slate-50 border rounded-xl text-xs font-bold outline-none" />
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto pr-2 custom-scrollbar">
            {auditData.employees.map(e => (
              <button key={e.id} onClick={() => setActivePersonId(e.id)} className={`w-full text-left p-4 rounded-2xl transition-all border ${activePersonId === e.id ? 'bg-[#0A1121] text-white' : 'bg-slate-50 text-slate-600'}`}>
                <p className="text-[10px] font-black uppercase truncate">{e.name}</p>
                <p className="text-[8px] mt-1 font-bold opacity-60">ID: {e.id}</p>
              </button>
            ))}
          </div>
        </div>
        <div className="lg:col-span-3">
          {activeEmployee ? (
            <div className="space-y-6 animate-in slide-in-from-right-4">
               <div className="bg-white border rounded-[2.5rem] p-8 shadow-xl flex flex-col justify-between items-start gap-4">
                  <div className="flex justify-between items-center w-full">
                     <div className="flex items-center gap-6">
                        <div className="w-16 h-16 bg-slate-50 rounded-3xl flex items-center justify-center border border-slate-100"><IdCard className="text-emerald-500 w-8 h-8" /></div>
                        <div>
                          <h3 className="text-xl font-black uppercase text-slate-900 leading-none">{activeEmployee.name}</h3>
                          <p className="text-[10px] text-slate-400 font-bold uppercase mt-2">PIS: {activeEmployee.id}</p>
                        </div>
                     </div>
                     <div className="flex items-center gap-2 print:hidden">
                       <button onClick={handleExportExcel} className="bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 px-6 py-4 rounded-2xl font-black text-[10px] uppercase flex items-center gap-2 transition-colors"><FileDown className="w-4 h-4" /> EXCEL</button>
                       <button onClick={handlePrintPDF} className="bg-[#0A1121] text-white px-6 py-4 rounded-2xl font-black text-[10px] uppercase flex items-center gap-2 hover:bg-black transition-colors"><Printer className="w-4 h-4 text-[#E30613]" /> PDF</button>
                     </div>
                  </div>
                  <div className="w-full grid grid-cols-2 md:grid-cols-4 gap-4 mt-4 pt-4 border-t border-slate-100">
                     <div>
                       <p className="text-[8px] font-black text-slate-400 uppercase">Empresa</p>
                       <p className="text-[10px] font-bold text-slate-700 truncate">ABC DA CONSTRUÇÃO ITU LTDA</p>
                     </div>
                     <div>
                       <p className="text-[8px] font-black text-slate-400 uppercase">CNPJ</p>
                       <p className="text-[10px] font-bold text-slate-700 truncate">43.717.337/0001-27</p>
                     </div>
                     <div>
                       <p className="text-[8px] font-black text-slate-400 uppercase">Departamento</p>
                       <p className="text-[10px] font-bold text-slate-700 truncate">DEPARTAMENTO PADRÃO</p>
                     </div>
                     <div>
                       <p className="text-[8px] font-black text-slate-400 uppercase">Cargo</p>
                       <p className="text-[10px] font-bold text-slate-700 truncate">PADRÃO</p>
                     </div>
                  </div>
                   {employeeSummary && (
                   <div className="grid grid-cols-2 md:grid-cols-4 w-full gap-4 mt-6">
                     <div className="bg-slate-50 p-4 rounded-3xl border border-slate-100 flex flex-col justify-between">
                       <div className="flex items-center justify-between mb-2"><Clock className="w-4 h-4 text-slate-400"/><span className="text-[9px] font-black uppercase tracking-wider text-slate-400">Total Trabalhado</span></div>
                       <p className="text-2xl font-black text-slate-900">{employeeSummary.totalWorked}</p>
                     </div>
                     <div className="bg-slate-50 p-4 rounded-3xl border border-slate-100 flex flex-col justify-between">
                       <div className="flex items-center justify-between mb-2"><CalendarRange className="w-4 h-4 text-slate-400"/><span className="text-[9px] font-black uppercase tracking-wider text-slate-400">Carga Esperada</span></div>
                       <p className="text-2xl font-black text-slate-900">{employeeSummary.totalExpected}</p>
                     </div>
                     <div className={`p-4 rounded-3xl flex flex-col justify-between ${employeeSummary.isPositive ? 'bg-emerald-50 border border-emerald-100' : 'bg-red-50 border border-red-100'}`}>
                       <div className="flex items-center justify-between mb-2"><CheckCircle2 className={`w-4 h-4 ${employeeSummary.isPositive ? 'text-emerald-500' : 'text-red-500'}`}/><span className={`text-[9px] font-black uppercase tracking-wider ${employeeSummary.isPositive ? 'text-emerald-600' : 'text-red-600'}`}>Saldo do Período</span></div>
                       <p className={`text-2xl font-black ${employeeSummary.isPositive ? 'text-emerald-600' : 'text-red-600'}`}>{employeeSummary.balance}</p>
                     </div>
                     <div className="bg-slate-50 p-4 rounded-3xl border border-slate-100 flex flex-col justify-between">
                       <div className="flex items-center justify-between mb-2"><AlertCircle className="w-4 h-4 text-orange-400"/><span className="text-[9px] font-black uppercase tracking-wider text-slate-400">Ocorrências</span></div>
                       <p className="text-2xl font-black text-slate-900">{employeeSummary.missingDays}</p>
                     </div>
                   </div>
                   )}
                </div>
                <div className="bg-white border rounded-[3rem] shadow-2xl overflow-hidden mt-6">
                  <table className="w-full text-left">
                    <thead className="bg-[#0A1121] text-slate-400 text-[9px] font-black uppercase tracking-widest text-center">
                      <tr>
                        <th className="px-6 py-4 text-left">Dia</th>
                        <th className="px-3 py-4">Ent. 1</th>
                        <th className="px-3 py-4">Saí. 1</th>
                        <th className="px-3 py-4">Ent. 2</th>
                        <th className="px-3 py-4">Saí. 2</th>
                        <th className="px-3 py-4">Ent. 3</th>
                        <th className="px-3 py-4">Saí. 3</th>
                        <th className="px-3 py-4">Duração</th>
                        <th className="px-3 py-4 text-emerald-400">CH</th>
                        <th className="px-3 py-4 text-slate-400">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {punchesForDisplay.length > 0 && Array.from({length: 31}, (_, i) => {
                        const dayNum = i + 1;
                        if (dayNum > new Date(parseInt(selectedMonth.split('-')[0]), parseInt(selectedMonth.split('-')[1]), 0).getDate()) return null;
                        
                        const day = dayNum.toString().padStart(2, '0');
                        const iso = `${selectedMonth}-${day}`;
                        const dp = punchesForDisplay.filter(p => p.dayISO === iso);
                        const mins = calculateDayMins(dp);
                        const isSunday = getWeekDay(iso) === 'DOM';
                        const isSaturday = getWeekDay(iso) === 'SAB';
                        
                        const expected = isSunday ? 0 : (isSaturday ? 7 * 60 : 8 * 60);
                        const just = store.justifications?.[`${activePersonId}_${iso}`];
                        const isAtestadoOrFJ = just && (just.type === 'Atestado Médico' || just.type === 'Falta Justificada');
                        let dDur = mins;
                        if (isAtestadoOrFJ) dDur += expected;
                        
                        const hasOddPunches = dp.length > 0 && dp.length % 2 !== 0;
                        const hasMissingDeltas = !isSunday && !just && mins < expected;
                        const isError = hasOddPunches || hasMissingDeltas;
                        
                        return (
                          <tr key={iso} onClick={() => { if (!isSunday && activeEmployee) setJustModal({ iso, pId: activeEmployee.id }) }} className={`transition-colors cursor-pointer border-b border-slate-100 last:border-0 ${isError ? 'bg-red-50 hover:bg-red-100' : (isSunday ? 'bg-slate-50/50 hover:bg-slate-100' : 'hover:bg-slate-50')}`}>
                            <td className="px-6 py-3 font-bold text-[10px] text-slate-500 whitespace-nowrap">
                              {day}/{selectedMonth.split('-')[1]} - <span className="opacity-70">{getWeekDay(iso)}</span>
                            </td>
                            <td className={`px-3 py-3 text-center font-bold text-[11px] ${dp[0] ? 'text-slate-900' : 'text-slate-300'}`}>{dp[0]?.time || '--:--'}</td>
                            <td className={`px-3 py-3 text-center font-bold text-[11px] ${dp[1] ? 'text-slate-900' : 'text-slate-300'}`}>{dp[1]?.time || '--:--'}</td>
                            <td className={`px-3 py-3 text-center font-bold text-[11px] ${dp[2] ? 'text-slate-900' : 'text-slate-300'}`}>{dp[2]?.time || '--:--'}</td>
                            <td className={`px-3 py-3 text-center font-bold text-[11px] ${dp[3] ? 'text-slate-900' : 'text-slate-300'}`}>{dp[3]?.time || '--:--'}</td>
                            <td className={`px-3 py-3 text-center font-bold text-[11px] ${dp[4] ? 'text-slate-900' : 'text-slate-300'}`}>{dp[4]?.time || '--:--'}</td>
                            <td className={`px-3 py-3 text-center font-bold text-[11px] ${dp[5] ? 'text-slate-900' : 'text-slate-300'}`}>{dp[5]?.time || '--:--'}</td>
                            <td className={`px-3 py-3 text-center font-black text-[11px] ${dDur > 0 ? 'text-blue-600' : 'text-slate-300'}`}>
                              {dDur > 0 ? `${Math.floor(dDur/60).toString().padStart(2,'0')}:${(Math.abs(dDur)%60).toString().padStart(2,'0')}` : '--:--'}
                              {isAtestadoOrFJ && <span className="block text-[8px] text-emerald-500 mt-0.5">+{expected/60}h {just.type}</span>}
                            </td>
                            <td className="px-3 py-3 text-center font-black text-[10px] text-slate-400">{isSunday ? '--:--' : (isSaturday ? '07:00' : '08:00')}</td>
                            <td className="px-3 py-3 text-center">
                              {just ? (
                                 <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase text-emerald-600 bg-emerald-50 px-2 py-1 rounded-full">{just.type.split(' ')[0]} {just.fileUrl && <FileIcon className="w-3 h-3"/>}</span>
                              ) : (
                                 isError ? <span className="text-[9px] font-black uppercase text-red-500 flex items-center justify-center gap-1"><AlertTriangle className="w-3 h-3"/> REVISAR</span> : null
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    {employeeSummary && (
                    <tfoot className="bg-[#0A1121] text-white">
                      <tr>
                        <td colSpan={7} className="px-6 py-4 font-black text-right text-[10px] uppercase tracking-widest text-slate-400">Total do Período:</td>
                        <td className="px-3 py-4 text-center font-black text-blue-400">{employeeSummary.totalWorked}</td>
                        <td className="px-3 py-4 text-center font-black text-emerald-400">{employeeSummary.totalExpected}</td>
                        <td></td>
                      </tr>
                    </tfoot>
                    )}
                  </table>
               </div>
            </div>
          ) : (
            <div className="bg-white border-2 border-dashed rounded-[3rem] py-64 flex flex-col items-center justify-center text-slate-300">
              <Users className="w-24 h-24 opacity-10 mb-6" /><p className="font-black uppercase text-sm tracking-widest">Selecione um colaborador</p>
            </div>
          )}
        </div>
      </div>

      {justModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="bg-white max-w-sm w-full rounded-[2.5rem] p-8 shadow-2xl relative animate-in zoom-in-95">
            <h3 className="text-xl font-black text-slate-900">Motivo / Tratamento</h3>
            <p className="text-xs font-bold text-slate-400 mt-1 mb-6">Dia: {justModal.iso.split('-').reverse().join('/')}</p>
            
            <div className="space-y-4">
              <div>
                <label className="text-[10px] font-black uppercase text-slate-400 mb-2 block">Selecione o Motivo</label>
                <select value={justType} onChange={(e) => setJustType(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold outline-none text-slate-700">
                   <option value="Atestado Médico">Atestado Médico</option>
                   <option value="Falta Justificada">Falta Justificada</option>
                   <option value="Folga">Folga</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] font-black uppercase text-slate-400 mb-2 block">Anexar Documento (Opcional)</label>
                <input type="file" ref={fileInputRef} className="text-xs font-bold text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200 w-full" accept="image/*,.pdf" />
                <p className="text-[9px] text-slate-400 mt-2">Max 2MB. Arquivo fica salvo na memória do navegador.</p>
              </div>
            </div>

            <div className="flex items-center gap-3 mt-8">
              <button onClick={() => setJustModal(null)} className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-2xl font-black text-xs transition-colors">Cancelar</button>
              <button onClick={() => handleSaveJustification(fileInputRef.current?.files?.[0])} className="flex-1 py-3 bg-[#E30613] hover:bg-red-700 text-white rounded-2xl font-black text-xs transition-colors shadow-lg shadow-red-500/30">Salvar</button>
            </div>
            
            {store.justifications[`${justModal.pId}_${justModal.iso}`] && (
               <button onClick={() => {
                   setStore(prev => {
                       const nj = { ...prev.justifications };
                       delete nj[`${justModal.pId}_${justModal.iso}`];
                       return { ...prev, justifications: nj };
                   });
                   setJustModal(null);
               }} className="w-full mt-4 py-3 bg-white border border-red-200 hover:bg-red-50 text-red-500 rounded-2xl font-black text-xs transition-colors">Remover Justificativa</button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
