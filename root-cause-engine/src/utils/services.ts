import type { Status } from "../types/status";
import type { Service } from "../types/service";

/**
 * Service-specific status vocabulary. Same three-state model (healthy /
 * warning / critical) as the rest of the app, but phrased the way an
 * on-call engineer actually talks about one service — "is it down?" —
 * rather than the more general Status labels used elsewhere (e.g. the
 * Overview page's "Critical").
 */
export const SERVICE_STATUS_LABEL: Record<Status, string> = {
  healthy: "Healthy",
  warning: "Degraded",
  critical: "Down",
  info: "Informational",
  unknown: "Unknown",
};

/**
 * One-sentence, jargon-free explanation of each status, for the Services
 * page's beginner-friendly "Simple" view. Deliberately separate from
 * `STATUS_META` (types/status.ts), which is shared app-wide and phrased a
 * little more technically ("Degraded or trending toward failure.") — this
 * is specifically the plain-English version for a first-time visitor.
 */
export const SERVICE_STATUS_PLAIN: Record<Status, string> = {
  healthy: "Working normally — no action needed.",
  warning: "Having some trouble, but still running.",
  critical: "Not responding right now — this needs attention.",
  info: "Nothing notable happening.",
  unknown: "No recent data available.",
};

/**
 * What to show in a service's status badge. A service that isn't connected to
 * anything real has no status to report, so it says so instead of "Unknown".
 */
export function serviceStatusLabel(service: Service): string {
  return service.monitored ? SERVICE_STATUS_LABEL[service.status] : "Not connected";
}

export interface ServiceStatusSummary {
  total: number;
  healthy: number;
  warning: number;
  critical: number;
  /** Services with nothing connected yet (no address to check, no app). */
  notConnected: number;
  /** Worst status across the connected services — drives the summary banner.
   *  "unknown" when nothing is connected yet. */
  overall: Status;
}

/** Roll a list of services up into overall counts + a single worst-case status. */
export function summarizeServiceStatus(services: Service[]): ServiceStatusSummary {
  const summary = { total: services.length, healthy: 0, warning: 0, critical: 0, notConnected: 0 };

  for (const service of services) {
    if (!service.monitored) summary.notConnected += 1;
    else if (service.status === "healthy") summary.healthy += 1;
    else if (service.status === "warning") summary.warning += 1;
    else if (service.status === "critical") summary.critical += 1;
  }

  const overall: Status =
    summary.critical > 0
      ? "critical"
      : summary.warning > 0
        ? "warning"
        : summary.healthy > 0
          ? "healthy"
          : "unknown";

  return { ...summary, overall };
}

export function formatUptime(pct: number): string {
  return `${pct.toFixed(2)}%`;
}

export function formatLatency(ms: number): string {
  return `${ms.toLocaleString("en-US")} ms`;
}

export function formatErrorRate(pct: number): string {
  return `${pct.toFixed(2)}%`;
}

export function formatThroughput(rps: number): string {
  return `${rps.toLocaleString("en-US", { maximumFractionDigits: 1 })} req/s`;
}

/**
 * Throughput for a service. Only an app that reports its own request counts
 * (connected with an API key) has a real request rate; a website or port we
 * merely check doesn't, so show a dash instead of a made-up "0 req/s".
 */
export function throughputLabel(service: Service): string {
  if (service.monitored && !service.pushEnabled) return "—";
  return formatThroughput(service.requestsPerSec);
}

/** Human-relative "time since last incident" for the detail panel. */
export function formatRelativeIncident(iso: string | null): string {
  if (!iso) return "No recent incidents";

  const diffMs = Date.now() - new Date(iso).getTime();
  const diffHours = Math.round(diffMs / (1000 * 60 * 60));

  if (diffHours < 1) return "Less than an hour ago";
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.round(diffHours / 24);
  return `${diffDays}d ago`;
}
