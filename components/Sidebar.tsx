
import React from 'react';
import { 
  LayoutDashboard, 
  FileCheck, 
  Settings2, 
  Users, 
  DollarSign, 
  CreditCard, 
  BarChart3, 
  TrendingUp,
  ChevronRight,
  Settings,
  Truck,
  FileX,
  PackageOpen,
  PlusSquare,
  Clock,
  RotateCcw,
  ScanBarcode,
  ChevronDown
} from 'lucide-react';
import { PageId } from '../types';

interface SidebarProps {
  activePage: PageId;
  setActivePage: (page: PageId) => void;
  isOpen: boolean;
  onClose: () => void;
}

interface MenuItem {
  id: PageId | string;
  label: string;
  icon?: any;
  isHeader?: boolean;
  isCollapsible?: boolean;
  children?: MenuItem[];
}

export const Sidebar: React.FC<SidebarProps> = ({ activePage, setActivePage, isOpen, onClose }) => {
  const [openAccordion, setOpenAccordion] = React.useState<string | null>('margem');

  React.useEffect(() => {
    // Keep accordion open if the active page belongs to it
    const activeHeader = menuItems.find(item => 
      item.isHeader && item.children?.some(child => child.id === activePage)
    );
    if (activeHeader && activeHeader.isCollapsible) {
      setOpenAccordion(activeHeader.id as string);
    }
  }, [activePage]);

  const toggleAccordion = (id: string) => {
    setOpenAccordion(prev => prev === id ? null : id);
  };

  const menuItems: MenuItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { 
      id: 'margem', 
      label: 'Margem de Contribuição', 
      isHeader: true,
      isCollapsible: true,
      children: [
        { id: 'conferencia', label: '1. Vendas Base', icon: FileCheck },
        { id: 'cancelados', label: '2. Cancelados', icon: FileX },
        { id: 'devolvidos', label: '3. Devolvidos', icon: PackageOpen },
        { id: 'ocorrencias', label: '4. Ocorrências', icon: RotateCcw },
        { id: 'ajustes-varios', label: '5. Ajustes Manuais', icon: PlusSquare },
        { id: 'frete', label: '6. Gestão de Fretes', icon: Truck },
        { id: 'ajustes', label: 'Validação Final', icon: Settings2 },
        { id: 'auditoria-custos', label: 'Raio-X Custos', icon: ScanBarcode },
      ]
    },
    { 
      id: 'equipe', 
      label: 'Equipe e Vendas', 
      isHeader: true,
      children: [
        { id: 'analise-vendedor', label: 'Análise Vendedor', icon: Users },
        { id: 'comissao', label: 'Comissão', icon: DollarSign },
        { id: 'horas', label: 'Controle de Horas', icon: Clock },
      ]
    },
    { 
      id: 'financeiro', 
      label: 'Financeiro', 
      isHeader: true,
      children: [
        { id: 'fin-dashboard', label: 'Painel Financeiro', icon: LayoutDashboard },
        { id: 'fin-payable', label: 'Contas a Pagar', icon: CreditCard },
        { id: 'fin-receivable', label: 'Contas a Receber', icon: DollarSign },
        { id: 'fin-overdue', label: 'Contas Vencidas', icon: FileX },
        { id: 'fin-cashflow', label: 'Fluxo de Caixa', icon: TrendingUp },
        { id: 'fin-dre', label: 'DRE Gerencial', icon: BarChart3 },
      ]
    },
    {
      id: 'sistema',
      label: 'Sistema',
      isHeader: true,
      children: [
        { id: 'configuracao', label: 'Configurações', icon: Settings },
      ]
    }
  ];

  const renderItem = (item: MenuItem) => {
    if (item.isHeader) {
      if (item.isCollapsible) {
        const isMenuOpen = openAccordion === item.id;
        return (
          <div key={item.id} className="mt-8 mb-2">
            <button 
              onClick={() => toggleAccordion(item.id)}
              className="w-full flex items-center justify-between px-6 focus:outline-none group"
            >
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] group-hover:text-slate-600 transition-colors">{item.label}</p>
              {isMenuOpen ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
            </button>
            <div className={`overflow-hidden transition-[max-height] duration-300 ease-in-out ${isMenuOpen ? 'max-h-[500px]' : 'max-h-0'}`}>
              <div className="mt-2 space-y-1">
                {item.children?.map(child => renderItem(child))}
              </div>
            </div>
          </div>
        );
      }

      return (
        <div key={item.id} className="mt-8 mb-2">
          <p className="px-6 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">{item.label}</p>
          <div className="mt-2 space-y-1">
            {item.children?.map(child => renderItem(child))}
          </div>
        </div>
      );
    }

    const isActive = activePage === item.id;
    const Icon = item.icon;

    return (
      <button
        key={item.id}
        onClick={() => {
          setActivePage(item.id as PageId);
          onClose(); // Auto-fecha no mobile ao clicar
        }}
        className={`w-full flex items-center gap-4 px-6 py-3.5 transition-all duration-300 group relative ${
          isActive 
            ? 'text-[#E30613] bg-red-50/50' 
            : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
        }`}
      >
        {isActive && <div className="absolute left-0 top-0 bottom-0 w-1 bg-[#E30613] rounded-r-full" />}
        <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5px]' : 'stroke-2'}`} />
        <span className={`text-xs font-bold tracking-wide uppercase ${isActive ? 'font-black' : ''}`}>
          {item.label}
        </span>
      </button>
    );
  };

  return (
    <>
      <div 
        className={`fixed inset-0 bg-slate-900/50 z-[60] lg:hidden transition-opacity duration-300 ${isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`} 
        onClick={onClose} 
      />
      <aside className={`fixed lg:sticky top-0 left-0 z-[70] w-80 bg-white border-r border-slate-200 h-[100dvh] flex flex-col shadow-2xl transition-transform duration-300 ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="p-8 border-b border-slate-100 bg-white flex justify-between items-center">
        <div className="flex items-center gap-3">
          <div className="bg-[#E30613] p-2.5 rounded-xl shadow-lg shadow-red-200">
            <BarChart3 className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-900 leading-none tracking-tighter uppercase">ABC ITU</h1>
            <p className="text-[9px] text-red-600 font-black uppercase tracking-[0.2em] mt-1">Gestão Comercial</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto py-6 scrollbar-hide">
        {menuItems.map(item => renderItem(item))}
      </nav>

    </aside>
    </>
  );
};
