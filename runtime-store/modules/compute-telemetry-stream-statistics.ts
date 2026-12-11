// Composed from hypergraph constituents: sst://pa-mount/ba:compute-telemetry-stream-statist.a/e02@61e11d, sst://pa-mount/ba:compute-telemetry-stream-statist.a/e02@018341, sst://pa-mount/ba:compute-telemetry-stream-statist.a/e02@528751, sst://pa-mount/ba:compute-telemetry-stream-statist.a/e02@6482f3
export function execute(input: { items?: Array<Record<string, unknown>> } | Array<Record<string, unknown>>) {
  const items = Array.isArray(input) ? input : (Array.isArray(input?.items) ? input.items : []);
  const values = items.map((item) => Number(item?.["latency"] ?? item?.value ?? 0)).filter((v) => Number.isFinite(v));
  const count = values.length;
  const sum = values.reduce((acc, v) => acc + v, 0);
  const mean = count > 0 ? Number((sum / count).toFixed(4)) : 0;
  const min = count > 0 ? Math.min(...values) : 0;
  const max = count > 0 ? Math.max(...values) : 0;
  return { count, sum, mean, min, max };
  const anomalies = items.filter((item) => Number(item?.value ?? 0) > mean * 1.35 || Number(item?.latency_ms ?? 0) > 80);
  return {
    constituent: "compute-telemetry-stream-statistics",
    stats: { count, sum, mean, min, max },
    anomalyCount: anomalies.length,
    anomalies,
  };
}
