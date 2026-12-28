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
