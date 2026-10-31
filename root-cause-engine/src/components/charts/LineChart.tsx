import { useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { EASE_OUT } from "../../lib/motion";
import type { MetricPoint } from "../../types/metrics";

export interface LineChartSeries {
  points: MetricPoint[];
  color: string;
  /** Formats a raw value for the hover tooltip; defaults to one decimal place. */
  formatValue?: (value: number) => string;
}

interface LineChartProps {
  series: LineChartSeries[];
  max: number;
  height?: number;
  /** Optional label for the oldest/newest x-axis ticks, e.g. "30m ago" / "now". */
  xAxisLabels?: [string, string];
  /**
   * Index into the first series' points where a sustained, dramatic
   * deviation from baseline begins (see `detectAnomalyStart`). When set,
   * the chart shades the departed region and gives the transition + the
   * current-value marker a stronger presence, so a real spike reads as a
   * flagged event rather than just a line ending higher.
   */
  anomalyStartIndex?: number | null;
  /**
   * Fired with the hovered point's `minutesAgo` (or `null` on leave) so a
   * parent page can sync a crosshair across correlated charts.
   */
  onHoverPoint?: (minutesAgo: number | null) => void;
  /**
   * A `minutesAgo` value driven by hovering a *different*, correlated
   * chart — rendered here as a lighter synced marker so the same instant
   * in time is visible across every metric at once.
   */
  linkedMinutesAgo?: number | null;
}

const WIDTH = 400;
const PAD_TOP = 6;
const PAD_BOTTOM = 16;

function xAt(index: number, count: number): number {
  return count <= 1 ? 0 : (index / (count - 1)) * WIDTH;
}

function yAt(value: number, max: number, plotHeight: number): number {
  return PAD_TOP + plotHeight - (Math.min(value, max) / Math.max(max, 1e-6)) * plotHeight;
}

/**
 * Finds where a series departs from its own recent baseline and stays
 * departed through to "now" — a real, sustained spike/drop rather than
 * noise. Returns the departure index, or `null` when the series is flat.
 * Drives the chart's own anomaly highlight, and (called directly from
 * MetricsPage) the cross-metric correlation callout — both off real point
 * data, never an invented "is this anomalous" flag.
 */
// oxlint-disable-next-line react/only-export-components -- shared with MetricCard/ServiceMetricsPanel/MetricCorrelationInsight so anomaly detection has one implementation.
export function detectAnomalyStart(points: MetricPoint[]): number | null {
  if (points.length < 4) return null;

  const baselineWindow = points.slice(0, Math.max(1, Math.floor(points.length * 0.3)));
  const baseline = baselineWindow.reduce((sum, p) => sum + p.value, 0) / baselineWindow.length;
  const last = points[points.length - 1].value;
  const delta = last - baseline;
  const threshold = Math.max(baseline * 0.2, 3);
  if (Math.abs(delta) < threshold) return null;

  const rising = delta > 0;
  const margin = threshold * 0.5;
  for (let i = 1; i < points.length; i++) {
    const staysDeparted = points
      .slice(i)
      .every((p) => (rising ? p.value >= baseline + margin : p.value <= baseline - margin));
    if (staysDeparted) return i;
  }
  return null;
}

/**
 * Minimal multi-series SVG line chart — no library, matching the plain
 * functional style established by the Overview page's health trend chart.
 * Generalized so the Metrics page can plot any MetricSeries (system
 * resources, per-service latency/error/throughput) without duplicating
 * this path-building logic per chart.
 *
 * Each series draws itself in once on mount (`pathLength="1"` + the
 * `.draw-in` CSS animation) under a soft area fill. A detected anomaly
 * (see `detectAnomalyStart`) shades the departed region, marks the
 * transition, and gives the current-value marker a stronger pulsing glow
 * — the chart visibly flags a dramatic change instead of just drawing a
 * line that happens to end higher. Hovering (or dragging across) the plot
 * shows a crosshair and the exact value read straight off the nearest
 * real sample — never interpolated — and reports it via `onHoverPoint` so
 * a parent page can drive `linkedMinutesAgo` on *other* charts, syncing a
 * marker at the same instant so a cross-metric correlation (e.g. a CPU
 * spike lining up with a latency/error-rate increase) is visibly the same
 * moment. All motion is skipped under prefers-reduced-motion.
 */
export function LineChart({
  series,
  max,
  height = 90,
  xAxisLabels,
  anomalyStartIndex,
  onHoverPoint,
  linkedMinutesAgo,
}: LineChartProps) {
  const prefersReducedMotion = useReducedMotion();
  const svgRef = useRef<SVGSVGElement>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const plotHeight = height - PAD_TOP - PAD_BOTTOM;
  const pointCount = series[0]?.points.length ?? 0;
  const primaryColor = series[0]?.color ?? "var(--color-text-muted)";
  const gradientId = `linechart-area-${primaryColor.replace(/[^a-z0-9]/gi, "")}-${height}`;

  function buildPath(points: MetricPoint[]): string {
    return points
      .map((point, i) => {
        const x = xAt(i, points.length);
        const y = yAt(point.value, max, plotHeight);
        return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  }

  function buildAreaPath(points: MetricPoint[]): string {
    const baseY = PAD_TOP + plotHeight;
    const lastX = xAt(points.length - 1, points.length);
    return `${buildPath(points)} L${lastX.toFixed(1)},${baseY.toFixed(1)} L0,${baseY.toFixed(1)} Z`;
  }

  function endpoint(points: MetricPoint[]): { x: number; y: number } {
    const last = points[points.length - 1];
    return { x: WIDTH, y: yAt(last.value, max, plotHeight) };
  }

  function handlePointerMove(e: ReactPointerEvent<SVGRectElement>) {
    if (pointCount < 2) return;
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0) return;
    const fraction = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const index = Math.round(fraction * (pointCount - 1));
    setHoverIndex(index);
    onHoverPoint?.(series[0]?.points[index]?.minutesAgo ?? null);
  }

  function handlePointerLeave() {
    setHoverIndex(null);
    onHoverPoint?.(null);
  }

  const linkedIndex =
    linkedMinutesAgo == null || hoverIndex != null
      ? null
      : (series[0]?.points.findIndex((p) => p.minutesAgo === linkedMinutesAgo) ?? -1);
  const activePoint = hoverIndex != null ? series[0]?.points[hoverIndex] : null;

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${WIDTH} ${height}`}
      className="w-full overflow-visible"
      role="img"
      aria-hidden={!xAxisLabels}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={primaryColor} stopOpacity="0.22" />
          <stop offset="100%" stopColor={primaryColor} stopOpacity="0" />
        </linearGradient>
      </defs>

      {[0.25, 0.5, 0.75].map((f) => (
        <line
          key={f}
          x1={0}
          x2={WIDTH}
          y1={PAD_TOP + plotHeight * f}
          y2={PAD_TOP + plotHeight * f}
          stroke="var(--color-border)"
          strokeWidth={1}
        />
      ))}

      {/* Anomaly departure band: shades the region from the detected spike
          start through to "now" so a dramatic change reads as a marked
          event, not just a line that happens to end higher. */}
      {anomalyStartIndex != null && anomalyStartIndex > 0 && anomalyStartIndex < pointCount && (
        <>
          <rect
            x={xAt(anomalyStartIndex, pointCount)}
            y={PAD_TOP}
            width={WIDTH - xAt(anomalyStartIndex, pointCount)}
            height={plotHeight}
            fill={primaryColor}
            opacity={0.07}
          />
          <line
            x1={xAt(anomalyStartIndex, pointCount)}
            x2={xAt(anomalyStartIndex, pointCount)}
            y1={PAD_TOP}
            y2={PAD_TOP + plotHeight}
            stroke={primaryColor}
            strokeWidth={1}
            strokeDasharray="2 3"
            opacity={0.55}
          />
        </>
      )}

      {series.map((s, i) => {
        const end = endpoint(s.points);
        const isAnomalous = i === 0 && anomalyStartIndex != null;
        return (
          <g key={i}>
            {i === 0 && (
              <motion.path
                d={buildAreaPath(s.points)}
                fill={`url(#${gradientId})`}
                initial={prefersReducedMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.6, ease: EASE_OUT }}
              />
            )}
            <path
              d={buildPath(s.points)}
              fill="none"
              stroke={s.color}
              strokeWidth={1.5}
              pathLength={1}
              className="draw-in"
              style={{ animationDelay: `${i * 0.08}s` }}
            />
            <circle cx={end.x} cy={end.y} r={isAnomalous ? 3 : 2.5} fill={s.color} />
            <motion.circle
              cx={end.x}
              cy={end.y}
              r={isAnomalous ? 3 : 2.5}
              fill={s.color}
              initial={false}
              animate={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { r: [isAnomalous ? 3 : 2.5, isAnomalous ? 10 : 6], opacity: [0.65, 0] }
              }
              transition={{ duration: isAnomalous ? 1.1 : 1.6, repeat: Infinity, ease: "easeOut" }}
              style={{ transformOrigin: `${end.x}px ${end.y}px` }}
            />
          </g>
        );
      })}

      {/* Linked marker: a different, correlated chart is being hovered —
          show the value at that same instant here too, so the
          relationship between metrics is visible without requiring the
          user to hover every chart individually. */}
      {linkedIndex != null && linkedIndex >= 0 && series[0] && (
        <circle
          cx={xAt(linkedIndex, pointCount)}
          cy={yAt(series[0].points[linkedIndex].value, max, plotHeight)}
          r={4.5}
          fill="none"
          stroke="var(--color-text-primary)"
          strokeWidth={1.25}
          strokeDasharray="2 2"
          opacity={0.75}
        />
      )}

      {/* Hover crosshair + exact-value readout, sourced from the real point
          at the nearest sample — never an interpolated estimate. */}
      {hoverIndex != null && activePoint && (
        <g>
          <line
            x1={xAt(hoverIndex, pointCount)}
            x2={xAt(hoverIndex, pointCount)}
            y1={PAD_TOP}
            y2={PAD_TOP + plotHeight}
            stroke="var(--color-text-muted)"
            strokeWidth={1}
            strokeDasharray="2 2"
          />
          {series.map((s, i) => (
            <circle
              key={i}
              cx={xAt(hoverIndex, pointCount)}
              cy={yAt(s.points[hoverIndex]?.value ?? 0, max, plotHeight)}
              r={3}
              fill={s.color}
              stroke="var(--color-bg-surface)"
              strokeWidth={1}
            />
          ))}
          <ChartTooltip
            x={xAt(hoverIndex, pointCount)}
            width={WIDTH}
            timeLabel={activePoint.minutesAgo === 0 ? "now" : `${activePoint.minutesAgo}m ago`}
            entries={series.map((s) => ({
              color: s.color,
              value: (s.formatValue ?? ((v: number) => v.toFixed(1)))(s.points[hoverIndex]?.value ?? 0),
            }))}
          />
        </g>
      )}

      {/* Transparent capture surface on top so hover/drag works across the
          whole plot; pointerEvents="none" on the tooltip keeps it from
          fighting this for the pointer. */}
      <rect
        x={0}
        y={0}
        width={WIDTH}
        height={height}
        fill="transparent"
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={{ cursor: pointCount > 1 ? "crosshair" : undefined }}
      />

      {xAxisLabels && (
        <>
          <text x={0} y={height - 3} fill="var(--color-text-muted)" fontFamily="var(--font-mono)" fontSize="9.5">
            {xAxisLabels[0]}
          </text>
          <text
            x={WIDTH}
            y={height - 3}
            textAnchor="end"
            fill="var(--color-text-muted)"
            fontFamily="var(--font-mono)"
            fontSize="9.5"
          >
            {xAxisLabels[1]}
          </text>
        </>
      )}
    </svg>
  );
}

function ChartTooltip({
  x,
  width,
  timeLabel,
  entries,
}: {
  x: number;
  width: number;
  timeLabel: string;
  entries: { color: string; value: string }[];
}) {
  const boxWidth = 78;
  const boxHeight = 14 + entries.length * 12;
  const flip = x + 8 + boxWidth > width;
  const boxX = flip ? x - 8 - boxWidth : x + 8;

  return (
    <g pointerEvents="none">
      <rect
        x={boxX}
        y={2}
        width={boxWidth}
        height={boxHeight}
        rx={2}
        fill="var(--color-bg-overlay)"
        stroke="var(--color-border-strong)"
        strokeWidth={1}
      />
      <text x={boxX + 6} y={12} fill="var(--color-text-muted)" fontFamily="var(--font-mono)" fontSize="8.5">
        {timeLabel}
      </text>
      {entries.map((entry, i) => (
        <text
          key={i}
          x={boxX + 6}
          y={24 + i * 12}
          fill={entry.color}
          fontFamily="var(--font-mono)"
          fontSize="9.5"
          fontWeight={600}
        >
          {entry.value}
        </text>
      ))}
    </g>
  );
}
