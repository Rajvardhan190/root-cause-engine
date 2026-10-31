import type { Signal } from "../types/overview";

/**
 * Canonical raw signal feed for the whole app — every service's
 * `recentActivity` (see `services-mock.ts`) is filtered from this same
 * list by `source`, and the Overview page's "Recent Signals" panel and
 * the Root Cause investigation both read from it too. One feed, several
 * views, so there's nothing to keep in sync by hand.
 *
 * `source` is always a canonical service id (see `services-mock.ts`), the
 * same way a real metrics/log backend would tag events by service id
 * rather than a display name.
 *
 * The first eight entries tell the same incident story used by
 * `overview-mock.ts`: a Postgres connection pool saturates, which slows
 * payment-service, which spikes checkout-api's error rate. The rest are
 * unrelated background signals from otherwise-healthy services, so
 * per-service activity feeds don't read as empty.
 */
export const SIGNALS_FIXTURE: Signal[] = [
  {
    id: "sig-1",
    timestamp: "14:41:22",
    source: "checkout-api",
    type: "ERROR_RATE_SPIKE",
    description: "5xx responses exceeded threshold (8.4%)",
    severity: "critical",
  },
  {
    id: "sig-2",
    timestamp: "14:39:08",
    source: "payment-service",
    type: "LATENCY_ANOMALY",
    description: "p95 latency increased 3.2x",
    severity: "warning",
  },
  {
    id: "sig-3",
    timestamp: "14:37:51",
    source: "postgres-primary",
    type: "CONNECTION_POOL",
    description: "Connection utilization reached 91%",
    severity: "warning",
  },
  {
    id: "sig-4",
    timestamp: "14:35:40",
    source: "checkout-api",
    type: "TRACE_FAILURE",
    description: "Multiple traces failing at payment-service call",
    severity: "critical",
  },
  {
    id: "sig-5",
    timestamp: "14:33:15",
    source: "payment-service",
    type: "RETRY_STORM",
    description: "Retry rate increased following timeout errors",
    severity: "warning",
  },
  {
    id: "sig-6",
    timestamp: "14:30:02",
    source: "postgres-primary",
    type: "SLOW_QUERY",
    description: "Query duration p99 exceeded 800ms",
    severity: "warning",
  },
  {
    id: "sig-7",
    timestamp: "14:27:44",
    source: "order-service",
    type: "DEPENDENCY_WARNING",
    description: "Upstream payment-service degraded",
    severity: "info",
  },
  {
    id: "sig-8",
    timestamp: "14:24:19",
    source: "postgres-primary",
    type: "CONNECTION_POOL",
    description: "Connection pool utilization crossed 80%",
    severity: "info",
  },
  {
    id: "sig-9",
    timestamp: "14:41:02",
    source: "api-gateway",
    type: "DEPLOY",
    description: "Rolled out routing config v128 to all edge nodes",
    severity: "info",
  },
  {
    id: "sig-10",
    timestamp: "13:02:11",
    source: "api-gateway",
    type: "RATE_LIMIT",
    description: "Rate limiting triggered for 3 clients",
    severity: "info",
  },
  {
    id: "sig-11",
    timestamp: "09:12:00",
    source: "api-gateway",
    type: "LATENCY_ANOMALY",
    description: "p95 latency briefly exceeded 300ms",
    severity: "warning",
  },
  {
    id: "sig-12",
    timestamp: "14:20:44",
    source: "authentication-service",
    type: "TOKEN_VOLUME",
    description: "Session token issuance volume nominal",
    severity: "info",
  },
  {
    id: "sig-13",
    timestamp: "11:05:19",
    source: "authentication-service",
    type: "DEPLOY",
    description: "Rotated signing keys on schedule",
    severity: "info",
  },
  {
    id: "sig-14",
    timestamp: "13:58:30",
    source: "notification-service",
    type: "QUEUE_DEPTH",
    description: "Queue depth nominal, under 200 messages",
    severity: "info",
  },
  {
    id: "sig-15",
    timestamp: "14:00:00",
    source: "background-worker",
    type: "JOB_COMPLETE",
    description: "Nightly export batch completed (2,401 records)",
    severity: "info",
  },
  {
    id: "sig-16",
    timestamp: "02:00:00",
    source: "background-worker",
    type: "JOB_FAILURE",
    description: "Cleanup job retried after a transient timeout",
    severity: "warning",
  },
  {
    id: "sig-17",
    timestamp: "12:44:10",
    source: "user-service",
    type: "CACHE_HIT_RATE",
    description: "Profile cache hit rate steady at 96%",
    severity: "info",
  },
  {
    id: "sig-18",
    timestamp: "10:15:02",
    source: "inventory-service",
    type: "STOCK_SYNC",
    description: "Warehouse stock sync completed, 0 conflicts",
    severity: "info",
  },
];
