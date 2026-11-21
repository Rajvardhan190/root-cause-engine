import { apiGet, apiGetOrNull, apiPost, apiPut } from "../lib/api";
import type { Status } from "../types/status";

/** A project's public status page setting (managing it needs a login). */
export interface StatusPageSetting {
  project: string;
  /** The part of the public link: /status/<slug>. */
  slug: string;
  enabled: boolean;
}

/** Gives the project's status page a new random link; the old one stops working. */
export const newStatusPageLink = (project: string) =>
  apiPost<StatusPageSetting>(`/status-pages/${encodeURIComponent(project)}/new-link`, {});

export const fetchStatusPages = () => apiGet<StatusPageSetting[]>("/status-pages");

export const setStatusPageEnabled = (project: string, enabled: boolean) =>
  apiPut<StatusPageSetting>(`/status-pages/${encodeURIComponent(project)}`, { enabled });

/** The public link for a status page on this site. */
export function statusPageUrl(slug: string): string {
  return `${window.location.origin}/status/${slug}`;
}

/** What anyone can see on a public page. Contains no addresses, hosts or keys. */
export interface PublicStatus {
  project: string;
  overall: Status;
  parts: { name: string; status: Status; uptimePct30d: number; lastCheckedAt: string | null }[];
  incidents: { title: string; status: "Ongoing" | "Resolved"; startedAt: string; resolvedAt: string | null }[];
  updatedAt: string;
}

/** Public (no login). Returns null when the page doesn't exist or is switched off. */
export const fetchPublicStatus = (slug: string) =>
  apiGetOrNull<PublicStatus>(`/public/status/${encodeURIComponent(slug)}`);
