import { apiGet } from "../lib/api";
import type { Trace } from "../types/trace";

interface ApiTrace extends Omit<Trace, "timestamp"> {
  /** ISO time the trace was reported. */
  timestamp: string;
}

/** The newest real request traces reported by connected apps. */
export async function fetchTraces(): Promise<Trace[]> {
  const traces = await apiGet<ApiTrace[]>("/traces");
  // The page shows the time as "HH:mm:ss UTC".
  return traces.map((t) => ({ ...t, timestamp: new Date(t.timestamp).toISOString().slice(11, 19) }));
}
