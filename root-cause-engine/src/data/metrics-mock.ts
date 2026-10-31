import type { Status } from "../types/status";
import type { MetricPoint, MetricSeries, ServiceMetrics, SystemMetrics } from "../types/metrics";
import { SERVICES_FIXTURE } from "./services-mock";

/**
 * Metric fixtures — 16 samples at 2-minute resolution (30m ago -> now),
 * the same cadence the Overview page's health trend uses. Most series are
 * flat baselines with light noise; the ones tied to the active incident
 * (checkout-api, payment-service, postgres-primary, and system CPU/memory/
 * network, since a saturated DB host runs hot) ramp up starting at minute
 * 10, matching the same anomaly window as `overview-mock.ts`'s HEALTH_TREND
 * and `signals-mock.ts`'s timestamps — one incident, told consistently
 * everywhere it shows up.
 */
const MINUTES: number[] = [30, 28, 26, 24, 22, 20, 18, 16, 14, 12, 10, 8, 6, 4, 2, 0];

/** Deterministic small wobble so flat baselines don't look perfectly synthetic. */
function noise(seed: number, index: number): number {
  return Math.sin(seed * 12.9898 + index * 78.233) * 0.5;
}

function buildSeries(
  id: string,
  label: string,
  unit: string,
  baseline: number,
  current: number,
  options: { rampStartMinutesAgo?: number; noiseScale?: number; seed?: number } = {},
): MetricSeries {
  const { rampStartMinutesAgo = -1, noiseScale = 1, seed = id.length } = options;

  const points: MetricPoint[] = MINUTES.map((minutesAgo, index) => {
    let value: number;
    if (rampStartMinutesAgo >= 0 && minutesAgo <= rampStartMinutesAgo) {
      const progress = 1 - minutesAgo / rampStartMinutesAgo;
      value = baseline + (current - baseline) * progress;
    } else {
      value = baseline;
    }
    return { minutesAgo, value: Math.max(0, value + noise(seed, index) * noiseScale) };
  });

  // Force the final point to land exactly on the current snapshot value —
  // trends should always agree with the "right now" number shown elsewhere.
  points[points.length - 1] = { minutesAgo: 0, value: current };

  return { id, label, unit, points, current, status: "unknown" };
}

function withStatus(series: MetricSeries, status: Status): MetricSeries {
  return { ...series, status };
}

function statusForUtilization(pct: number): Status {
  if (pct >= 90) return "critical";
  if (pct >= 75) return "warning";
  return "healthy";
}

// ---------------------------------------------------------------------------
// System resource metrics (host-level, not per-service)
// ---------------------------------------------------------------------------
const cpu = buildSeries("cpu", "CPU", "%", 38, 79, { rampStartMinutesAgo: 10, noiseScale: 1.5 });
const memory = buildSeries("memory", "Memory", "%", 57, 71, { rampStartMinutesAgo: 10, noiseScale: 1 });
const disk = buildSeries("disk", "Disk", "%", 61, 63, { noiseScale: 0.3 });
const network = buildSeries("network", "Network", "Mbps", 132, 318, {
  rampStartMinutesAgo: 10,
  noiseScale: 4,
});

export const SYSTEM_METRICS: SystemMetrics = {
  cpu: withStatus(cpu, statusForUtilization(cpu.current)),
  memory: withStatus(memory, statusForUtilization(memory.current)),
  disk: withStatus(disk, statusForUtilization(disk.current)),
  network: withStatus(network, "healthy"),
};

// ---------------------------------------------------------------------------
// Per-service metrics — latency / error rate / throughput trends that land
// exactly on each service's current snapshot (services-mock.ts).
// ---------------------------------------------------------------------------
const RAMPED_SERVICE_IDS = new Set(["checkout-api", "payment-service", "postgres-primary"]);

function buildServiceMetrics(serviceId: string): ServiceMetrics {
  const service = SERVICES_FIXTURE.find((s) => s.id === serviceId);
  if (!service) {
    throw new Error(`Unknown service id in metrics-mock: ${serviceId}`);
  }

  const ramp = RAMPED_SERVICE_IDS.has(serviceId) ? 10 : -1;
  const latencyBaseline = ramp >= 0 ? service.latencyMs * 0.15 : service.latencyMs;
  const errorBaseline = ramp >= 0 ? service.errorRatePct * 0.08 : service.errorRatePct;
  const throughputBaseline = service.requestsPerSec;

  return {
    serviceId,
    latency: withStatus(
      buildSeries(`${serviceId}-latency`, "Latency", "ms", latencyBaseline, service.latencyMs, {
        rampStartMinutesAgo: ramp,
        noiseScale: Math.max(1, service.latencyMs * 0.02),
      }),
      service.status,
    ),
    errorRate: withStatus(
      buildSeries(`${serviceId}-error-rate`, "Error rate", "%", errorBaseline, service.errorRatePct, {
        rampStartMinutesAgo: ramp,
        noiseScale: 0.05,
      }),
      service.status,
    ),
    throughput: withStatus(
      buildSeries(
        `${serviceId}-throughput`,
        "Throughput",
        "req/s",
        throughputBaseline * 0.9,
        throughputBaseline,
        { noiseScale: Math.max(0.02, throughputBaseline * 0.03) },
      ),
      "healthy",
    ),
  };
}

export const SERVICE_METRICS_FIXTURE: ServiceMetrics[] = SERVICES_FIXTURE.map((service) =>
  buildServiceMetrics(service.id),
);

export function getServiceMetrics(serviceId: string): ServiceMetrics | undefined {
  return SERVICE_METRICS_FIXTURE.find((metrics) => metrics.serviceId === serviceId);
}
