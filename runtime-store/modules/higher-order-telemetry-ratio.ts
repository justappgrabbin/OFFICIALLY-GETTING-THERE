// Composed from hypergraph constituents: sst://pa-mount/ba:higher-order-telemetry-ratio.an/e02@d5d39b, sst://pa-mount/ba:higher-order-telemetry-ratio.an/e02@d6911e, sst://pa-mount/ba:higher-order-telemetry-ratio.an/e02@5210dc, sst://pa-mount/ba:higher-order-telemetry-ratio.an/e02@5cb626
export function execute(input: { items?: Array<{ sku?: string; price_cents?: number; price?: number; qty?: number }>; taxRate?: number }) {
  const items = Array.isArray(input?.items) ? input.items : [];
  const taxRate = Number.isFinite(Number(input?.taxRate)) ? Number(input?.taxRate) : 0.08;
  const lineItems = items.map((item) => {
    const unitDollars = typeof item.price_cents === 'number' ? item.price_cents / 100 : Number(item.price ?? 0);
    const qty = Number(item.qty ?? 1);
    const subtotal = Number((unitDollars * qty).toFixed(2));
    return { sku: item.sku ?? 'unknown', qty, unitDollars, subtotal };
  });
  const subtotal = Number(lineItems.reduce((acc, li) => acc + li.subtotal, 0).toFixed(2));
  const tax = Number((subtotal * taxRate).toFixed(2));
  const total = Number((subtotal + tax).toFixed(2));
  return {
    constituent: "higher-order-telemetry-ratio",
    lineCount: lineItems.length,
    subtotal,
    tax,
    total,
    lineItems,
  };
}
