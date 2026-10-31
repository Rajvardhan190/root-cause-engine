import type { Status } from "./status";

/** One span within a trace — a single service's contribution to the request. */
export interface TraceSpan {
  id: string;
  serviceId: string;
  operation: string;
  /** Offset from the trace's start, in ms. */
  startMs: number;
  durationMs: number;
  status: Status;
}

/** A single distributed trace: one request's path through the system. */
export interface Trace {
  id: string;
  /** Entry-point service id — where the request was first received. */
  rootService: string;
  operation: string;
  timestamp: string;
  totalDurationMs: number;
  status: Status;
  spans: TraceSpan[];
}
