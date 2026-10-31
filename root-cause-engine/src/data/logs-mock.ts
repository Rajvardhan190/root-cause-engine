import type { LogEntry, LogLevel } from "../types/log";

/**
 * Structured log fixtures, generated from a small set of realistic
 * per-service message templates rather than hand-typed one by one — the
 * point of a generator here is variety and volume without hardcoding a
 * huge literal array. Swap `generateLogs()`'s body for a real log query
 * later; `LogEntry` and everything downstream (LogsPage, filters) stays
 * the same.
 *
 * The checkout-api / payment-service / postgres-primary / background-worker
 * templates intentionally echo the same incident story used by
 * `signals-mock.ts`, so the Logs page reads as real evidence for the same
 * events rather than unrelated noise.
 */
interface LogTemplate {
  service: string;
  level: LogLevel;
  message: string;
}

const TEMPLATES: LogTemplate[] = [
  { service: "checkout-api", level: "critical", message: "POST /checkout failed: upstream payment-service timeout after 5000ms" },
  { service: "checkout-api", level: "error", message: "Order creation failed: 502 from payment-service" },
  { service: "checkout-api", level: "warn", message: "Retrying payment-service call (attempt 2/3)" },
  { service: "checkout-api", level: "info", message: "Checkout request received" },
  { service: "checkout-api", level: "debug", message: "Cart pricing calculated in 12ms" },
  { service: "payment-service", level: "error", message: "Payment authorization timed out waiting on postgres-primary" },
  { service: "payment-service", level: "warn", message: "Connection pool wait time exceeded 200ms" },
  { service: "payment-service", level: "warn", message: "Retrying database query after timeout" },
  { service: "payment-service", level: "info", message: "Payment authorized" },
  { service: "postgres-primary", level: "warn", message: "Connection pool utilization at 91%" },
  { service: "postgres-primary", level: "warn", message: "Slow query detected: 812ms (SELECT * FROM payments WHERE ...)" },
  { service: "postgres-primary", level: "info", message: "Checkpoint completed" },
  { service: "postgres-primary", level: "debug", message: "Autovacuum worker started on table orders" },
  { service: "api-gateway", level: "info", message: "Deployed routing config v128 to all edge nodes" },
  { service: "api-gateway", level: "info", message: "Health check passed for all upstreams" },
  { service: "api-gateway", level: "warn", message: "Rate limit triggered for client 203.0.113.42" },
  { service: "authentication-service", level: "info", message: "Issued session token" },
  { service: "authentication-service", level: "info", message: "Rotated signing keys on schedule" },
  { service: "authentication-service", level: "warn", message: "Repeated failed login attempts from 198.51.100.7" },
  { service: "user-service", level: "info", message: "Profile cache refreshed" },
  { service: "user-service", level: "debug", message: "GET /users/:id served from cache" },
  { service: "notification-service", level: "info", message: "Sent transactional email" },
  { service: "notification-service", level: "warn", message: "Queue depth increasing: 180 messages" },
  { service: "inventory-service", level: "info", message: "Warehouse stock sync completed" },
  { service: "inventory-service", level: "debug", message: "Reservation released for order ORD-88213" },
  { service: "order-service", level: "info", message: "Order status transitioned to SHIPPED" },
  { service: "order-service", level: "warn", message: "Upstream payment-service degraded, applying backoff" },
  { service: "background-worker", level: "info", message: "Nightly export batch completed (2,401 records)" },
  { service: "background-worker", level: "error", message: "Cleanup job failed: connection to postgres-primary timed out" },
  { service: "background-worker", level: "debug", message: "Job queue polled, 0 pending" },
];

function pad(n: number): string {
  return Math.floor(n).toString().padStart(2, "0");
}

/** "Now" is pinned to match the most recent signal in signals-mock.ts. */
function timestampFor(minutesAgo: number, secondOffset: number): string {
  const totalSeconds = 14 * 3600 + 41 * 60 + 22 - Math.round(minutesAgo * 60) + secondOffset;
  const wrapped = ((totalSeconds % 86400) + 86400) % 86400;
  const hours = Math.floor(wrapped / 3600);
  const minutes = Math.floor((wrapped % 3600) / 60);
  const seconds = wrapped % 60;
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

function generateLogs(): LogEntry[] {
  const entries: LogEntry[] = [];
  const windowMinutes = 50;
  let counter = 0;

  for (let minutesAgo = windowMinutes; minutesAgo >= 0; minutesAgo -= 1) {
    // Two log lines per minute, cycling deterministically through templates
    // so the feed has steady volume without repeating the same line twice
    // in a row.
    for (let slot = 0; slot < 2; slot += 1) {
      const templateIndex = (minutesAgo * 5 + slot * 11) % TEMPLATES.length;
      const template = TEMPLATES[templateIndex];
      counter += 1;
      entries.push({
        id: `log-${counter}`,
        timestamp: timestampFor(minutesAgo, slot * 17),
        service: template.service,
        level: template.level,
        message: template.message,
        requestId: `req-${(0xa000 + counter).toString(16)}`,
      });
    }
  }

  return entries.sort((a, b) => (a.timestamp < b.timestamp ? 1 : a.timestamp > b.timestamp ? -1 : 0));
}

export const LOGS_FIXTURE: LogEntry[] = generateLogs();
