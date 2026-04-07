import { MesConferencia, HistoricoConsolidado, Pedido, ContaPagar, Recebimento } from '../types';

const API_URL = (import.meta as any).env.VITE_API_URL || './api';

export const storageService = {
  // Config
  saveConfig: async (config: any) => {
    await fetch(`${API_URL}/config.php`, { method: 'POST', body: JSON.stringify(config) });
  },
  getConfig: async (): Promise<any | null> => {
    try {
      const res = await fetch(`${API_URL}/config.php`);
      return await res.json();
    } catch { return null; }
  },

  // Dados de trabalho atual (Staging) na memória local + Nuvem
  saveData: async (data: MesConferencia) => {
    localStorage.setItem('abc_staging_data', JSON.stringify(data));
    fetch(`${API_URL}/staging.php`, { method: 'POST', body: JSON.stringify(data) }).catch(console.error);
  },
  getData: async (): Promise<MesConferencia | null> => {
    try {
      // 1. Tenta buscar da nuvem primeiro para sincronizar entre navegadores
      const res = await fetch(`${API_URL}/staging.php`);
      if (res.ok) {
         const apiData = await res.json();
         if (apiData) {
            localStorage.setItem('abc_staging_data', JSON.stringify(apiData));
            return apiData;
         } else {
            // Se a nuvem diz que está vazio (pois já foi finalizado), limpamos o local também
            localStorage.removeItem('abc_staging_data');
            return null;
         }
      }
    } catch (e) {
      console.warn('Falha ao buscar staging da nuvem, usando local...');
    }
    // 2. Fallback para memória local
    try {
      const saved = localStorage.getItem('abc_staging_data');
      return saved ? JSON.parse(saved) : null;
    } catch { 
      return null; 
    }
  },
  clearData: async () => {
    localStorage.removeItem('abc_staging_data');
    
    // Limpa também as memórias residuais das planilhas importadas para não aparecerem ativas após fechamento cruzado
    localStorage.removeItem('abc_cancelados_master_v14_audit');
    localStorage.removeItem('abc_devolvidos_log_v10');
    localStorage.removeItem('abc_ocorrencias_v14_audit');
    localStorage.removeItem('abc_fretes_log_v3');
    // localStorage.removeItem('abc_ponto_v10'); // Não limpamos as Horas pois elas são para o mês ativo atual contínuo

    fetch(`${API_URL}/staging.php`, { method: 'DELETE' }).catch(console.error);
  },

  // Histórico de meses fechados (Consolidado)
  saveToHistory: async (mes: MesConferencia) => {
    const res = await fetch(`${API_URL}/pedidos.php?action=saveHistory`, { 
      method: 'POST', 
      headers: { 'Content-Type': 'application/json' }, 
      body: JSON.stringify(mes) 
    });
    if (!res.ok) throw new Error('Falha ao salvar no servidor PHP');
  },
  getHistory: async (): Promise<HistoricoConsolidado> => {
    try {
      const res = await fetch(`${API_URL}/pedidos.php?action=history`);
      return await res.json();
    } catch { return { meses: [] }; }
  },

  // Contas a Pagar
  saveContasPagar: async (contas: ContaPagar[]) => {
    await fetch(`${API_URL}/financeiro.php?type=contas_pagar`, { method: 'POST', body: JSON.stringify(contas) });
  },
  getContasPagar: async (): Promise<ContaPagar[]> => {
    try {
      const res = await fetch(`${API_URL}/financeiro.php?type=contas_pagar`);
      return await res.json();
    } catch { return []; }
  },

  // Recebimentos (Entradas de Fluxo de Caixa)
  saveRecebimentos: async (recebimentos: Recebimento[]) => {
    await fetch(`${API_URL}/financeiro.php?type=recebimentos`, { method: 'POST', body: JSON.stringify(recebimentos) });
  },
  getRecebimentos: async (): Promise<Recebimento[]> => {
    try {
      const res = await fetch(`${API_URL}/financeiro.php?type=recebimentos`);
      return await res.json();
    } catch { return []; }
  },

  clearAll: async () => {
     await storageService.clearData();
     // Varre também todo o banco de dados no servidor
     try {
       await fetch(`${API_URL}/reset.php`, { method: 'POST' });
     } catch (e) {
       console.error("Erro ao limpar banco de dados", e);
     }
     // Varre qualquer log residual solto da memória do dispositivo e do navegador do usuário
     localStorage.clear();
  }
};
