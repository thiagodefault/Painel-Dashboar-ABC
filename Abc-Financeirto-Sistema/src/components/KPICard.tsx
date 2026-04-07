import React from 'react';
import { cn, formatCurrency } from '../lib/utils';
import { ArrowUpRight, ArrowDownRight, AlertCircle } from 'lucide-react';

interface KPICardProps {
  title: string;
  value: number | string;
  trend?: number;
  trendLabel?: string;
  type?: 'neutral' | 'success' | 'danger' | 'warning';
  icon?: React.ElementType;
  className?: string;
  isCurrency?: boolean;
}

export const KPICard = ({ 
  title, 
  value, 
  trend, 
  trendLabel, 
  type = 'neutral', 
  icon: Icon,
  className,
  isCurrency = true
}: KPICardProps) => {
  const formattedValue = typeof value === 'number' && isCurrency ? formatCurrency(value) : value;
  
  const typeStyles = {
    neutral: "border-slate-200",
    success: "border-emerald-200 bg-emerald-50/30",
    danger: "border-red-200 bg-red-50/30",
    warning: "border-amber-200 bg-amber-50/30"
  };

  const trendColor = trend && trend > 0 ? "text-emerald-600" : "text-red-600";
  const TrendIcon = trend && trend > 0 ? ArrowUpRight : ArrowDownRight;

  return (
    <div className={cn(
      "bg-white rounded-xl p-6 border shadow-sm transition-all hover:shadow-md",
      typeStyles[type],
      className
    )}>
      <div className="flex justify-between items-start mb-4">
        <h3 className="text-slate-500 text-sm font-medium uppercase tracking-wider">{title}</h3>
        {Icon && <Icon className="text-slate-400" size={20} />}
      </div>
      
      <div className="flex items-baseline gap-2">
        <span className="text-2xl font-bold text-slate-900">{formattedValue}</span>
      </div>

      {trend !== undefined && (
        <div className="mt-3 flex items-center gap-2 text-xs">
          <span className={cn("flex items-center font-medium", trendColor)}>
            <TrendIcon size={14} className="mr-1" />
            {Math.abs(trend)}%
          </span>
          <span className="text-slate-400">{trendLabel || "vs. mês anterior"}</span>
        </div>
      )}
    </div>
  );
};
