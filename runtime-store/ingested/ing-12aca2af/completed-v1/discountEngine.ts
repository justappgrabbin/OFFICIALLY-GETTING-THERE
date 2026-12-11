// Autonomously synthesized missing module: discountEngine.ts

export function computeBulkDiscount(subtotal: number, totalQty: number): number {
  const base = Number.isFinite(subtotal) ? subtotal : 0;
  const qty = Number.isFinite(totalQty) ? totalQty : 0;
  const rate = qty >= 10 ? 0.15 : qty >= 5 ? 0.1 : qty >= 3 ? 0.05 : 0;
  return Number((base * rate).toFixed(2));
}
