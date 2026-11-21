import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { X } from "lucide-react";
import type { LogEntry, LogLevel } from "../../types/log";

export interface LogTimeRange {
  start: string;
  end: string;
}

interface LogHistogramProps {
  logs: LogEntry[];
  buckets?: number;
  /** Currently selected time-range filter (timestamps), or null when unset. */
  selectedRange: LogTimeRange | null;
  /** Fired when the user clicks or drags across buckets, or clears the selection (null). */
  onSelectRange: (range: LogTimeRange | null) => void;
}

// Stacking order (bottom -> top): quietest signal at the base, loudest on
// top, so a spike in severity visibly "pokes through" the bar rather than
// just tinting the whole thing one color.
const LEVEL_ORDER: LogLevel[] = ["debug", "info", "warn", "error", "critical"];

const LEVEL_COLOR: Record<LogLevel, string> = {
  debug: "var(--color-unknown)",
  info: "var(--color-info)",
  warn: "var(--color-warning)",
  error: "var(--color-critical)",
  critical: "var(--color-critical)",
};

// error/critical share the same status color; opacity keeps the two
// distinguishable in the stack instead of visually merging into one block.
const LEVEL_OPACITY: Record<LogLevel, number> = {
  debug: 0.45,
  info: 0.65,
  warn: 0.85,
  error: 0.68,
  critical: 1,
};

interface Bucket {
  logs: LogEntry[];
  /** Most recent timestamp in this bucket (logs arrive newest-first). */
  newest: string | null;
  /** Oldest timestamp in this bucket. */
  oldest: string | null;
  counts: Record<LogLevel, number>;
}

function buildBuckets(logs: LogEntry[], bucketCount: number): Bucket[] {
  const bucketed: Bucket[] = Array.from({ length: bucketCount }, () => ({
    logs: [],
    newest: null,
    oldest: null,
    counts: { debug: 0, info: 0, warn: 0, error: 0, critical: 0 },
  }));
  logs.forEach((log, i) => {
    const idx = Math.min(bucketCount - 1, Math.floor((i / logs.length) * bucketCount));
    const bucket = bucketed[idx];
    bucket.logs.push(log);
    bucket.counts[log.level] += 1;
    if (bucket.newest === null) bucket.newest = log.timestamp;
    bucket.oldest = log.timestamp;
  });
  return bucketed;
}

/** Spans the (possibly empty) buckets from `a` to `b` (inclusive, either order) into one time range. */
function rangeFromBucketSpan(bucketed: Bucket[], a: number, b: number): LogTimeRange | null {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  let newest: string | null = null;
  let oldest: string | null = null;
  for (let i = lo; i <= hi; i += 1) {
    const bucket = bucketed[i];
    if (bucket.newest && (newest === null || bucket.newest > newest)) newest = bucket.newest;
    if (bucket.oldest && (oldest === null || bucket.oldest < oldest)) oldest = bucket.oldest;
  }
  if (newest === null || oldest === null) return null;
  return { start: oldest, end: newest };
}

function bucketInRange(bucket: Bucket, range: LogTimeRange | null): boolean {
  if (!range || !bucket.newest || !bucket.oldest) return false;
  return bucket.oldest >= range.start && bucket.newest <= range.end;
}

/**
 * Density histogram above the log table: each bucket is a stacked column
 * (quietest severity at the base, loudest on top) sized by volume, so the
 * shape and color of the skyline reads as "when did things get loud, and
 * how bad" before scanning a single line. Click a bucket, or drag across
 * several, to narrow the list below to that time window — click the same
 * bucket again (or the clear chip) to release it.
 */
export function LogHistogram({ logs, buckets = 28, selectedRange, onSelectRange }: LogHistogramProps) {
  const [dragAnchor, setDragAnchor] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    if (dragAnchor === null) return;
    function finishDrag() {
      if (dragAnchor === null) return;
      const end = dragOver ?? dragAnchor;
      const span = rangeFromBucketSpan(bucketedRef.current, dragAnchor, end);
      if (dragAnchor === end && span && selectedRangeRef.current &&
        span.start === selectedRangeRef.current.start && span.end === selectedRangeRef.current.end) {
        onSelectRange(null);
      } else {
        onSelectRange(span);
      }
      draggingRef.current = false;
      setDragAnchor(null);
      setDragOver(null);
    }
    window.addEventListener("mouseup", finishDrag);
    return () => window.removeEventListener("mouseup", finishDrag);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dragAnchor, dragOver]);

  // Refs so the mouseup handler above always sees current data without
  // re-subscribing the listener on every render.
  const bucketedRef = useRef<Bucket[]>([]);
  const selectedRangeRef = useRef(selectedRange);
  selectedRangeRef.current = selectedRange;

  if (logs.length === 0) return null;

  const bucketed = buildBuckets(logs, buckets);
  bucketedRef.current = bucketed;
  const maxCount = Math.max(...bucketed.map((b) => b.logs.length), 1);
  const dragActive = dragAnchor !== null;
  const previewRange =
    dragActive ? rangeFromBucketSpan(bucketed, dragAnchor, dragOver ?? dragAnchor) : selectedRange;

  return (
    <div className="border-b border-[var(--color-border)]">
      <div className="flex items-center justify-between px-3 pt-3">
        <span className="label-caps text-[var(--color-text-muted)]">
          Volume by time &middot; severity mix
        </span>
        {selectedRange && (
          <button
            type="button"
            onClick={() => onSelectRange(null)}
            className="flex items-center gap-1 rounded-full border border-[var(--color-accent)]/40 px-2 py-0.5 label-caps text-[var(--color-accent)] transition-colors hover:bg-[var(--color-accent)]/10"
          >
            {selectedRange.start}&ndash;{selectedRange.end}
            <X size={15} strokeWidth={2} />
          </button>
        )}
      </div>

      <div
        className="flex h-16 touch-none select-none items-end gap-[3px] px-3 pb-3 pt-2 focus-within:outline focus-within:outline-1 focus-within:-outline-offset-1 focus-within:outline-[var(--color-accent)]"
        onMouseLeave={() => {
          if (!draggingRef.current) setDragOver(null);
        }}
      >
        {bucketed.map((bucket, i) => {
          const count = bucket.logs.length;
          const heightPct = count === 0 ? 0 : Math.max(14, (count / maxCount) * 100);
          const isSelected = bucketInRange(bucket, previewRange);
          const isDimmed = previewRange !== null && count > 0 && !isSelected;

          return (
            <button
              key={i}
              type="button"
              disabled={count === 0}
              aria-pressed={isSelected}
              aria-label={
                count === 0
                  ? "No log lines in this window"
                  : `${count.toLocaleString("en-US")} lines from ${bucket.oldest} to ${bucket.newest}`
              }
              className="group relative flex h-full flex-1 items-end outline-none focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--color-accent)] focus-visible:bg-[var(--color-accent-muted)] disabled:cursor-default"
              title={
                count === 0
                  ? undefined
                  : `${count.toLocaleString("en-US")} lines · ${bucket.oldest}–${bucket.newest}`
              }
              onMouseDown={(e) => {
                if (count === 0) return;
                e.preventDefault();
                draggingRef.current = true;
                setDragAnchor(i);
                setDragOver(i);
              }}
              onMouseEnter={() => {
                if (draggingRef.current) setDragOver(i);
              }}
            >
              {count === 0 ? (
                <div className="h-1 w-full rounded-t-xs bg-[var(--color-border)]" />
              ) : (
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: `${heightPct}%` }}
                  transition={{ duration: 0.35, delay: i * 0.012, ease: [0.16, 1, 0.3, 1] }}
                  className="flex w-full flex-col-reverse overflow-hidden rounded-t-xs ring-1 ring-inset ring-transparent transition-[opacity,box-shadow] duration-150 group-hover:ring-[var(--color-border-strong)]"
                  style={{
                    opacity: isDimmed ? 0.25 : 1,
                    boxShadow: isSelected ? "0 0 0 1px var(--color-accent)" : undefined,
                  }}
                >
                  {LEVEL_ORDER.filter((level) => bucket.counts[level] > 0).map((level) => (
                    <div
                      key={level}
                      style={{
                        flexGrow: bucket.counts[level],
                        backgroundColor: LEVEL_COLOR[level],
                        opacity: LEVEL_OPACITY[level],
                      }}
                    />
                  ))}
                </motion.div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
