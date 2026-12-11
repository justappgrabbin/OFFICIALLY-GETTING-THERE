// Incomplete tax module: stub needs deterministic completion
export function computeTaxDollars(taxableAmount: number, regionCode: string): number {
  const rates: Record<string, number> = { 'US-CA': 0.0825, 'US-NY': 0.08875, 'US-TX': 0.0625, 'EU-DE': 0.19 };
  const amount = Number.isFinite(Number(taxableAmount)) ? Number(taxableAmount) : 0;
  const rate = rates[String(regionCode)] ?? 0.07;
  return Number((amount * rate).toFixed(2));
}
