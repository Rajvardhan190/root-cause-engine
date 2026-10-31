import { apiGetOrNull } from "../lib/api";

/**
 * The root-cause analysis. It is a best guess made by fixed rules from the
 * real check history and the dependency chain, and every screen that shows it
 * says so.
 */

export interface DiagnosisSuggestion {
  /** "quick" brings things back for now, "proper" removes the reason, "check" is a checklist. */
  type: "quick" | "proper" | "check";
  title: string;
  steps: string[];
  commands: string[];
  note: string | null;
}

export interface DiagnosisCause {
  serviceId: string;
  serviceName: string;
  role: string | null;
  confidencePct: number;
  confidence: "high" | "medium" | "low";
  /** The kind of failure, for example DATABASE_DOWN. */
  kind: string;
  /** The evidence, in plain English, oldest first. */
  reasoning: string[];
  suggestions: DiagnosisSuggestion[];
}

export interface DiagnosisAffected {
  serviceId: string;
  serviceName: string;
  role: string | null;
  failedAt: string;
  recoveredAt: string | null;
  because: string;
}

export interface DiagnosisTimelineEntry {
  at: string;
  text: string;
  serviceId: string;
}

export interface Diagnosis {
  /** found, limited (chain incomplete), unclear (not enough history), healthy, or sample. */
  state: "found" | "limited" | "unclear" | "healthy" | "sample";
  headline: string;
  summary: string;
  causes: DiagnosisCause[];
  affected: DiagnosisAffected[];
  timeline: DiagnosisTimelineEntry[];
  generatedAt: string;
  /** Shown next to every suggestion. */
  suggestionNote: string;
  /** Shown once under the whole analysis. */
  disclaimer: string;
}

/** The likely cause of one incident. Null if the incident doesn't exist. */
export const fetchIncidentDiagnosis = (id: string) =>
  apiGetOrNull<Diagnosis>(`/incidents/${encodeURIComponent(id)}/diagnosis`);

/** What is wrong with a service right now. Null if the service doesn't exist. */
export const fetchServiceDiagnosis = (id: string) =>
  apiGetOrNull<Diagnosis>(`/services/${encodeURIComponent(id)}/diagnosis`);
