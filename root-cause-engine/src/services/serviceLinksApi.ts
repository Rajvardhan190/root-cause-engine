import { apiDelete, apiGet, apiPost } from "../lib/api";
import type { ServiceLink } from "../types/service";

/** The "depends on" chain between services (real data, stored in PostgreSQL). */

export async function fetchServiceLinks(): Promise<ServiceLink[]> {
  return apiGet<ServiceLink[]>("/service-links");
}

/** Say that `from` depends on `to`. The server refuses loops and duplicates with a clear message. */
export async function addServiceLink(from: string, to: string): Promise<ServiceLink> {
  return apiPost<ServiceLink>("/service-links", { from, to });
}

export async function removeServiceLink(from: string, to: string): Promise<void> {
  return apiDelete(`/service-links?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
}
