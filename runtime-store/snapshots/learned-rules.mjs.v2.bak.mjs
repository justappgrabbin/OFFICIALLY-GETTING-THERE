// Persistent Operational Logic: Compiled Symbolic Rules
// Automatically regenerated whenever new symbolic rules are verified and activated.
export const LOGIC_VERSION = 2;

export const ACTIVE_RULES = [
  {
    id: "rule-2ca1580809",
    address: "sst://bu-law/bu:normalize-amount-cents.is-ik/e02@7e7802",
    name: "normalize-amount-cents",
    version: 1,
    predicate: (r) => typeof r["amount_cents"] === 'number' && Number.isFinite(r["amount_cents"]),
    transform: (r) => ({ ...r, ["amount_dollars"]: Number((r["amount_cents"] / 100).toFixed(2)) }),
  },
  {
    id: "rule-e1b1fba8d9",
    address: "sst://bu-law/bu:alias-sensor-id.is-ik/e02@0ff965",
    name: "alias-sensor-id",
    version: 1,
    predicate: (r) => "sensor_id" in r && !("sensorId" in r),
    transform: (r) => ({ ...r, ["sensorId"]: r["sensor_id"] }),
  },
  {
    id: "rule-4ed7c6f50a",
    address: "sst://bu-law/bu:alias-latency-ms.is-ik/e02@1e0645",
    name: "alias-latency-ms",
    version: 1,
    predicate: (r) => "latency_ms" in r && !("latencyMs" in r),
    transform: (r) => ({ ...r, ["latencyMs"]: r["latency_ms"] }),
  },
  {
    id: "rule-53b9fda449",
    address: "sst://bu-law/bu:guard-anomaly-latency-ms.is-ik/e02@0daa29",
    name: "guard-anomaly-latency-ms",
    version: 1,
    predicate: (r) => typeof r["latency_ms"] === 'number' && r["latency_ms"] > 96.5,
    transform: (r) => ({ ...r, anomalyFlag: true, anomalyField: "latency_ms", anomalyThreshold: 96.5 }),
  }
];

export function applyLearnedRules(record) {
  if (!record || typeof record !== 'object') return record;
  let next = { ...record };
  for (const rule of ACTIVE_RULES) {
    try {
      if (rule.predicate(next)) {
        next = rule.transform(next);
      }
    } catch {
      // Isolated rule evaluation error leaves record intact
    }
  }
  return next;
}
