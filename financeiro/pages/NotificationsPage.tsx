import React from 'react';
import { useFinance } from '../context/FinanceContext';
import { Bell, CheckCircle, Trash2, Clock, AlertTriangle, Info, X } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '../lib/utils';

export const NotificationsPage = () => {
  const { notifications, markNotificationAsRead, markAllNotificationsAsRead, deleteNotification } = useFinance();

  const unreadCount = notifications.filter(n => !n.read).length;

  const getIcon = (type: string) => {
    switch (type) {
      case 'warning': return <AlertTriangle className="text-amber-500" size={20} />;
      case 'error': return <X className="text-red-500" size={20} />;
      case 'success': return <CheckCircle className="text-emerald-500" size={20} />;
      default: return <Info className="text-blue-500" size={20} />;
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Centro de Notificações</h2>
          <p className="text-slate-500 text-sm">
            Você tem {unreadCount} notificações não lidas.
          </p>
        </div>
        {unreadCount > 0 && (
          <button 
            onClick={markAllNotificationsAsRead}
            className="text-sm font-medium text-blue-600 hover:text-blue-700 flex items-center gap-2"
          >
            <CheckCircle size={16} />
            Marcar todas como lidas
          </button>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {notifications.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4">
              <Bell size={32} className="text-slate-300" />
            </div>
            <h3 className="text-lg font-medium text-slate-900">Nenhuma notificação</h3>
            <p className="text-slate-500">Tudo limpo por aqui!</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {notifications.sort((a, b) => b.date.getTime() - a.date.getTime()).map((notification) => (
              <div 
                key={notification.id} 
                className={cn(
                  "p-4 flex gap-4 transition-colors hover:bg-slate-50",
                  !notification.read && "bg-blue-50/30"
                )}
              >
                <div className="shrink-0 mt-1">
                  {getIcon(notification.type)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-start mb-1">
                    <h4 className={cn(
                      "text-sm font-semibold",
                      notification.read ? "text-slate-700" : "text-slate-900"
                    )}>
                      {notification.title}
                    </h4>
                    <span className="text-[10px] text-slate-400 font-medium flex items-center gap-1">
                      <Clock size={10} />
                      {format(notification.date, "dd 'de' MMMM 'às' HH:mm", { locale: ptBR })}
                    </span>
                  </div>
                  <p className={cn(
                    "text-sm leading-relaxed",
                    notification.read ? "text-slate-500" : "text-slate-600"
                  )}>
                    {notification.message}
                  </p>
                  <div className="mt-3 flex items-center gap-4">
                    {!notification.read && (
                      <button 
                        onClick={() => markNotificationAsRead(notification.id)}
                        className="text-xs font-bold text-blue-600 hover:text-blue-700 uppercase tracking-wider"
                      >
                        Marcar como lida
                      </button>
                    )}
                    {/* In a real app, deleteNotification would be implemented in context */}
                    <button 
                      onClick={() => {/* delete logic */}}
                      className="text-xs font-bold text-slate-400 hover:text-red-600 uppercase tracking-wider flex items-center gap-1"
                    >
                      <Trash2 size={12} />
                      Excluir
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
