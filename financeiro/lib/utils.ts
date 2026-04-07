import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const formatCurrency = (value: number) => {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
};

export const formatPercent = (value: number) => {
  return new Intl.NumberFormat("pt-BR", {
    style: "percent",
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value / 100);
};

export const calculateFranchiseDueDate = (saleDate: Date): Date => {
  const day = saleDate.getDate();
  const month = saleDate.getMonth();
  const year = saleDate.getFullYear();

  if (day <= 15) {
    // 1st Fortnight: Receive on 20th of same month
    return new Date(year, month, 20);
  } else {
    // 2nd Fortnight: Receive on 5th of next month
    return new Date(year, month + 1, 5);
  }
};
