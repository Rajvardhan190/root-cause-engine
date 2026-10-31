import type { Incident } from "../types/overview";

/**
 * Canonical incident list — active and historical. The Overview page's
 * "Active Incidents" panel, the Incidents page (full list with filtering),
 * the incident detail route, and the Root Cause investigation all read
 * from this one array so an incident id means the same thing everywhere.
 *
 * The three active incidents tell one coherent story (the same one
 * `signals-mock.ts` and `services-mock.ts` reflect): a Postgres connection
 * pool saturates, which slows payment-service, which spikes checkout-api's
 * error rate. The rest are resolved incidents from the past few weeks,
 * included so the Incidents page's filtering/sorting has something real
 * to do.
 */
export const INCIDENTS_FIXTURE: Incident[] = [
  {
    id: "INC-4471",
    severity: "critical",
    title: "Checkout API error rate spike",
    serviceId: "checkout-api",
    serviceName: "Checkout API",
    startedAt: "14:32",
    startedAtIso: "2026-08-29T14:32:00Z",
    workflowStatus: "Investigating",
    impact: "High",
    description:
      "HTTP 5xx responses increased sharply following elevated payment-service latency.",
  },
  {
    id: "INC-4470",
    severity: "warning",
    title: "Payment service latency degradation",
    serviceId: "payment-service",
    serviceName: "Payment Service",
    startedAt: "14:28",
    startedAtIso: "2026-08-29T14:28:00Z",
    workflowStatus: "Identified",
    impact: "Medium",
    description:
      "p95 latency increased 3.2x after a rise in postgres-primary connection wait time.",
  },
  {
    id: "INC-4468",
    severity: "warning",
    title: "Elevated connection pool utilization",
    serviceId: "postgres-primary",
    serviceName: "Database",
    startedAt: "14:24",
    startedAtIso: "2026-08-29T14:24:00Z",
    workflowStatus: "Monitoring",
    impact: "Low",
    description: "Connection pool utilization crossed the 90% capacity threshold.",
  },
  {
    id: "INC-4452",
    severity: "critical",
    title: "Background Worker job queue backlog",
    serviceId: "background-worker",
    serviceName: "Background Worker",
    startedAt: "2026-08-20 02:00",
    startedAtIso: "2026-08-20T02:00:00Z",
    resolvedAt: "2026-08-20T03:40:00Z",
    workflowStatus: "Resolved",
    impact: "Medium",
    description:
      "Cleanup job repeatedly timed out against postgres-primary, backing up the queue for ~100 minutes before a retry policy fix resolved it.",
  },
  {
    id: "INC-4433",
    severity: "warning",
    title: "API Gateway latency anomaly",
    serviceId: "api-gateway",
    serviceName: "API Gateway",
    startedAt: "2026-08-14 09:12",
    startedAtIso: "2026-08-14T09:12:00Z",
    resolvedAt: "2026-08-14T09:47:00Z",
    workflowStatus: "Resolved",
    impact: "Low",
    description: "p95 latency briefly exceeded 300ms during a routing config rollout.",
  },
  {
    id: "INC-4401",
    severity: "critical",
    title: "Payment Service outage",
    serviceId: "payment-service",
    serviceName: "Payment Service",
    startedAt: "2026-08-06 03:15",
    startedAtIso: "2026-08-06T03:15:00Z",
    resolvedAt: "2026-08-06T04:02:00Z",
    workflowStatus: "Resolved",
    impact: "High",
    description:
      "Upstream payment processor rejected all requests for 47 minutes following a certificate expiry.",
  },
  {
    id: "INC-4380",
    severity: "warning",
    title: "Notification Service delivery delay",
    serviceId: "notification-service",
    serviceName: "Notification Service",
    startedAt: "2026-07-29 16:20",
    startedAtIso: "2026-07-29T16:20:00Z",
    resolvedAt: "2026-07-29T17:05:00Z",
    workflowStatus: "Resolved",
    impact: "Low",
    description: "Email delivery queue depth grew during a third-party provider slowdown.",
  },
  {
    id: "INC-4362",
    severity: "critical",
    title: "Database failover",
    serviceId: "postgres-primary",
    serviceName: "Database",
    startedAt: "2026-07-22 11:05",
    startedAtIso: "2026-07-22T11:05:00Z",
    resolvedAt: "2026-07-22T11:19:00Z",
    workflowStatus: "Resolved",
    impact: "High",
    description: "Primary node failed a health check and traffic failed over to the replica.",
  },
];

export function getIncidentById(id: string): Incident | undefined {
  return INCIDENTS_FIXTURE.find((incident) => incident.id === id);
}

export function getIncidentsForService(serviceId: string): Incident[] {
  return INCIDENTS_FIXTURE.filter((incident) => incident.serviceId === serviceId);
}
