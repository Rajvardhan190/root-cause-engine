import type { Status } from "./status";

export type IncidentWorkflowStatus = "Investigating" | "Identified" | "Monitoring" | "Resolved";
export type ImpactLevel = "Low" | "Medium" | "High";

/**
 * An incident — active or resolved. Shown on the Overview page (active
 * only), the Incidents page (all, filterable/sortable), the incident
 * detail route, and referenced by the Root Cause investigation.
 */
export interface Incident {
  id: string;
  severity: Status;
  title: string;
  serviceId: string;
  serviceName: string;
  startedAt: string;
  /** ISO timestamp used for sorting; startedAt stays as the display string. */
  startedAtIso: string;
  resolvedAt?: string;
  workflowStatus: IncidentWorkflowStatus;
  impact: ImpactLevel;
  description: string;
  /** "auto" = opened by the monitoring engine from a real outage;
   *  "sample" = one of the seeded demo incidents. */
  source?: "auto" | "sample";
  /** When someone said "I'm on it" (ISO), and who. Null until then. */
  acknowledgedAt?: string | null;
  acknowledgedBy?: string | null;
}

/** A single observability event — the raw signal stream. */
export interface Signal {
  id: string;
  timestamp: string;
  source: string;
  type: string;
  description: string;
  severity: Status;
}

/** One sample in the error-rate / latency trend line. */
export interface TrendPoint {
  /** Minutes before now, e.g. 30 = "30 minutes ago", 0 = "now". */
  minutesAgo: number;
  errorRatePct: number;
  latencyMs: number;
}

/** Preview of a detected cross-signal correlation (not the full engine yet). */
export interface DetectedCorrelation {
  chain: string[];
  factor: string;
  confidencePct: number;
  evidence: string[];
}
