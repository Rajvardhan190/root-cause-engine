import type { Investigation } from "../types/investigation";

/**
 * Fixture investigations, keyed by incident id. Only INC-4471 (the active
 * checkout-api incident) and one resolved historical incident have a
 * populated investigation, on purpose — most incidents in a real system
 * would sit at "not_started" until someone (or something) opens them,
 * which is exactly what `getInvestigationForIncident` falls back to below.
 */
export const INVESTIGATIONS_FIXTURE: Investigation[] = [
  {
    incidentId: "INC-4471",
    status: "preview_available",
    summary:
      "A PostgreSQL connection pool saturation on postgres-primary appears to be the upstream cause of the checkout-api error spike.",
    affectedServiceIds: ["checkout-api", "payment-service", "postgres-primary"],
    relatedSignalIds: ["sig-1", "sig-2", "sig-3", "sig-4", "sig-5", "sig-6", "sig-8"],
    contributingFactors: [
      {
        id: "factor-1",
        description: "PostgreSQL connection pool saturation on postgres-primary",
        confidencePct: 91,
        relatedServiceIds: ["postgres-primary", "payment-service", "checkout-api"],
        evidence: [
          "Connection utilization crossed 80% at 14:24, then 91% at 14:37",
          "payment-service p95 latency increased 3.2x shortly after",
          "checkout-api 5xx rate rose to 8.4% following the latency increase",
          "Multiple failing traces converge on the payment-service -> postgres-primary call",
        ],
      },
      {
        id: "factor-2",
        description: "Retry amplification from payment-service compounding load on postgres-primary",
        confidencePct: 54,
        relatedServiceIds: ["payment-service", "postgres-primary"],
        evidence: [
          "Retry rate increased at 14:33, before the connection pool alert fully resolved",
          "Retries against an already-saturated pool would extend recovery time",
        ],
      },
    ],
  },
  {
    incidentId: "INC-4401",
    status: "preview_available",
    summary:
      "Postmortem finding: an expired TLS certificate on the upstream payment processor rejected all payment-service requests.",
    affectedServiceIds: ["payment-service"],
    relatedSignalIds: [],
    contributingFactors: [
      {
        id: "factor-3",
        description: "Expired TLS certificate on the external payment processor integration",
        confidencePct: 97,
        relatedServiceIds: ["payment-service"],
        evidence: [
          "100% of outbound requests to the processor failed with a TLS handshake error",
          "Certificate expiry timestamp matched the incident start time exactly",
          "Resolved immediately after the certificate was rotated",
        ],
      },
    ],
  },
];

export function getInvestigationForIncident(incidentId: string): Investigation {
  const found = INVESTIGATIONS_FIXTURE.find((inv) => inv.incidentId === incidentId);
  if (found) return found;

  return {
    incidentId,
    status: "not_started",
    summary: "No investigation has been started for this incident yet.",
    affectedServiceIds: [],
    relatedSignalIds: [],
    contributingFactors: [],
  };
}
