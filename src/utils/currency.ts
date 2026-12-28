import type { ProductCurrency } from '../types';

export function formatMoney(amount: number, currency: ProductCurrency = 'USD'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (currency === 'BDT') {
    const rounded = Math.round(safe * 100) / 100;
    return Number.isInteger(rounded) ? `৳${rounded}` : `৳${rounded.toFixed(2)}`;
  }
  return `$${safe.toFixed(2)}`;
}

export function currencySymbol(currency: ProductCurrency = 'USD'): string {
  return currency === 'BDT' ? '৳' : '$';
}

export function applyDiscount(amount: number, discountPercent = 0): number {
  const safeAmt = Number.isFinite(amount) ? amount : 0;
  const pct = Math.min(90, Math.max(0, Number(discountPercent) || 0));
  if (pct <= 0) return safeAmt;
  return Math.round(safeAmt * (1 - pct / 100) * 100) / 100;
}

export function effectiveExtraDiscount(userDiscount = 0, globalDiscount = 0): number {
  return Math.min(90, Math.max(0, Number(userDiscount) || 0, Number(globalDiscount) || 0));
}
