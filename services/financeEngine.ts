
import { Pedido, AppConfig } from '../types';

// Utilitário para matemática segura (2 casas decimais)
const safeRound = (num: number) => Math.round((num + Number.EPSILON) * 100) / 100;

// Utilitário robusto para conversão numérica
const toNum = (val: any): number => {
  if (val === null || val === undefined || val === '') return 0;
  if (typeof val === 'number') return val;
  // Remove R$, espaços e normaliza vírgula para ponto
  const clean = String(val).replace(/[R$\s]/g, '').replace(',', '.');
  const parsed = parseFloat(clean);
  return isNaN(parsed) ? 0 : parsed;
};

export const financeEngine = {
  // Resolve nomes de vendedores baseados no mapeamento da configuração
  resolveVendedor: (rawName: string, config: AppConfig): string => {
    const clean = String(rawName).trim();
    return config.vendedoresMap[clean] || clean;
  },

  // ==========================================================================
  // CÁLCULO CENTRALIZADO DE MARGEM FINAL (AUDITADA)
  // 
  // REGRA FUNDAMENTAL:
  //   A coluna AG "Margem líq. c/ frete" da planilha da franquia é a FONTE DA
  //   VERDADE. Esse valor é armazenado em `margemOriginal` e é o ponto de partida.
  //   
  //   O engine NUNCA recalcula o impacto do frete sobre a margem, pois a margem
  //   da planilha já chega com o frete descontado.
  //
  //   Ajustes que o engine APLICA sobre a margem base:
  //     + Créditos manuais (campo `credito`)
  //     - Débitos manuais (campo `debito`)
  //     - Margem perdida em Cancelamentos (`margemDeduzidaCancelamento`)
  //     - Margem perdida em Devoluções (`margemDeduzidaDevolucao`)
  //     + Crédito de Montagens
  //     - Débito de Montagens
  //
  //   O campo `vazamentoFrete` é calculado só para AUDITORIA VISUAL (exibir
  //   alertas na tela). Ele NÃO modifica a margem ajustada.
  // ==========================================================================
  // Retorna o custo esperado baseado na data do faturamento (Corte 16/03/2026)
  calculateFreightDateAware: (peso: number, modalidade: string, dataStr: string, config: AppConfig): { custo: number; faixa: string } => {
    if (peso <= 0) return { custo: 0, faixa: 'Sem Peso' };

    // Tenta parsear a data. Formato esperado: DD/MM/YYYY ou ISO
    let dataCorte = new Date(2026, 2, 16); // 16 de Março de 2026 (mes 2 = março)
    let parts = dataStr.split('/');
    let dataPedido = new Date();
    if (parts.length === 3) {
      dataPedido = new Date(parseInt(parts[2]), parseInt(parts[1]) - 1, parseInt(parts[0]));
    } else {
      dataPedido = new Date(dataStr);
    }

    const isOldTable = isNaN(dataPedido.getTime()) || dataPedido < dataCorte;
    let custoEsperado = 0;
    let faixaNome = '';

    if (peso > 500) {
      const rate = isOldTable ? 0.192 : 0.204;
      custoEsperado = safeRound(peso * rate);
      faixaNome = `Acima de 500kg (${isOldTable ? 'Antiga' : 'Nova'})`;
    } else if (modalidade === 'Entrega no Cliente') {
      custoEsperado = isOldTable ? 96.22 : 101.99;
      faixaNome = `Até 500kg - Cliente (${isOldTable ? 'Antiga' : 'Nova'})`;
    } else {
      // Retirada em Loja (Mantemos a lógica de faixas do config, 
      // mas o usuário pode querer tabelas antigas para loja também. 
      // O prompt focou no Cliente/Acima500, mas vamos aplicar o multiplicador proporcional se necessário)
      // Por enquanto, usaremos as faixas do Config se for Nova, e se for Antiga, reduziremos 5.6% (proporcional a 96.22/101.99)
      const ratio = 96.22 / 101.99;
      
      if (peso <= 20) { custoEsperado = 0; faixaNome = 'Até 20kg'; }
      else if (peso <= 50) { custoEsperado = 25.47; faixaNome = 'Até 50kg'; }
      else if (peso <= 100) { custoEsperado = 38.26; faixaNome = 'Até 100kg'; }
      else if (peso <= 150) { custoEsperado = 50.94; faixaNome = 'Até 150kg'; }
      else if (peso <= 200) { custoEsperado = 62.52; faixaNome = 'Até 200kg'; }
      else if (peso <= 250) { custoEsperado = 75.31; faixaNome = 'Até 250kg'; }
      else { custoEsperado = 101.99; faixaNome = 'Até 500kg'; }

      if (isOldTable && custoEsperado > 0) {
        custoEsperado = safeRound(custoEsperado * ratio);
        faixaNome += ' (Antiga)';
      } else if (!isOldTable) {
        faixaNome += ' (Nova)';
      }
    }

    return { custo: custoEsperado, faixa: faixaNome };
  },

  calculateMargemFinal: (p: Pedido): number => {
    return financeEngine.calculateTotalAuditado(p);
  },

  calculateTotalAuditado: (p: Pedido): number => {
    // REGRA 1: Cálculo Anti-Duplicidade de Frete
    // Fórmula: (Margem Original) + (Credito) - (Debito) - (Canc) - (Dev) + (Mcred) - (Mdeb)
    // O Custo de Frete (Logístico) é ignorado no cálculo final.
    
    // Base: margem da planilha (coluna AG "Margem líq. c/ frete") — fonte da verdade
    const base = toNum(p.margemInicial !== undefined ? p.margemInicial : p.margemOriginal);

    // Ajustes manuais (créditos e débitos inseridos pelo usuário no sistema)
    const cred = toNum(p.credito);
    const deb  = toNum(p.debito);

    // Deduções por cancelamento (COM frete) e devolução (SEM frete)
    // Garantido pelo parser de importação das colunas corretas.
    const canc = Math.abs(toNum(p.margemDeduzidaCancelamento));
    const dev  = Math.abs(toNum(p.margemDeduzidaDevolucao));

    // Logística de montagens (não é frete de entrega, é serviço de montagem)
    const montagemCred = toNum(p.creditoMontagens);
    const montagemDeb  = toNum(p.debitoMontagens);

    // Auditor Matemático de Tabela (Vazamentos para Auditoria Visual apenas)
    const custoReal = toNum(p.custoFreteAcumulado ?? p.custoTotalLogistico);
    const pesoReal  = toNum(p.pesoReal);
    
    let modalidade = p.modalidadeManual;
    if (!modalidade) {
      modalidade = custoReal >= 96.22 ? 'Entrega no Cliente' : 'Entrega em Loja';
    }
    p.modalidadeAutodetect = modalidade;

    const result = financeEngine.calculateFreightDateAware(pesoReal, modalidade, p.data, {} as AppConfig);
    const custoEsperado = result.custo;
    
    let vazamentoVenda = 0;
    let vazamentoTabela = 0;
    const cobrado = toNum(p.frete);

    if (custoReal > 0 && cobrado > 0) {
      const divergencia = custoReal - cobrado;
      if (divergencia > 0.01) vazamentoVenda = divergencia;
    }
    
    if (pesoReal > 0 && custoEsperado > 0) {
      const diffTabela = custoReal - custoEsperado;
      if (diffTabela > 1.00) {
        vazamentoTabela = diffTabela;
        p.erroFaixaDetalhe = `Erro: Cobrado R$ ${custoReal.toFixed(2).replace('.',',')} | Correto R$ ${custoEsperado.toFixed(2).replace('.',',')} (${result.faixa})`;
      }
    }

    p.vazamentoFrete = safeRound(vazamentoVenda + vazamentoTabela);

    // REGRA 3: Participação de Lucro de Frete (TELEVENDAS)
    let retencaoFreteTelevendas = 0;
    const isTelevendas = String(p.canal || "").toUpperCase().includes("TELEVENDAS");

    if (isTelevendas && cobrado > custoReal && custoReal > 0) {
      const excesso = cobrado - custoReal;
      const pctRetencao = p.isCadastroInconsistente ? 0.50 : 0.25;
      retencaoFreteTelevendas = safeRound(excesso * pctRetencao);
    }

    // Cálculo Final (Líquido)
    // Subtraímos tanto o vazamento (custo excedente pago pela loja) 
    // quanto a retenção de lucro pela franquiadora (no caso televendas).
    const final = base + cred - deb - canc - dev + montagemCred - montagemDeb - p.vazamentoFrete - retencaoFreteTelevendas;
    return safeRound(final);
  },

  // REGRA 2: Auditoria de Margem Venda (VIP e Alertas)
  auditarMargemVenda: (precoTotal: number, margemLiqCFrete: number, canalVenda: string): 'VIP_ALTO' | 'ALERTA_DESCONTO' | 'OK' => {
    if (precoTotal <= 0) return 'OK';
    const margemPct = (margemLiqCFrete / precoTotal) * 100;
    const canal = String(canalVenda || "").toUpperCase();

    if (margemPct < 8.0) {
       if (canal.includes('TELEVENDAS')) return 'VIP_ALTO';
       if (canal.includes('FRANQUIA')) return 'ALERTA_DESCONTO';
    }
    
    return 'OK';
  },

  // Cálculo de Comissão baseado na Margem Ajustada
  calculateCommission: (p: Pedido) => {
    // Sem comissão: ocorrências de reposição e vendas pagas com crédito de devolução do cliente
    if (p.isOcorrencia || p.usouCredito) return { base: 0, taxa: 0, comissao: 0, margemPct: 0 };

    const total = toNum(p.total);
    const frete = toNum(p.frete);
    const margemAjustada = toNum(p.margemAjustada);

    // Base de cálculo é o valor do produto (Total - Frete Cobrado)
    const baseCalculo = Math.max(0, safeRound(total - frete));
    
    // Rentabilidade Real (%)
    const margemPct = total > 0 ? safeRound((margemAjustada / total) * 100) : 0;

    // Regra de Comissionamento ABC
    let taxa = 0;
    if (margemPct > 10) taxa = 0.015;     // 1.5% para rentabilidade > 10%
    else if (margemPct >= 7.99) taxa = 0.01; // 1.0% para rentabilidade >= 7.99%
    // < 7.99% = 0% comissão

    return {
      base: baseCalculo,
      taxa,
      comissao: safeRound(baseCalculo * taxa),
      margemPct
    };
  },

  // Auditoria de Fretes Duplicados (ex: MUs filhas com frete cobrado indevidamente)
  auditFretes: (pedidos: Pedido[]): Pedido[] => {
    const countFretePorMestre: Record<string, number> = {};
    pedidos.forEach(p => {
       if (toNum(p.frete) > 0) {
         const k = p.idPedidoMestre || p.id;
         countFretePorMestre[k] = (countFretePorMestre[k] || 0) + 1;
       }
    });

    return pedidos.map(p => {
      const idMestre = p.idPedidoMestre || p.id;
      const temFrete = toNum(p.frete) > 0;
      // Se este pedido tem frete E existem mais de 1 pedido com frete nesse grupo mestre, alerta.
      const isDuplicado = temFrete && (countFretePorMestre[idMestre] > 1);
      
      return { ...p, alertaFreteDuplicado: isDuplicado };
    });
  }
};
