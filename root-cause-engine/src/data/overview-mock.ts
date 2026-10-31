import type { DetectedCorrelation, TrendPoint } from "../types/overview";

/**
 * Overview-page-only fixtures. Services, incidents, and signals are all
 * canonical elsewhere (`services-mock.ts`, `incidents-mock.ts`,
 * `signals-mock.ts`) and reach the Overview page through the same
 * hooks/API layer every other page uses — see `pages/OverviewPage.tsx`.
 * What's left here is specific to this page: the 30-minute health trend
 * chart and the correlation preview.
 */

/**
 * ~30 minutes of error-rate / latency samples at 2-minute resolution.
 * Flat baseline until minute 10 (14:31-ish), then a clear step up that
 * lines up with the active incidents and stays elevated through "now".
 */
export const HEALTH_TREND: TrendPoint[] = [
  { minutesAgo: 30, errorRatePct: 0.3, latencyMs: 62 },
  { minutesAgo: 28, errorRatePct: 0.4, latencyMs: 65 },
  { minutesAgo: 26, errorRatePct: 0.3, latencyMs: 58 },
  { minutesAgo: 24, errorRatePct: 0.4, latencyMs: 64 },
  { minutesAgo: 22, errorRatePct: 0.3, latencyMs: 61 },
  { minutesAgo: 20, errorRatePct: 0.5, latencyMs: 67 },
  { minutesAgo: 18, errorRatePct: 0.4, latencyMs: 63 },
  { minutesAgo: 16, errorRatePct: 0.6, latencyMs: 72 },
  { minutesAgo: 14, errorRatePct: 0.9, latencyMs: 96 },
  { minutesAgo: 12, errorRatePct: 1.6, latencyMs: 168 },
  { minutesAgo: 10, errorRatePct: 3.1, latencyMs: 310 },
  { minutesAgo: 8, errorRatePct: 5.8, latencyMs: 540 },
  { minutesAgo: 6, errorRatePct: 7.4, latencyMs: 690 },
  { minutesAgo: 4, errorRatePct: 8.1, latencyMs: 790 },
  { minutesAgo: 2, errorRatePct: 8.6, latencyMs: 828 },
  { minutesAgo: 0, errorRatePct: 8.4, latencyMs: 842 },
];

export const DETECTED_CORRELATION: DetectedCorrelation = {
  chain: ["checkout-api", "payment-service", "postgres-primary"],
  factor: "PostgreSQL connection pool saturation",
  confidencePct: 91,
  evidence: [
    "Connection utilization increased before API errors",
    "payment-service latency increased 3.2x",
    "checkout-api errors followed shortly after",
    "Multiple failing traces converge on payment-service",
  ],
};
