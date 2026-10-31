import type { Status } from "../types/status";
import type { Service } from "../types/service";

export interface SystemSummary {
  total: number;
  healthy: number;
  warning: number;
  critical: number;
  /** Worst status across all services — drives the overall banner. */
  overall: Status;
}

/** Roll a list of services up into overall counts + a single worst-case status. */
export function summarizeServices(services: Service[]): SystemSummary {
  const summary = {
    total: services.length,
    healthy: 0,
    warning: 0,
    critical: 0,
  };

  for (const service of services) {
    if (service.status === "healthy") summary.healthy += 1;
    else if (service.status === "warning") summary.warning += 1;
    else if (service.status === "critical") summary.critical += 1;
  }

  const overall: Status =
    summary.critical > 0 ? "critical" : summary.warning > 0 ? "warning" : "healthy";

  return { ...summary, overall };
}

export const OVERALL_STATUS_LABEL: Record<Status, string> = {
  healthy: "Operational",
  warning: "Degraded",
  critical: "Critical",
  info: "Informational",
  unknown: "Unknown",
};

/** Format a Date as HH:MM:SS for the mono "last updated" readout. */
export function formatClock(date: Date): string {
  return date.toLocaleTimeString("en-US", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}
