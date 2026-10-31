import { INVESTIGATIONS_FIXTURE, getInvestigationForIncident } from "../data/rootcause-mock";
import { SIGNALS_FIXTURE } from "../data/signals-mock";
import type { Investigation } from "../types/investigation";
import type { Signal } from "../types/overview";

const MOCK_LATENCY_MS = 300;

function delay<T>(value: T): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), MOCK_LATENCY_MS));
}

/**
 * Data-access layer for root-cause investigations. This is the seam a
 * real correlation/analysis engine plugs into: same return shape
 * (`Investigation`), different implementation behind this one function.
 */
export async function fetchInvestigation(incidentId: string): Promise<Investigation> {
  return delay(getInvestigationForIncident(incidentId));
}

/**
 * Every investigation that exists (for the Admin Dashboard's "Root Cause
 * Statistics" panel — how many incidents actually have a finding, not
 * just the one currently being viewed).
 */
export async function fetchAllInvestigations(): Promise<Investigation[]> {
  return delay(INVESTIGATIONS_FIXTURE);
}

export async function fetchRelatedSignals(signalIds: string[]): Promise<Signal[]> {
  const idSet = new Set(signalIds);
  return delay(SIGNALS_FIXTURE.filter((signal) => idSet.has(signal.id)));
}
