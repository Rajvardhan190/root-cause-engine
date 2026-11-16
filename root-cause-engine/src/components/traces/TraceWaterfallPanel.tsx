import { AlertTriangle, ArrowUpRight, Flame, Search, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatedNumber } from "../ui/AnimatedNumber";
import { Panel, PanelBody, PanelHeader } from "../ui/Panel";
import { StatusBadge } from "../ui/StatusBadge";
import { StatusDot } from "../ui/StatusDot";
import { EASE_OUT } from "../../lib/motion";
import type { Trace } from "../../types/trace";
import type { Status } from "../../types/status";
import type { Service } from "../../types/service";
import { cn } from "../../utils/cn";
import {
  computeSpanDepths,
  formatDuration,
  getSpanHighlight,
  spanPercentOfTotal,
  type SpanHighlight,
  type SpanWithDepth,
} from "../../utils/traces";

interface TraceWaterfallPanelProps {
  trace: Trace | null;
  serviceById: Map<string, Service>;
}

const BAR_COLOR: Record<Status, string> = {
  healthy: "bg-[var(--color-healthy)]",
  warning: "bg-[var(--color-warning)]",
  critical: "bg-[var(--color-critical)]",
  info: "bg-[var(--color-info)]",
  unknown: "bg-[var(--color-unknown)]",
};

const TEXT_STRONG: Record<Status, string> = {
  healthy: "text-[var(--color-healthy-strong)]",
  warning: "text-[var(--color-warning-strong)]",
  critical: "text-[var(--color-critical-strong)]",
  info: "text-[var(--color-info-strong)]",
  unknown: "text-[var(--color-unknown-strong)]",
};

/** Glow color for a "problem" span's bar — matches its status hue, not just a generic highlight. */
const GLOW_COLOR: Record<Status, string> = {
  healthy: "var(--color-healthy)",
  warning: "var(--color-warning)",
  critical: "var(--color-critical)",
  info: "var(--color-info)",
  unknown: "var(--color-unknown)",
};

/** Fixed label-column width shared by the ruler and every span row so ticks and bars stay pixel-aligned. */
const ROW_GRID = "minmax(250px, 2fr) minmax(220px, 3fr)";
const TICKS = [0, 0.25, 0.5, 0.75, 1];

function StatTile({
  label,
  value,
  tone,
}: {
  label: string;
  value: number | string;
  tone?: Status;
}) {
  return (
    <div className="rounded-sm border border-[var(--color-border)] bg-[var(--color-bg-raised)] px-3 py-2">
      <p className="label-caps text-[var(--color-text-muted)]">{label}</p>
      <p
        className={cn(
          "mt-0.5 font-tabular data-mono text-[24px]",
          tone ? TEXT_STRONG[tone] : "text-[var(--color-text-primary)]",
        )}
      >
        {typeof value === "number" ? <AnimatedNumber value={value} /> : value}
      </p>
    </div>
  );
}

interface SpanRowProps {
  span: SpanWithDepth;
  totalDurationMs: number;
  serviceName: string;
  highlight: SpanHighlight;
  isSelected: boolean;
  onSelect: () => void;
  prefersReducedMotion: boolean;
}

/**
 * One span in the waterfall. The bar grows in from zero width on mount,
 * delayed by the span's own start offset — so instead of the whole chart
 * simply fading in, the reader watches the request's timeline unfold
 * left to right, exactly the shape of the thing being measured.
 */
function SpanRow({ span, totalDurationMs, serviceName, highlight, isSelected, onSelect, prefersReducedMotion }: SpanRowProps) {
  const leftPct = totalDurationMs > 0 ? (span.startMs / totalDurationMs) * 100 : 0;
  const widthPct = totalDurationMs > 0 ? Math.max((span.durationMs / totalDurationMs) * 100, 0.6) : 0.6;
  const pct = spanPercentOfTotal(span, totalDurationMs);
  const delay = prefersReducedMotion ? 0 : Math.min((span.startMs / Math.max(totalDurationMs, 1)) * 0.5, 0.5);

  const labelColor =
    highlight === "problem"
      ? TEXT_STRONG[span.status]
      : highlight === "dominant"
        ? "text-[var(--color-accent-strong)]"
        : "text-[var(--color-text-muted)]";

  return (
    <motion.button
      type="button"
      onClick={onSelect}
      aria-pressed={isSelected}
      initial={prefersReducedMotion ? false : { opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: EASE_OUT, delay }}
      className={cn(
        "grid w-full items-center gap-3 rounded-xs px-2 py-1.5 text-left transition-colors",
        isSelected ? "bg-[var(--color-bg-raised)] outline outline-1 outline-[var(--color-accent)]" : "hover:bg-[var(--color-bg-raised)]",
      )}
      style={{ gridTemplateColumns: ROW_GRID }}
    >
      <span className="flex min-w-0 flex-col gap-0.5" style={{ paddingLeft: span.depth * 14 }}>
        <span className="flex min-w-0 items-center gap-1.5">
          {span.depth > 0 && (
            <span className="shrink-0 font-mono text-[15px] text-[var(--color-text-muted)]">&#8627;</span>
          )}
          <StatusDot status={span.status} pulse={highlight === "problem"} className="shrink-0" />
          <span className="min-w-0 flex-1 truncate data-mono text-[17px] text-[var(--color-text-primary)]">{serviceName}</span>
          <span className={cn("ml-auto flex min-w-0 shrink items-center gap-1 whitespace-nowrap font-mono text-[16px]", labelColor)}>
            {highlight === "problem" && <AlertTriangle size={15} strokeWidth={2} />}
            {highlight === "dominant" && <Flame size={15} strokeWidth={2} />}
            {formatDuration(span.durationMs)}
            {highlight && ` · ${Math.round(pct)}%`}
          </span>
        </span>
        <span className="truncate font-mono text-[16px] text-[var(--color-text-muted)]">{span.operation}</span>
      </span>

      <span className="relative h-4 min-w-[220px]">
        <span className="absolute inset-0 rounded-xs bg-[var(--color-bg-raised)]" />
        {[25, 50, 75].map((t) => (
          <span key={t} className="absolute top-0 bottom-0 w-px bg-[var(--color-border)]" style={{ left: `${t}%` }} />
        ))}
        <motion.span
          className={cn("absolute top-0.5 bottom-0.5 rounded-xs", BAR_COLOR[span.status], highlight === "problem" && "glow-active")}
          style={{
            left: `${leftPct}%`,
            opacity: highlight === "dominant" ? 0.95 : 0.82,
            boxShadow: highlight === "dominant" ? "0 0 0 1.5px var(--color-accent)" : undefined,
            ["--glow-color" as string]: GLOW_COLOR[span.status],
          }}
          initial={prefersReducedMotion ? false : { width: 0 }}
          animate={{ width: `${widthPct}%` }}
          transition={{ duration: 0.55, ease: EASE_OUT, delay }}
        />
      </span>
    </motion.button>
  );
}

function SpanDetailPanel({
  span,
  depth,
  totalDurationMs,
  serviceName,
  service,
  highlight,
  onClose,
}: {
  span: SpanWithDepth;
  depth: number;
  totalDurationMs: number;
  serviceName: string;
  service: Service | undefined;
  highlight: SpanHighlight;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const pct = Math.round(spanPercentOfTotal(span, totalDurationMs));

  const noteTone =
    highlight === "problem" ? span.status : highlight === "dominant" ? "info" : "unknown";
  const noteText =
    highlight === "problem"
      ? `This span is ${span.status} and accounts for ${pct}% of the total request time — a strong candidate for where this trace went wrong.`
      : highlight === "dominant"
        ? `Dominant span — the single largest contributor to this trace's duration (${pct}% of the total).`
        : "Duration is within the expected share of this trace.";

  // Only offer a hop to another investigation view when the span's
  // service actually has a real incident or degraded status — never a
  // fabricated connection.
  const canInvestigate = service && service.status === "critical";
  const canViewService = service && !canInvestigate && (service.status === "warning" || service.lastIncidentAt !== null);

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto border-[var(--color-border)] p-4 xl:w-72 xl:shrink-0 xl:border-l">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-[21px] font-medium text-[var(--color-text-primary)]">{serviceName}</h3>
          <p className="mt-0.5 truncate font-mono text-[17px] text-[var(--color-text-secondary)]">{span.operation}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close span detail"
          className="shrink-0 rounded-xs p-1 text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-bg-raised)] hover:text-[var(--color-text-primary)]"
        >
          <X size={21} strokeWidth={1.75} />
        </button>
      </div>

      <StatusBadge status={span.status} />

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-sm border border-[var(--color-border)] bg-[var(--color-bg-raised)] px-2.5 py-2">
          <p className="label-caps text-[var(--color-text-muted)]">Duration</p>
          <p className={cn("mt-0.5 data-mono text-[21px]", highlight ? TEXT_STRONG[span.status] : "text-[var(--color-text-primary)]")}>
            {formatDuration(span.durationMs)}
          </p>
        </div>
        <div className="rounded-sm border border-[var(--color-border)] bg-[var(--color-bg-raised)] px-2.5 py-2">
          <p className="label-caps text-[var(--color-text-muted)]">% of trace</p>
          <p className="mt-0.5 data-mono text-[21px] text-[var(--color-text-primary)]">{pct}%</p>
        </div>
        <div className="rounded-sm border border-[var(--color-border)] bg-[var(--color-bg-raised)] px-2.5 py-2">
          <p className="label-caps text-[var(--color-text-muted)]">Start offset</p>
          <p className="mt-0.5 data-mono text-[21px] text-[var(--color-text-primary)]">+{formatDuration(span.startMs)}</p>
        </div>
        <div className="rounded-sm border border-[var(--color-border)] bg-[var(--color-bg-raised)] px-2.5 py-2">
          <p className="label-caps text-[var(--color-text-muted)]">Depth</p>
          <p className="mt-0.5 data-mono text-[21px] text-[var(--color-text-primary)]">{depth}</p>
        </div>
      </div>

      <div
        className={cn(
          "rounded-sm border px-3 py-2 text-[18px] leading-relaxed",
          noteTone === "critical" && "border-[var(--color-critical)]/40 bg-[var(--color-critical-muted)] text-[var(--color-critical-strong)]",
          noteTone === "warning" && "border-[var(--color-warning)]/40 bg-[var(--color-warning-muted)] text-[var(--color-warning-strong)]",
          noteTone === "info" && "border-[var(--color-accent)]/40 bg-[var(--color-accent-muted)] text-[var(--color-accent-strong)]",
          noteTone === "unknown" && "border-[var(--color-border-strong)] bg-[var(--color-bg-raised)] text-[var(--color-text-secondary)]",
        )}
      >
        {noteText}
      </div>

      {canInvestigate && service && (
        <button
          type="button"
          onClick={() => navigate(`/root-cause?service=${service.id}`)}
          className="flex items-center justify-center gap-1.5 rounded-sm border border-[var(--color-critical)]/40 bg-[var(--color-critical-muted)] px-3 py-2 text-[19px] font-medium text-[var(--color-critical-strong)] transition-colors hover:border-[var(--color-critical)]"
        >
          <Search size={20} strokeWidth={1.75} />
          Investigate in Root Cause
        </button>
      )}
      {canViewService && service && (
        <button
          type="button"
          onClick={() => navigate(`/services?service=${service.id}`)}
          className="flex items-center justify-center gap-1.5 rounded-sm border border-[var(--color-border-strong)] bg-[var(--color-bg-raised)] px-3 py-2 text-[19px] font-medium text-[var(--color-text-primary)] transition-colors hover:border-[var(--color-text-muted)]"
        >
          <ArrowUpRight size={20} strokeWidth={1.75} />
          View {service.name} in Services
        </button>
      )}
    </div>
  );
}

/**
 * Span waterfall: each span rendered as a horizontal bar positioned and
 * sized proportionally to its offset/duration within the trace, indented
 * by real parent/child nesting so the request's actual call shape (API ->
 * auth -> database, etc) is visible at a glance — exactly the "where is
 * latency introduced" question a trace view exists to answer.
 */
export function TraceWaterfallPanel({ trace, serviceById }: TraceWaterfallPanelProps) {
  const prefersReducedMotion = useReducedMotion();
  const [selectedSpanId, setSelectedSpanId] = useState<string | null>(null);
  // Reset the selected span whenever a different trace is shown. Adjusted
  // during render (React's documented pattern for "reset state when a
  // prop changes") rather than in an effect, since that would otherwise
  // fire a second, avoidable render right after the one that already
  // switched traces.
  const [selectionResetForTraceId, setSelectionResetForTraceId] = useState<string | null>(null);
  if ((trace?.id ?? null) !== selectionResetForTraceId) {
    setSelectionResetForTraceId(trace?.id ?? null);
    setSelectedSpanId(null);
  }

  const spans = useMemo<SpanWithDepth[]>(() => (trace ? computeSpanDepths(trace.spans) : []), [trace]);
  const totalDurationMs = trace?.totalDurationMs ?? 0;

  const highlightBySpanId = useMemo(() => {
    const map = new Map<string, SpanHighlight>();
    for (const span of spans) map.set(span.id, getSpanHighlight(span, span.depth, totalDurationMs));
    return map;
  }, [spans, totalDurationMs]);

  const problemCount = useMemo(
    () => spans.filter((s) => highlightBySpanId.get(s.id) === "problem").length,
    [spans, highlightBySpanId],
  );
  const dominantSpan = useMemo(
    () =>
      [...spans]
        .filter((s) => highlightBySpanId.get(s.id) === "dominant")
        .sort((a, b) => b.durationMs - a.durationMs)[0],
    [spans, highlightBySpanId],
  );
  const serviceCount = useMemo(() => new Set(spans.map((s) => s.serviceId)).size, [spans]);

  const selectedSpan = spans.find((s) => s.id === selectedSpanId) ?? null;

  if (!trace) {
    return (
      <Panel className="flex h-full min-h-[240px] items-center justify-center">
        <p className="text-[19px] text-[var(--color-text-muted)]">
          Select a trace to see its span waterfall.
        </p>
      </Panel>
    );
  }

  return (
    <Panel className="flex h-full flex-col">
      <PanelHeader className="flex-col items-start gap-2 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="text-[21px] font-medium leading-snug text-[var(--color-text-primary)]">
              {trace.operation}
            </h2>
            <span className="data-mono block text-[16.5px] leading-snug text-[var(--color-secondary)]">{trace.id}</span>
          </div>
          <p className="mt-2 data-mono text-[17px] leading-snug text-[var(--color-text-secondary)]">
            {trace.rootService} · {formatDuration(trace.totalDurationMs)} total · {trace.timestamp}
          </p>
        </div>
        <StatusBadge status={trace.status} />
      </PanelHeader>

      <div className="grid grid-cols-2 gap-2 border-b border-[var(--color-border)] p-3 sm:grid-cols-4">
        <StatTile label="Spans" value={spans.length} />
        <StatTile label="Services" value={serviceCount} />
        <StatTile label="Problem spans" value={problemCount} tone={problemCount > 0 ? "critical" : undefined} />
        <StatTile
          label="Dominant span"
          value={dominantSpan ? `${Math.round(spanPercentOfTotal(dominantSpan, totalDurationMs))}%` : "—"}
          tone={dominantSpan ? "info" : undefined}
        />
      </div>

      <PanelBody className="flex flex-1 flex-col gap-0 overflow-hidden p-0 xl:flex-row">
        <div key={trace.id} className="flex-1 overflow-auto p-4">
          <div className="min-w-[620px]">
            <div className="mb-1.5 grid items-center gap-3 px-2" style={{ gridTemplateColumns: ROW_GRID }}>
              <span className="label-caps text-[var(--color-text-muted)]">Service / operation</span>
              <div className="relative h-4">
                {TICKS.map((t) => (
                  <span
                    key={t}
                    className="absolute whitespace-nowrap font-mono text-[15px] text-[var(--color-text-muted)]"
                    style={{
                      left: `${t * 100}%`,
                      transform: t === 0 ? "none" : t === 1 ? "translateX(-100%)" : "translateX(-50%)",
                    }}
                  >
                    {t === 0 ? "0" : formatDuration(t * totalDurationMs)}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-0.5">
              {spans.map((span) => (
                <SpanRow
                  key={span.id}
                  span={span}
                  totalDurationMs={totalDurationMs}
                  serviceName={serviceById.get(span.serviceId)?.name ?? span.serviceId}
                  highlight={highlightBySpanId.get(span.id) ?? null}
                  isSelected={span.id === selectedSpanId}
                  onSelect={() => setSelectedSpanId((current) => (current === span.id ? null : span.id))}
                  prefersReducedMotion={prefersReducedMotion ?? false}
                />
              ))}
            </div>
          </div>
        </div>

        <AnimatePresence>
          {selectedSpan && (
            <motion.div
              key={selectedSpan.id}
              initial={prefersReducedMotion ? false : { opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, x: 12 }}
              transition={{ duration: 0.25, ease: EASE_OUT }}
              className="border-t border-[var(--color-border)] xl:border-t-0"
            >
              <SpanDetailPanel
                span={selectedSpan}
                depth={selectedSpan.depth}
                totalDurationMs={totalDurationMs}
                serviceName={serviceById.get(selectedSpan.serviceId)?.name ?? selectedSpan.serviceId}
                service={serviceById.get(selectedSpan.serviceId)}
                highlight={highlightBySpanId.get(selectedSpan.id) ?? null}
                onClose={() => setSelectedSpanId(null)}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </PanelBody>
    </Panel>
  );
}
