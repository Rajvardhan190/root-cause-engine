import type { Status } from "./status";
import type { Signal } from "./overview";

/**
 * Broad category used for grouping and labeling in the Services inventory.
 * Kept small and closed — this is a taxonomy, not a free-text tag.
 */
export type ServiceCategory =
  | "gateway"
  | "auth"
  | "database"
  | "payments"
  | "messaging"
  | "compute";

export const SERVICE_CATEGORY_LABEL: Record<ServiceCategory, string> = {
  gateway: "Gateway",
  auth: "Authentication",
  database: "Database",
  payments: "Payments",
  messaging: "Messaging",
  compute: "Compute",
};

/**
 * A single instrumented service in the inventory — enough detail to drive
 * both the list view and the detail view.
 *
 * Every field here is something a real APM/metrics backend would actually
 * report, on purpose: the goal is that swapping the fixture data in
 * `data/services-mock.ts` for a real telemetry source later requires no
 * changes to this type or to any component that consumes it.
 */
export interface Service {
  id: string;
  name: string;
  category: ServiceCategory;
  description: string;
  status: Status;
  /** Rolling 30-day uptime, as a percentage (e.g. 99.98). */
  uptimePct30d: number;
  latencyMs: number;
  latencyP95Ms: number;
  errorRatePct: number;
  requestsPerSec: number;
  /** ISO timestamp of the most recent incident touching this service, or null. */
  lastIncidentAt: string | null;
  /** Most recent telemetry events for this service, newest first. Reuses
   *  the same Signal shape as the Overview page's raw signal feed, since
   *  both are the same underlying concept: a timestamped observability
   *  event from a source. */
  recentActivity: Signal[];
  /** Live monitoring (present only for user-added monitored websites —
   *  the backend pings `healthCheckUrl` on a timer and the status/latency/
   *  uptime above become real measurements). Absent for demo services. */
  monitored?: boolean;
  healthCheckUrl?: string | null;
  /** True for the ten seeded demo services. Two of them (Authentication
   *  Service, Database) are also live-monitored, but as built-ins they stay
   *  out of the add/remove Live monitors panel and can't be deleted. */
  builtin?: boolean;
  /** ISO timestamp of the last real check, or null. */
  lastCheckedAt?: string | null;
  /** True when monitoring is paused (no checks are run until resumed). */
  paused?: boolean;
  /** How the target is checked: a web GET or a TCP port connect. */
  checkType?: MonitorCheckType;
  /** Real recent checks, oldest first — drives the card sparklines. Empty
   *  for services that aren't monitored. */
  trend?: TrendPoint[];
  /** True when an app has been connected with an API key and pushes its own
   *  data (see the "Connect your app" panel). */
  pushEnabled?: boolean;
  /** Latest machine numbers from the server agent (percent), null when never reported. */
  cpuPercent?: number | null;
  memoryPercent?: number | null;
  diskPercent?: number | null;
  metricsAt?: string | null;
  /** HTTPS websites: when the security certificate expires (ISO), and who issued it. */
  certExpiresAt?: string | null;
  certIssuer?: string | null;
  /** The uptime goal in percent (e.g. 99.9), or null when none is set. */
  uptimeTarget?: number | null;
  /** Seconds between the backend's checks of this service. */
  checkIntervalSeconds?: number;
  /** Website checks: the exact status code that counts as up (null = any 2xx/3xx). */
  expectedStatus?: number | null;
  /** Website checks: text the page must contain to count as up. */
  keyword?: string | null;
  /** The project (a website or app setup) this service is part of, if any. */
  project?: string | null;
  /** Which part of a project it is, if it belongs to one. */
  role?: ServiceRole | null;
}

export type ServiceRole = "frontend" | "app" | "backend" | "server" | "database";

export const SERVICE_ROLE_LABEL: Record<ServiceRole, string> = {
  frontend: "Website",
  app: "App",
  backend: "Backend",
  server: "Server",
  database: "Database",
};

/** "from depends on to" — one connection in the chain between services. */
export interface ServiceLink {
  from: string;
  to: string;
}

export type MonitorCheckType = "HTTP" | "TCP";

/** One point of a service's sparkline. */
export interface TrendPoint {
  latencyMs: number;
  up: boolean;
}

/** One real health check, as shown in the monitor history feed. */
export interface CheckResult {
  checkedAt: string;
  up: boolean;
  latencyMs: number;
}
