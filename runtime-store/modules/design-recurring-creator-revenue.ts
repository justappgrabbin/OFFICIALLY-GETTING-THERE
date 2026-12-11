// Composed from hypergraph constituents: sst://pa-mount/vi:order-pricing-scaffold.il-is-ik/e02@2f5ce9, sst://pa-mount/ba:verified-composite-mesh.an-is-ik/e02@0e255b, sst://pa-mount/ba:evaluate-guarded-ratio-quotient.a/e02@4ab229, sst://bu-law/bu:normalize-amount-cents.is-ik/e02@7e7802
export function execute(input: { records?: Array<Record<string, unknown>> } | Record<string, unknown>) {
  const rawList = Array.isArray((input as { records?: unknown[] })?.records)
    ? (input as { records: Array<Record<string, unknown>> }).records
    : Array.isArray(input)
      ? input
      : [input && typeof input === 'object' ? (input as Record<string, unknown>) : {}];

  const normalized = rawList.map((row) => {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(row || {})) {
      const camel = k.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());
      out[camel] = typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : v;
      if (k.endsWith('_cents') && typeof v === 'number') {
        out[k.replace(/_cents$/, 'Dollars')] = Number((v / 100).toFixed(2));
      }
    }
    return out;
  });

  return {
    constituent: "design-recurring-creator-revenue",
    processedCount: normalized.length,
    normalized,
  };
}
