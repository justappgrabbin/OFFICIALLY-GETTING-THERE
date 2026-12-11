import type { OrderLine, PricedOrder } from './types';
import { computeTaxDollars } from './taxRules';
import { computeBulkDiscount } from './discountEngine';

export function priceOrder(input: {
  orderId: string;
  regionCode?: string;
  lines: OrderLine[];
}): PricedOrder {
  const lines = Array.isArray(input?.lines) ? input.lines : [];
  const subtotalDollars = Number(
    lines.reduce((sum, l) => sum + (Number(l.unitPriceCents) / 100) * Number(l.quantity), 0).toFixed(2)
  );
  const totalQty = lines.reduce((acc, l) => acc + Number(l.quantity), 0);
  const discountDollars = computeBulkDiscount(subtotalDollars, totalQty);
  const taxable = Math.max(0, Number((subtotalDollars - discountDollars).toFixed(2)));
  const taxDollars = computeTaxDollars(taxable, input?.regionCode ?? 'US-CA');
  const totalDollars = Number((taxable + taxDollars).toFixed(2));
  return {
    orderId: input?.orderId ?? 'ORD-000',
    subtotalDollars,
    discountDollars,
    taxDollars,
    totalDollars,
    lineCount: lines.length,
  };
}
