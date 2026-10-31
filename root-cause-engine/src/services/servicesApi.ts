import { apiDelete, apiGet, apiGetOrNull, apiPost, apiPut } from "../lib/api";
import type { CheckResult, MonitorCheckType, Service } from "../types/service";

/**
 * Data-access layer for the service inventory — backed by the real backend
 * (`/api/services`). This is the only file the rest of the app imports
 * service data from, so swapping mock → API happened here alone.
 */

export async function fetchServices(): Promise<Service[]> {
  return apiGet<Service[]>("/services");
}

export async function fetchServiceById(id: string): Promise<Service | undefined> {
  const service = await apiGetOrNull<Service>(`/services/${encodeURIComponent(id)}`);
  return service ?? undefined;
}

/**
 * Add a real target for the backend to monitor (a website, or a host:port).
 * The server does one live check immediately and returns the created service,
 * so the response already carries real numbers.
 */
export async function addMonitoredService(input: {
  name: string;
  /** Not needed for "PUSH" (the app reports in by itself). */
  url?: string;
  checkType?: MonitorCheckType | "PUSH";
}): Promise<Service> {
  return apiPost<Service>("/services", input);
}

/**
 * Connect an app: returns a brand-new secret API key. It is shown only once,
 * and calling this again replaces (and invalidates) the previous key.
 */
export async function createIngestKey(id: string): Promise<string> {
  const result = await apiPost<{ key: string }>(`/services/${encodeURIComponent(id)}/ingest-key`, {});
  return result.key;
}

/** Send a plain heartbeat for a connected app, to confirm the connection works. */
export async function sendTestReport(id: string): Promise<Service> {
  return apiPost<Service>(`/services/${encodeURIComponent(id)}/test-report`, {});
}

/** Disconnect an app: its API key stops working. */
export async function revokeIngestKey(id: string): Promise<void> {
  return apiDelete(`/services/${encodeURIComponent(id)}/ingest-key`);
}

/** Change a service's name and/or monitoring target. Only the fields sent change. */
export async function updateService(
  id: string,
  input: {
    name?: string;
    url?: string;
    checkType?: MonitorCheckType;
    /** Seconds between checks: 15, 30, 60, 300, 600 or 1800. */
    checkIntervalSeconds?: number;
    /** Website checks: the status code that counts as up; 0 clears it. */
    expectedStatus?: number;
    /** Website checks: text the page must contain; empty clears it. */
    keyword?: string;
    /** Uptime goal in percent (90 to 99.999); 0 clears it. */
    uptimeTarget?: number;
  },
): Promise<Service> {
  return apiPut<Service>(`/services/${encodeURIComponent(id)}`, input);
}

/** Remove a user-added monitored service (seed services are protected server-side). */
export async function deleteService(id: string): Promise<void> {
  return apiDelete(`/services/${encodeURIComponent(id)}`);
}

export async function pauseService(id: string): Promise<Service> {
  return apiPost<Service>(`/services/${encodeURIComponent(id)}/pause`, {});
}

export async function resumeService(id: string): Promise<Service> {
  return apiPost<Service>(`/services/${encodeURIComponent(id)}/resume`, {});
}

/** Run one real check right now and return the updated service. */
export async function checkServiceNow(id: string): Promise<Service> {
  return apiPost<Service>(`/services/${encodeURIComponent(id)}/check`, {});
}

/** Recent real checks for one service, newest first. */
export async function fetchServiceChecks(id: string, limit = 50): Promise<CheckResult[]> {
  return apiGet<CheckResult[]>(`/services/${encodeURIComponent(id)}/checks?limit=${limit}`);
}
