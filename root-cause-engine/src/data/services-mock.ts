import type { Service } from "../types/service";
import { SIGNALS_FIXTURE } from "./signals-mock";

/**
 * Canonical service catalog — the single source of truth for "what
 * services exist" across the whole app. Overview, Services, Incidents,
 * Dependencies, and Root Cause all reference services by these same ids,
 * which is what makes cross-page navigation ("this incident affected
 * checkout-api" -> jump to checkout-api in the Services page) actually
 * work instead of pointing at data that doesn't exist elsewhere.
 *
 * `recentActivity` is derived from the shared signal feed
 * (`signals-mock.ts`) rather than hand-duplicated per service, so the
 * Overview page's "Recent Signals" and each service's own activity feed
 * can never drift out of sync.
 */
function activityFor(serviceName: string) {
  return SIGNALS_FIXTURE.filter((signal) => signal.source === serviceName);
}

export const SERVICES_FIXTURE: Service[] = [
  {
    id: "api-gateway",
    name: "API Gateway",
    category: "gateway",
    description:
      "Edge entrypoint for all external traffic — routing, rate limiting, and TLS termination.",
    status: "healthy",
    uptimePct30d: 99.98,
    latencyMs: 42,
    latencyP95Ms: 88,
    errorRatePct: 0.05,
    requestsPerSec: 5200,
    lastIncidentAt: "2026-08-14T09:12:00Z",
    recentActivity: activityFor("api-gateway"),
  },
  {
    id: "authentication-service",
    name: "Authentication Service",
    category: "auth",
    description: "Issues and validates session tokens; backs login, SSO, and API key checks.",
    status: "healthy",
    uptimePct30d: 99.99,
    latencyMs: 45,
    latencyP95Ms: 95,
    errorRatePct: 0.1,
    requestsPerSec: 3200,
    lastIncidentAt: null,
    recentActivity: activityFor("authentication-service"),
  },
  {
    id: "checkout-api",
    name: "Checkout API",
    category: "gateway",
    description: "Customer-facing checkout flow — cart pricing, order creation, and payment kickoff.",
    status: "critical",
    uptimePct30d: 98.21,
    latencyMs: 842,
    latencyP95Ms: 1180,
    errorRatePct: 8.4,
    requestsPerSec: 1240,
    lastIncidentAt: "2026-08-29T14:32:00Z",
    recentActivity: activityFor("checkout-api"),
  },
  {
    id: "payment-service",
    name: "Payment Service",
    category: "payments",
    description: "Processes checkout payments and coordinates with external payment processors.",
    status: "warning",
    uptimePct30d: 99.85,
    latencyMs: 410,
    latencyP95Ms: 780,
    errorRatePct: 2.1,
    requestsPerSec: 980,
    lastIncidentAt: "2026-08-29T14:28:00Z",
    recentActivity: activityFor("payment-service"),
  },
  {
    id: "postgres-primary",
    name: "Database",
    category: "database",
    description: "Primary PostgreSQL cluster backing orders, users, and inventory.",
    status: "warning",
    uptimePct30d: 99.9,
    latencyMs: 95,
    latencyP95Ms: 310,
    errorRatePct: 0.6,
    requestsPerSec: 4400,
    lastIncidentAt: "2026-08-29T14:24:00Z",
    recentActivity: activityFor("postgres-primary"),
  },
  {
    id: "user-service",
    name: "User Service",
    category: "compute",
    description: "Owns user profile, address book, and preference data.",
    status: "healthy",
    uptimePct30d: 99.97,
    latencyMs: 38,
    latencyP95Ms: 72,
    errorRatePct: 0.05,
    requestsPerSec: 2100,
    lastIncidentAt: null,
    recentActivity: activityFor("user-service"),
  },
  {
    id: "notification-service",
    name: "Notification Service",
    category: "messaging",
    description: "Sends transactional email, SMS, and push notifications.",
    status: "healthy",
    uptimePct30d: 99.95,
    latencyMs: 120,
    latencyP95Ms: 240,
    errorRatePct: 0.3,
    requestsPerSec: 540,
    lastIncidentAt: null,
    recentActivity: activityFor("notification-service"),
  },
  {
    id: "inventory-service",
    name: "Inventory Service",
    category: "compute",
    description: "Tracks stock levels and reservations across warehouses.",
    status: "healthy",
    uptimePct30d: 99.96,
    latencyMs: 96,
    latencyP95Ms: 180,
    errorRatePct: 0.2,
    requestsPerSec: 760,
    lastIncidentAt: null,
    recentActivity: activityFor("inventory-service"),
  },
  {
    id: "order-service",
    name: "Order Service",
    category: "compute",
    description: "Owns order lifecycle state after checkout hands off.",
    status: "healthy",
    uptimePct30d: 99.94,
    latencyMs: 88,
    latencyP95Ms: 165,
    errorRatePct: 0.15,
    requestsPerSec: 890,
    lastIncidentAt: null,
    recentActivity: activityFor("order-service"),
  },
  {
    id: "background-worker",
    name: "Background Worker",
    category: "compute",
    description:
      "Processes async jobs — report generation, batch exports, and scheduled cleanup tasks.",
    status: "healthy",
    uptimePct30d: 99.9,
    latencyMs: 340,
    latencyP95Ms: 900,
    errorRatePct: 0.1,
    requestsPerSec: 0.4,
    lastIncidentAt: "2026-08-20T02:00:00Z",
    recentActivity: activityFor("background-worker"),
  },
];

export function getServiceById(id: string): Service | undefined {
  return SERVICES_FIXTURE.find((service) => service.id === id);
}
