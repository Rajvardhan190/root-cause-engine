import { apiGet, apiGetOrNull, apiPost } from "../lib/api";
import type { Incident } from "../types/overview";

/**
 * Data-access layer for incidents — backed by the real backend
 * (`/api/incidents`). Same shape as `servicesApi.ts`: components and hooks
 * never import `data/incidents-mock.ts` directly, so swapping mock → API
 * happened here alone.
 */

export async function fetchIncidents(): Promise<Incident[]> {
  return apiGet<Incident[]>("/incidents");
}

export async function fetchIncidentById(id: string): Promise<Incident | undefined> {
  const incident = await apiGetOrNull<Incident>(`/incidents/${encodeURIComponent(id)}`);
  return incident ?? undefined;
}

export async function fetchIncidentsForService(serviceId: string): Promise<Incident[]> {
  return apiGet<Incident[]>(`/incidents?serviceId=${encodeURIComponent(serviceId)}`);
}

/** "I'm on it": records who took the incident and when (the first person is kept). */
export async function acknowledgeIncident(id: string): Promise<Incident> {
  return apiPost<Incident>(`/incidents/${encodeURIComponent(id)}/acknowledge`, {});
}

export interface IncidentNote {
  id: number;
  author: string;
  text: string;
  createdAt: string;
}

export async function fetchIncidentNotes(id: string): Promise<IncidentNote[]> {
  return apiGet<IncidentNote[]>(`/incidents/${encodeURIComponent(id)}/notes`);
}

export async function addIncidentNote(id: string, text: string): Promise<IncidentNote> {
  return apiPost<IncidentNote>(`/incidents/${encodeURIComponent(id)}/notes`, { text });
}

/** A first draft of the incident report, in Markdown. */
export async function fetchPostmortem(id: string): Promise<{ markdown: string; fileName: string }> {
  return apiGet<{ markdown: string; fileName: string }>(`/incidents/${encodeURIComponent(id)}/postmortem`);
}
