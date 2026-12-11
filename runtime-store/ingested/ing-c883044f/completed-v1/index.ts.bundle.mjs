// runtime-store/ingested/ing-c883044f/completed-v1/taxRules.ts
function computeTaxDollars(taxableAmount, regionCode) {
  const rates = { "US-CA": 0.0825, "US-NY": 0.08875, "US-TX": 0.0625, "EU-DE": 0.19 };
  const amount = Number.isFinite(Number(taxableAmount)) ? Number(taxableAmount) : 0;
  const rate = rates[String(regionCode)] ?? 0.07;
  return Number((amount * rate).toFixed(2));
}

// runtime-store/ingested/ing-c883044f/completed-v1/discountEngine.ts
function computeBulkDiscount(subtotal, totalQty) {
  const base = Number.isFinite(subtotal) ? subtotal : 0;
  const qty = Number.isFinite(totalQty) ? totalQty : 0;
  const rate = qty >= 10 ? 0.15 : qty >= 5 ? 0.1 : qty >= 3 ? 0.05 : 0;
  return Number((base * rate).toFixed(2));
}

// runtime-store/ingested/ing-c883044f/completed-v1/index.ts
function priceOrder(input) {
  const lines = Array.isArray(input?.lines) ? input.lines : [];
  const subtotalDollars = Number(
    lines.reduce((sum, l) => sum + Number(l.unitPriceCents) / 100 * Number(l.quantity), 0).toFixed(2)
  );
  const totalQty = lines.reduce((acc, l) => acc + Number(l.quantity), 0);
  const discountDollars = computeBulkDiscount(subtotalDollars, totalQty);
  const taxable = Math.max(0, Number((subtotalDollars - discountDollars).toFixed(2)));
  const taxDollars = computeTaxDollars(taxable, input?.regionCode ?? "US-CA");
  const totalDollars = Number((taxable + taxDollars).toFixed(2));
  return {
    orderId: input?.orderId ?? "ORD-000",
    subtotalDollars,
    discountDollars,
    taxDollars,
    totalDollars,
    lineCount: lines.length
  };
}
export {
  priceOrder
};
