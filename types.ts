
export interface FreteLojaFaixa {
  maxKg: number;
  valor: number;
}

export interface CustoFinanceiro {
  id: string;       // chave única, ex: 'PIX_QRCODE', 'CREDITO_6X'
  nome: string;     // nome exibido, ex: 'PIX QRCODE', 'Cartão de Crédito 6x'
  taxa: number;     // percentual, ex: 0.01 ou 6.80
  grupo: string;    // agrupamento, ex: 'Pagamentos Diversos', 'Duplicata', 'Pagseguro'
}

export interface AppConfig {
  vendedoresMap: Record<string, string>;
  fretePorKg: number;
  metasMensais: Record<string, number>;
  // Novos Toggles de Funcionalidade para Auditoria Estrita
  autoIgnoreDuplicates: boolean;
  strictMarginAlert: boolean;
  allowHistoricalLogisticsUpdate: boolean;
  autoDetectStatusOnImport: boolean;
  // Dados da Empresa
  empresa?: {
    nome: string;
    cnpj: string;
    endereco: string;
    telefone: string;
    email: string;
  };
  // Centros de Custo (Estrutura de 3 níveis: Master > Grupo > Subgrupo/Nome)
  centrosCusto?: { 
    id: string; 
    nome: string; 
    tipo: 'fixo' | 'variavel'; 
    fluxo: 'receita' | 'despesa'; 
    master: 'Administrativo' | 'Comercial' | 'Financeiro' | 'Outros';
    grupo: string; // Ex: Pessoal, Impostos, etc.
  }[];
  // Auditoria de Custos
  defaultTaxRate: number;      // Ex: 18%
  defaultRoyaltyRate: number;  // Ex: 3%
  // Tabela de Frete (configurável por modalidade)
  freteClienteKgRate: number;    // R$ por kg — entrega no cliente padrão
  freteClienteMin: number;       // valor mínimo — entrega no cliente padrão
  freteClienteVipMin: number;    // valor mínimo — entrega cliente VIP
  freteClienteVipKgRate: number; // R$ por kg — entrega cliente VIP
  freteLojaFaixas: FreteLojaFaixa[]; // faixas por peso — retirada na loja
  freteLojaAcimaTon: number;     // R$/ton para pesos acima da última faixa
  // Custos Financeiros (configurável por forma de pagamento)
  custosFinanceiros: CustoFinanceiro[];
}

export interface AjusteExtra {
  id: string;
  descricao: string;
  valor: number;
  tipo: 'credito' | 'debito';
  pedidoMU?: string;
  data: string;
}

export interface HistoricoAjusteMargem {
  id: string;
  pedidoId: string;
  valor: number;
  tipoAjuste: string;
  data: string;
  usuario?: string;
  descricao?: string;
}

export interface OcorrenciaDevolucao {
  id: string;
  pedidoOriginalId: string;
  pedidoSubstitutoId: string;
  diferencaMargem: number;
  mesReferenciaOriginal?: string;
  dataRegistro?: string;
  statusValidacao?: 'PENDENTE' | 'VALIDADO'; 
  valorEstornoManual?: number; // Novo campo para edição manual
}

export interface FreteLog {
  mu: string;
  custoCobrado: number;
  custoReal: number;
  divergencia: number;
  status: string;
  jaEntregue: boolean;
  pesoReal?: number;
  modalidade?: string;
  erroFaixaDetalhe?: string;
  vazamentoFrete?: number;
  lucroLiquido?: number;
  saldoPedidoLogistico?: number; // Novo campo
}

export interface CancelamentoLog {
  mu: string;
  valor: number;      // Deprecated in favor of precoTotal
  margem: number;     // Corresponds to the primary deduction margin
  margemOriginalPlanilha: number;
  status: string; 
  origem: string;
  dataFat?: string;
  dataCanc?: string;
  dataDev?: string;
  // New fields for extended audit
  vendedor?: string;
  totalPedido?: number;
  precoTotal?: number;
  margemSfrete?: number;
  margemCfrete?: number;
}

export interface Pedido {
  id: string;
  data: string;
  canal: string;
  vendedor: string;
  total: number;
  frete: number;
  isCancelado?: boolean;
  isOcorrencia?: boolean;
  idPedidoMestre?: string;
  margemInicial?: number; // Adicionado
  margemOriginal: number;
  margemOriginalPct: number;
  credito: number;
  debito: number;
  margemAjustada: number;
  confirmado: boolean;
  qtdCobrancasFrete?: number; // Adicionado
  origemMargemCancelado?: string; // Adicionado
  
  // Logística (Fechamento Bi-semanal)
  custoFreteReal?: number;
  custoRota?: number;
  custoTotalLogistico?: number;
  pesoReal?: number;
  creditoMontagens?: number;
  debitoMontagens?: number;
  saldoPedidoLogistico?: number;
  vazamentoFrete?: number;
  modalidadeAutodetect?: string;
  modalidadeManual?: string;
  erroFaixaDetalhe?: string;
  
  statusEntrega?: string;
  isDivergente?: boolean;
  valorApoio?: number;
  margemDeduzidaCancelamento?: number;
  margemDeduzidaDevolucao?: number;
  isDevolvido?: boolean;
  alertaFreteDuplicado?: boolean;
  freteConsumido?: boolean;       // true após planilha de frete importada para este pedido
  custoFreteAcumulado?: number;   // soma dos custos caso o frete seja parcelado em 2 importações
  pesoKg?: number;
  mkt?: number;
  cac?: number;
  filial?: string;
  statusOcorrencia?: string;
  tipoOcorrencia?: string;
  // Venda paga com crédito de devolução: conta no faturamento, sem comissão ao vendedor
  usouCredito?: boolean;
  muOrigemCredito?: string; // MU da devolução que gerou o crédito

  
  
  // Novos campos opcionais para auditoria profunda (se vierem na planilha)
  cmv?: number; // Custo da Mercadoria Vendida
  royaltiesCobrados?: number;
  taxaFinanceiraCobrada?: number;
  totalFranquia?: number;
  totalTelevendas?: number;
  isCadastroInconsistente?: boolean; // Novo: para regras de partilha de frete Televendas
}

export interface MesConferencia {
  mesReferencia: string;
  pedidos: Pedido[];
  ajustesExtras: AjusteExtra[];
  historicoAjustes: HistoricoAjusteMargem[]; // Adicionado
  ocorrencias: OcorrenciaDevolucao[]; // Adicionado
  freteLogs?: FreteLog[]; // Estado Isolado
  cancelamentosLogs?: CancelamentoLog[]; // Estado Isolado
  devolvidosLogs?: CancelamentoLog[]; // Estado Isolado
}

export interface HistoricoConsolidado {
  meses: MesConferencia[];
}

export interface ContaPagar {
  id: string;
  dataCadastro: string;
  dataPagamento: string;
  beneficiario: string;
  valor: number;
  pago: boolean;
  centroCustoId?: string;
  categoriaId?: string; // ID do grupo master/categoria
  subgrupo?: string;
  observacao?: string;
}

export interface Recebimento {
  id: string;
  dataCadastro: string;
  dataRecebimento: string;
  origem: string;
  valor: number;
  recebido: boolean;
  centroCustoId?: string;
  subgrupo?: string;
}

// Interface para a Calculadora Volátil de Auditoria
export interface AuditItem {
  id: string;
  mu: string;
  data: string;
  vendedor: string;
  totalVenda: number;
  peso: number;
  margemPlanilhaPct: number; // Margem bruta % vinda do excel
  margemPlanilhaR$: number;   // Margem R$ vinda do excel (para comparação)
  categoria: 'TELEVENDAS' | 'PROMO' | 'NORMAL' | 'OUTRO';
  totalFranquia?: number;
  totalTelevendas?: number;

  // Financeiro
  custoFinanceiroPlanilha: number;
  taxaFinanceiraCobrada?: number;
  formaPagamentoSelecionada: string; // Key do PaymentRates ou 'MISTO'
  splitDetails?: { method: string; value: number }[]; // Para pagamentos mistos
  taxaTeoricaPct: number; // Média ponderada se for misto
  custoFinanceiroTeorico: number;
  diffFinanceiro: number;
  statusFinanceiro: 'ok' | 'divergente' | 'pendente';

  // Frete
  freteCobrado: number;
  tipoEntrega: 'LOJA' | 'CLIENTE';
  freteTeorico: number;
  diffFrete: number; // Cobrado - Teorico
  splitFreteABC: number; // Se televendas e lucro no frete, 25% vai pra ABC
  statusFrete: 'ok' | 'lucro' | 'prejuizo';

  // Resultado
  receitaBaseProduto: number; // Valor calculado da base do produto (Ex: 8% do VendaProduto)
  saldoFreteFinal: number; // diffFrete - splitFreteABC
  royaltiesCobrados?: number;
  royaltiesTeorico: number; // 3% sobre produto (Exceto televendas)
  diffRoyalties?: number;
  resultadoLiquido: number; // O nosso cálculo final
  
  // Comparação Final
  diffResultadoR$: number; // Nosso calculo - Margem Planilha R$
  diffResultadoPct: number;
  statusResultado: 'ok' | 'erro';
}

export type PageId = 
  | 'dashboard' 
  | 'conferencia' 
  | 'cancelados' 
  | 'devolvidos' 
  | 'ocorrencias'
  | 'ajustes-varios' 
  | 'frete'
  | 'ajustes' 
  | 'analise-vendedor' 
  | 'comissao' 
  | 'horas'
  | 'contas-pagar' 
  | 'fluxo-caixa' 
  | 'dre' 
  | 'auditoria-custos' // Nova Página
  | 'configuracao'
  | 'fin-dashboard'
  | 'fin-payable'
  | 'fin-receivable'
  | 'fin-overdue'
  | 'fin-cashflow'
  | 'fin-dre';

export type SortDirection = 'asc' | 'desc' | null;

export interface SortConfig {
  key: keyof Pedido;
  direction: SortDirection;
}
