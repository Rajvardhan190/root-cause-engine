import { apiGet } from "../lib/api";
import type { Signal } from "../types/overview";

/**
 * Data-access layer for the raw signal feed — backed by the real backend
 * (`/api/signals`). Components and hooks only import this file, so swapping
 * mock → API happened here alone.
 */
export async function fetchRecentSignals(limit = 8): Promise<Signal[]> {
  return apiGet<Signal[]>(`/signals?limit=${limit}`);
}
