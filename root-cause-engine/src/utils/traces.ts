import type { TraceSpan } from "../types/trace";

export function formatDuration(ms: number): string {
  if (ms >= 1000) return `${(ms / 1000).toFixed(2)}s`;
  return `${Math.round(ms)}ms`;
}

/** A span annotated with its nesting depth within the trace's call stack. */
export interface SpanWithDepth extends TraceSpan {
  depth: number;
}

/**
 * Derives each span's call-stack depth purely from real interval
 * containment. `TraceSpan` carries no `parentId` — real tracers often
 * don't need one either, since a child span's [start, start+duration]
 * window necessarily falls inside its parent's — so depth is reconstructed
 * the same way a flame graph would: walk spans in start order, keeping a
 * stack of "currently open" ancestors, and pop any span this one no longer
 * fits inside before reading the stack depth.
 *
 * This is what lets the waterfall show real parent/child indentation (the
 * brief's "USER REQUEST -> API -> AUTH -> DATABASE" shape) without
 * fabricating a field the data model doesn't have.
 */
export function computeSpanDepths(spans: TraceSpan[]): SpanWithDepth[] {
  const ordered = [...spans].sort((a, b) => a.startMs - b.startMs || b.durationMs - a.durationMs);
  const stack: TraceSpan[] = [];
  const depthById = new Map<string, number>();

  for (const span of ordered) {
    const end = span.startMs + span.durationMs;
    while (stack.length > 0) {
      const parent = stack[stack.length - 1];
      const parentEnd = parent.startMs + parent.durationMs;
      // Small epsilon: fixture/real timings can end exactly where a
      // sibling begins, which shouldn't read as "contained".
      if (span.startMs >= parent.startMs && end <= parentEnd + 0.01) break;
      stack.pop();
    }
    depthById.set(span.id, stack.length);
    stack.push(span);
  }

  return spans.map((span) => ({ ...span, depth: depthById.get(span.id) ?? 0 }));
}

/** What fraction (0-100) of the whole trace this span's duration represents. */
export function spanPercentOfTotal(span: TraceSpan, totalDurationMs: number): number {
  if (totalDurationMs <= 0) return 0;
  return (span.durationMs / totalDurationMs) * 100;
}

/** A non-root span at or above this share of the total trace duration is
 *  flagged as the dominant time sink even when it isn't failing. */
export const DOMINANT_SPAN_THRESHOLD_PCT = 40;

export type SpanHighlight = "problem" | "dominant" | null;

/**
 * Classifies a span for the waterfall's "highlight slow or failing spans"
 * requirement.
 *
 * - "problem": the span itself is warning/critical — always called out,
 *   regardless of size.
 * - "dominant": the span is healthy but eats a large share of the trace
 *   (and isn't the root span, which always spans ~100% of the trace by
 *   definition and so would otherwise always qualify). Not a failure, but
 *   genuinely where the time went — the other half of "where is time spent".
 */
export function getSpanHighlight(span: TraceSpan, depth: number, totalDurationMs: number): SpanHighlight {
  if (span.status === "critical" || span.status === "warning") return "problem";
  if (depth > 0 && spanPercentOfTotal(span, totalDurationMs) >= DOMINANT_SPAN_THRESHOLD_PCT) {
    return "dominant";
  }
  return null;
}
