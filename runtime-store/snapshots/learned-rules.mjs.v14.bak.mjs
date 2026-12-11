// Persistent Operational Logic: Compiled Symbolic Rules
// Automatically regenerated whenever new symbolic rules are verified and activated.
export const LOGIC_VERSION = 14;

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
    version: 13,
    predicate: (r) => "latency_ms" in r && !("latencyMs" in r),
    transform: (r) => ({ ...r, ["latencyMs"]: r["latency_ms"] }),
  },
  {
    id: "rule-53b9fda449",
    address: "sst://bu-law/bu:guard-anomaly-latency-ms.is-ik/e02@0daa29",
    name: "guard-anomaly-latency-ms",
    version: 13,
    predicate: (r) => typeof r["latency_ms"] === 'number' && r["latency_ms"] > 96.5,
    transform: (r) => ({ ...r, anomalyFlag: true, anomalyField: "latency_ms", anomalyThreshold: 96.5 }),
  },
  {
    id: "rule-d4a1140065",
    address: "sst://bu-law/bu:normalize-payout-cents.is-ik/e02@b63eef",
    name: "normalize-payout-cents",
    version: 12,
    predicate: (r) => typeof r["payout_cents"] === 'number' && Number.isFinite(r["payout_cents"]),
    transform: (r) => ({ ...r, ["payout_dollars"]: Number((r["payout_cents"] / 100).toFixed(2)) }),
  },
  {
    id: "rule-2a23cfc2aa",
    address: "sst://bu-law/bu:coerce-numeric-duration-ms.is-ik/e02@d42ce3",
    name: "coerce-numeric-duration-ms",
    version: 12,
    predicate: (r) => typeof r["duration_ms"] === 'string' && r["duration_ms"].trim() !== '' && Number.isFinite(Number(r["duration_ms"])),
    transform: (r) => ({ ...r, ["duration_ms"]: Number(r["duration_ms"]) }),
  },
  {
    id: "rule-a7c2d4d8fe",
    address: "sst://bu-law/bu:alias-event-code.is-ik/e02@0b2eed",
    name: "alias-event-code",
    version: 12,
    predicate: (r) => "event_code" in r && !("eventCode" in r),
    transform: (r) => ({ ...r, ["eventCode"]: r["event_code"] }),
  },
  {
    id: "rule-f1e7f1ddf0",
    address: "sst://bu-law/bu:alias-duration-ms.is-ik/e02@95c933",
    name: "alias-duration-ms",
    version: 12,
    predicate: (r) => "duration_ms" in r && !("durationMs" in r),
    transform: (r) => ({ ...r, ["durationMs"]: r["duration_ms"] }),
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
