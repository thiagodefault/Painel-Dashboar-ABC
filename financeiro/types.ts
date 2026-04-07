export type TransactionType = 'income' | 'expense';
export type TransactionStatus = 'paid' | 'pending' | 'overdue' | 'renegotiated';
export type CostType = 'fixed' | 'variable';
export type RecurrenceFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly';
export type AccountType = 'physical' | 'c6' | 'itau';

export interface CompanyInfo {
  name: string;
  cnpj: string;
  address: string;
  phone: string;
  email: string;
  owner: string;
  logoUrl?: string;
}

export interface Recurrence {
  frequency: RecurrenceFrequency;
  interval: number; // e.g., every 2 weeks
  occurrences?: number; // number of occurrences
  endDate?: Date;
  groupId?: string; // ID of the original transaction
}

export interface Attachment {
  id: string;
  name: string;
  url: string;
  type: 'image' | 'pdf' | 'other';
  size?: number;
  uploadDate: Date;
}

export interface AuditLog {
  id: string;
  action: 'create' | 'update' | 'delete' | 'reconcile';
  user: string; // User name or ID
  date: Date;
  details?: string;
}

export interface Transaction {
  id: string;
  description: string;
  amount: number;
  type: TransactionType;
  status: TransactionStatus;
  dueDate: Date;
  competenceDate: Date;
  category: string; // The specific item (3rd level)
  masterGroup?: 'Administrativo' | 'Comercial' | 'Financeiro' | 'Outros'; // 1st level
  subCategory?: string; // 2nd level (e.g. Pessoal)
  group?: string; // Legacy field for grouping in DRE/other views
  costCenter: string; // Responsible entity (e.g. "Loja Itu")
  costType: CostType; // For expenses: fixed or variable
  account: AccountType; // 'physical' or 'c6'
  isTransfer?: boolean;
  transferId?: string; // To link the pair
  supplier?: string;
  documentNumber?: string;
  paymentDate?: Date; // Actual date when money left/entered account
  entryDate: Date; // Date when transaction was created or last updated
  attachments?: Attachment[];
  auditLogs?: AuditLog[];
  recurrence?: Recurrence;
  reconciled?: boolean;
  confidence?: number;
  autoClassified?: boolean;
  verified?: boolean;
}

export interface KPI {
  label: string;
  value: number;
  change?: number; // percentage change vs last period
  type: 'currency' | 'percent' | 'number';
  trend?: 'up' | 'down' | 'neutral';
  alert?: boolean;
}

export interface CashFlowPoint {
  date: string;
  realized: number;
  projected: number;
  accumulated: number;
}

export interface AppNotification {
  id: string;
  type: 'warning' | 'info' | 'success' | 'error';
  title: string;
  message: string;
  date: Date;
  read: boolean;
  actionUrl?: string;
  relatedTransactionId?: string;
}
