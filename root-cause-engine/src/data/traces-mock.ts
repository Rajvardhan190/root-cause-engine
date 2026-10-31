import type { Trace } from "../types/trace";

/**
 * Trace fixtures. The first trace is the failing checkout request behind
 * INC-4471 — its spans are exactly the chain (checkout-api -> payment-service
 * -> postgres-primary) that `rootcause-mock.ts` and `signals-mock.ts`
 * already describe, so a demo can go signal -> log -> trace -> root cause
 * and see the same story from every angle. The rest are healthy traces
 * from other flows, so the list doesn't read as one incident repeated.
 */
export const TRACES_FIXTURE: Trace[] = [
  {
    id: "trc-98213",
    rootService: "checkout-api",
    operation: "POST /checkout",
    timestamp: "14:41:22",
    totalDurationMs: 5210,
    status: "critical",
    spans: [
      { id: "span-1", serviceId: "checkout-api", operation: "POST /checkout", startMs: 0, durationMs: 5210, status: "critical" },
      { id: "span-2", serviceId: "checkout-api", operation: "validate cart", startMs: 2, durationMs: 14, status: "healthy" },
      { id: "span-3", serviceId: "payment-service", operation: "authorize payment", startMs: 20, durationMs: 5120, status: "critical" },
      { id: "span-4", serviceId: "postgres-primary", operation: "INSERT payments", startMs: 45, durationMs: 5060, status: "critical" },
    ],
  },
  {
    id: "trc-98207",
    rootService: "checkout-api",
    operation: "POST /checkout",
    timestamp: "14:38:05",
    totalDurationMs: 3980,
    status: "warning",
    spans: [
      { id: "span-5", serviceId: "checkout-api", operation: "POST /checkout", startMs: 0, durationMs: 3980, status: "warning" },
      { id: "span-6", serviceId: "payment-service", operation: "authorize payment", startMs: 18, durationMs: 3890, status: "warning" },
      { id: "span-7", serviceId: "postgres-primary", operation: "INSERT payments", startMs: 40, durationMs: 3820, status: "warning" },
    ],
  },
  {
    id: "trc-98150",
    rootService: "checkout-api",
    operation: "POST /checkout",
    timestamp: "14:12:40",
    totalDurationMs: 118,
    status: "healthy",
    spans: [
      { id: "span-8", serviceId: "checkout-api", operation: "POST /checkout", startMs: 0, durationMs: 118, status: "healthy" },
      { id: "span-9", serviceId: "checkout-api", operation: "validate cart", startMs: 2, durationMs: 11, status: "healthy" },
      { id: "span-10", serviceId: "user-service", operation: "GET profile", startMs: 15, durationMs: 22, status: "healthy" },
      { id: "span-11", serviceId: "inventory-service", operation: "reserve stock", startMs: 38, durationMs: 28, status: "healthy" },
      { id: "span-12", serviceId: "payment-service", operation: "authorize payment", startMs: 68, durationMs: 31, status: "healthy" },
      { id: "span-13", serviceId: "postgres-primary", operation: "INSERT payments", startMs: 74, durationMs: 19, status: "healthy" },
      { id: "span-14", serviceId: "order-service", operation: "POST order", startMs: 100, durationMs: 15, status: "healthy" },
    ],
  },
  {
    id: "trc-97998",
    rootService: "api-gateway",
    operation: "POST /auth/login",
    timestamp: "13:58:11",
    totalDurationMs: 64,
    status: "healthy",
    spans: [
      { id: "span-15", serviceId: "api-gateway", operation: "POST /auth/login", startMs: 0, durationMs: 64, status: "healthy" },
      { id: "span-16", serviceId: "authentication-service", operation: "verify credentials", startMs: 4, durationMs: 48, status: "healthy" },
      { id: "span-17", serviceId: "postgres-primary", operation: "SELECT users", startMs: 12, durationMs: 22, status: "healthy" },
    ],
  },
  {
    id: "trc-97940",
    rootService: "order-service",
    operation: "PATCH /orders/:id/status",
    timestamp: "13:44:02",
    totalDurationMs: 812,
    status: "warning",
    spans: [
      { id: "span-18", serviceId: "order-service", operation: "PATCH /orders/:id/status", startMs: 0, durationMs: 812, status: "warning" },
      { id: "span-19", serviceId: "postgres-primary", operation: "UPDATE orders", startMs: 8, durationMs: 40, status: "healthy" },
      { id: "span-20", serviceId: "notification-service", operation: "send email", startMs: 55, durationMs: 720, status: "warning" },
    ],
  },
  {
    id: "trc-97881",
    rootService: "background-worker",
    operation: "job: nightly-export",
    timestamp: "02:00:04",
    totalDurationMs: 41200,
    status: "healthy",
    spans: [
      { id: "span-21", serviceId: "background-worker", operation: "job: nightly-export", startMs: 0, durationMs: 41200, status: "healthy" },
      { id: "span-22", serviceId: "postgres-primary", operation: "SELECT orders (batch)", startMs: 20, durationMs: 38900, status: "healthy" },
    ],
  },
];
