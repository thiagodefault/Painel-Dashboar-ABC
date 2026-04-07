import Dexie, { type EntityTable } from 'dexie';

export const db = new Dexie('PainelABC_DB') as Dexie & {
  pedidos: EntityTable<any, 'id'>;
  financeiro: EntityTable<any, 'id'>;
  configuracoes: EntityTable<any, 'id'>;
  centros_custo: EntityTable<any, 'id'>;
};

db.version(1).stores({
  pedidos: 'id, data',
  financeiro: 'id, dataCadastro',
  configuracoes: 'id',
  centros_custo: 'id'
});
