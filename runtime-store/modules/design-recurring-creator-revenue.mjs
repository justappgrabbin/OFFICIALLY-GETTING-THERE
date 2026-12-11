function execute(input) {
  const rawList = Array.isArray(input?.records) ? input.records : Array.isArray(input) ? input : [input && typeof input === "object" ? input : {}];
  const normalized = rawList.map((row) => {
    const out = {};
    for (const [k, v] of Object.entries(row || {})) {
      const camel = k.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());
      out[camel] = typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : v;
      if (k.endsWith("_cents") && typeof v === "number") {
        out[k.replace(/_cents$/, "Dollars")] = Number((v / 100).toFixed(2));
      }
    }
    return out;
  });
  return {
    constituent: "design-recurring-creator-revenue",
    processedCount: normalized.length,
    normalized
  };
}
export {
  execute
};
