/**
 * Root Cause investigation types.
 *
 * IMPORTANT: nothing here represents a working analysis engine. An
 * `Investigation` is a container for whatever a real correlation/root-cause
 * engine would eventually produce — affected services, related signals,
 * candidate contributing factors with confidence and evidence — populated
 * for now from hand-authored fixtures. The Root Cause page labels this
 * explicitly as a preview so it's never mistaken for automated detection.
 */
export type InvestigationStatus = "not_started" | "preview_available";

export interface ContributingFactor {
  id: string;
  description: string;
  confidencePct: number;
  evidence: string[];
  relatedServiceIds: string[];
}

export interface Investigation {
  incidentId: string;
  status: InvestigationStatus;
  /** One-line summary of what the (mock) investigation found so far. */
  summary: string;
  affectedServiceIds: string[];
  relatedSignalIds: string[];
  contributingFactors: ContributingFactor[];
}
