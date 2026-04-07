import React, { useState } from 'react';
import { Wallet, Building2, ArrowRightLeft, Settings } from 'lucide-react';
import { formatCurrency } from '../lib/utils';
import { useFinance } from '../context/FinanceContext';
import { TransferModal } from './TransferModal';
import { AdjustBalanceModal } from './AdjustBalanceModal';

export const BalanceSummary = () => {
  const { getAccountBalances } = useFinance();
  const balances = getAccountBalances();
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [showAdjustModal, setShowAdjustModal] = useState(false);

  return (
    <>
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm mb-6 relative group">
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-semibold text-slate-800 flex items-center gap-2">
            <Wallet size={20} className="text-slate-500" />
            Saldos Disponíveis
          </h3>
          <div className="flex gap-2">
            <button 
              onClick={() => setShowAdjustModal(true)}
              className="text-xs text-slate-400 hover:text-slate-600 font-medium flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
              title="Ajustar Saldo"
            >
              <Settings size={14} />
            </button>
            <button 
              onClick={() => setShowTransferModal(true)}
              className="text-sm text-blue-600 hover:text-blue-800 font-medium flex items-center gap-1"
            >
              <ArrowRightLeft size={16} />
              Transferir
            </button>
          </div>
        </div>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
            <div className="text-xs text-slate-500 mb-1">Caixa Físico</div>
            <div className="font-mono font-semibold text-slate-700">{formatCurrency(balances.physical)}</div>
          </div>

          <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
            <div className="text-xs text-slate-500 mb-1 flex items-center gap-1">
              <Building2 size={12} /> Banco C6
            </div>
            <div className="font-mono font-semibold text-slate-700">{formatCurrency(balances.c6)}</div>
          </div>
        </div>
        
        <div className="mt-3 pt-3 border-t border-slate-100 flex justify-between items-center">
          <span className="text-sm font-medium text-slate-600">Total Disponível</span>
          <span className="font-mono font-bold text-emerald-600">
            {formatCurrency(balances.physical + balances.c6)}
          </span>
        </div>
      </div>

      {showTransferModal && (
        <TransferModal onClose={() => setShowTransferModal(false)} />
      )}

      {showAdjustModal && (
        <AdjustBalanceModal onClose={() => setShowAdjustModal(false)} />
      )}
    </>
  );
};
