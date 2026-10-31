/**
 * Canonical status vocabulary for the platform.
 *
 * Every service, incident, dependency edge, and check in the system
 * resolves to exactly one of these. Keeping the set small (and shared
 * across the whole app) is what lets the status rail / badge / dot
 * components stay simple and consistent everywhere they appear.
 */
export type Status = "healthy" | "warning" | "critical" | "info" | "unknown";

export interface StatusMeta {
  label: string;
  description: string;
}

export const STATUS_META: Record<Status, StatusMeta> = {
  healthy: {
    label: "Healthy",
    description: "Operating within expected parameters.",
  },
  warning: {
    label: "Warning",
    description: "Degraded or trending toward failure.",
  },
  critical: {
    label: "Critical",
    description: "Active failure requiring attention.",
  },
  info: {
    label: "Informational",
    description: "Neutral signal, no action implied.",
  },
  unknown: {
    label: "Unknown",
    description: "Not instrumented or no recent signal.",
  },
};
