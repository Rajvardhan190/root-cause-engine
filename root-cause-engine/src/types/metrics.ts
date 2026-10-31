import type { Status } from "./status";

export interface MetricPoint {
  /** Minutes before now, e.g. 30 = "30 minutes ago", 0 = "now". */
  minutesAgo: number;
  value: number;
}

/** One measurable quantity over time — a resource gauge or a service stat. */
export interface MetricSeries {
  id: string;
  label: string;
  unit: string;
  points: MetricPoint[];
  current: number;
  /** Scale ceiling for charts/gauges; defaults to the series' own max if omitted. */
  max?: number;
  status: Status;
}

export interface SystemMetrics {
  cpu: MetricSeries;
  memory: MetricSeries;
  disk: MetricSeries;
  network: MetricSeries;
}

export interface ServiceMetrics {
  serviceId: string;
  latency: MetricSeries;
  errorRate: MetricSeries;
  /** Null when the service doesn't report request counts. */
  throughput: MetricSeries | null;
}
