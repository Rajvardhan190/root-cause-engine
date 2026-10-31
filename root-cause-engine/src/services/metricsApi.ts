import { apiGet } from "../lib/api";
import { fetchServiceChecks } from "./servicesApi";
import type { MetricPoint, MetricSeries, ServiceMetrics, SystemMetrics } from "../types/metrics";
import type { Status } from "../types/status";

/**
 * Data-access layer for metrics, backed by real data:
 *  - machine load comes from the server agent's readings (`/api/metrics/machine`),
 *  - a service's latency and error rate come from its real check history.
 * Nothing here is sample data. When there is nothing real yet, these return
 * null so the page can say so instead of drawing a made-up chart.
 */

interface MachineResponse {
  serviceId: string | null;
  serviceName: string | null;
  samples: { at: string; cpu: number | null; memory: number | null; disk: number | null }[];
}

export interface SystemMetricsResult {
  metrics: SystemMetrics;
  /** Which machine these readings are from. */
  serviceName: string;
}

function statusForUtilization(pct: number): Status {
  if (pct >= 90) return "critical";
  if (pct >= 75) return "warning";
  return "healthy";
}

function minutesAgo(iso: string, now: number): number {
  return Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
}

function machineSeries(
  id: string,
  label: string,
  samples: MachineResponse["samples"],
  pick: (s: MachineResponse["samples"][number]) => number | null,
  now: number,
): MetricSeries {
  const points: MetricPoint[] = [];
  for (const s of samples) {
    const value = pick(s);
    if (value != null) points.push({ minutesAgo: minutesAgo(s.at, now), value });
  }
  const current = points.length > 0 ? points[points.length - 1].value : 0;
  return { id, label, unit: "%", points, current, max: 100, status: statusForUtilization(current) };
}

/** Machine load from the server agent, or null when no machine has reported enough yet. */
export async function fetchSystemMetrics(): Promise<SystemMetricsResult | null> {
  const data = await apiGet<MachineResponse>("/metrics/machine?minutes=30");
  if (!data.serviceId || data.samples.length < 2) return null;
  const now = Date.now();
  return {
    serviceName: data.serviceName ?? data.serviceId,
    metrics: {
      cpu: machineSeries("cpu", "CPU", data.samples, (s) => s.cpu, now),
      memory: machineSeries("memory", "Memory", data.samples, (s) => s.memory, now),
      disk: machineSeries("disk", "Disk", data.samples, (s) => s.disk, now),
      // Network is not measured by the agent.
      network: { id: "network", label: "Network", unit: "MB/s", points: [], current: 0, status: "unknown" },
    },
  };
}

const BUCKET_MINUTES = 2;
const WINDOW_MINUTES = 30;

/** Latency and error rate for the last 30 minutes, from the service's real checks. Null when there are none. */
export async function fetchServiceMetrics(serviceId: string): Promise<ServiceMetrics | null> {
  const checks = await fetchServiceChecks(serviceId, 200);
  const now = Date.now();
  const recent = checks.filter((c) => now - new Date(c.checkedAt).getTime() <= WINDOW_MINUTES * 60000);
  if (recent.length === 0) return null;

  const buckets = new Map<number, { latencySum: number; upCount: number; total: number }>();
  for (const c of recent) {
    const bucket = Math.floor(minutesAgo(c.checkedAt, now) / BUCKET_MINUTES) * BUCKET_MINUTES;
    const b = buckets.get(bucket) ?? { latencySum: 0, upCount: 0, total: 0 };
    b.total += 1;
    if (c.up) {
      b.upCount += 1;
      b.latencySum += c.latencyMs;
    }
    buckets.set(bucket, b);
  }

  const ordered = [...buckets.entries()].sort((a, b) => b[0] - a[0]); // oldest first
  const latencyPoints: MetricPoint[] = ordered.map(([m, b]) => ({
    minutesAgo: m,
    value: b.upCount > 0 ? b.latencySum / b.upCount : 0,
  }));
  const errorPoints: MetricPoint[] = ordered.map(([m, b]) => ({
    minutesAgo: m,
    value: (1 - b.upCount / b.total) * 100,
  }));
  const lastLatency = latencyPoints[latencyPoints.length - 1].value;
  const lastError = errorPoints[errorPoints.length - 1].value;

  return {
    serviceId,
    latency: {
      id: "latency",
      label: "Latency",
      unit: "ms",
      points: latencyPoints,
      current: lastLatency,
      status: lastLatency > 1000 ? "warning" : "healthy",
    },
    errorRate: {
      id: "error-rate",
      label: "Failed checks",
      unit: "%",
      points: errorPoints,
      current: lastError,
      status: lastError >= 50 ? "critical" : lastError > 0 ? "warning" : "healthy",
    },
    throughput: null,
  };
}
