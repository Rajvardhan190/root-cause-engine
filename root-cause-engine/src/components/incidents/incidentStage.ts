import type { Incident } from "../../types/overview";

export const STAGE_LABELS = ["Normal", "Anomaly", "Degradation", "Failure", "Impact"] as const;

export type StageIndex = 0 | 1 | 2 | 3 | 4;

export const STAGE_COLOR_VARS: Record<StageIndex, string> = {
  0: "var(--color-healthy)",
  1: "var(--color-info)",
  2: "var(--color-warning)",
  3: "var(--color-critical)",
  4: "var(--color-critical)",
};

export interface IncidentStage {
  index: StageIndex;
  label: (typeof STAGE_LABELS)[number];
  /** True once the incident's workflow has closed — the peak is history, not current. */
  resolved: boolean;
  color: string;
}

/**
 * Places an incident on the brief's NORMAL -> ANOMALY -> DEGRADATION ->
 * FAILURE -> IMPACT spectrum using only real fields already on `Incident`:
 * `severity` (how bad the signal reads) refined by `impact` (how far it
 * reached) decides the peak stage, and `workflowStatus` decides whether
 * that peak is still the incident's live position or already behind it.
 *
 * This deliberately does NOT invent intermediate timestamps or a
 * reconstructed sequence — it's the incident's CURRENT position on the
 * spectrum. The real chronological reconstruction is the timeline on the
 * Root Cause page, built from actual check and signal timestamps.
 */
export function getIncidentStage(incident: Incident): IncidentStage {
  let index: StageIndex;
  switch (incident.severity) {
    case "critical":
      index = incident.impact === "High" ? 4 : 3;
      break;
    case "warning":
      index = incident.impact === "High" ? 3 : 2;
      break;
    case "info":
      index = 1;
      break;
    case "healthy":
    case "unknown":
    default:
      index = 0;
  }
  return {
    index,
    label: STAGE_LABELS[index],
    resolved: incident.workflowStatus === "Resolved",
    color: STAGE_COLOR_VARS[index],
  };
}
