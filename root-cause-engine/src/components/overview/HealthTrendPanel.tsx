import { Panel, PanelHeader, PanelBody } from "../ui/Panel";
import type { TrendPoint } from "../../types/overview";

interface HealthTrendPanelProps {
  points: TrendPoint[];
}

const WIDTH = 600;
const HEIGHT = 150;
const PAD_TOP = 10;
const PAD_BOTTOM = 22;
const PLOT_HEIGHT = HEIGHT - PAD_TOP - PAD_BOTTOM;

const MAX_ERROR_PCT = 10;
const MAX_LATENCY_MS = 900;

function buildPath(points: TrendPoint[], accessor: (p: TrendPoint) => number, max: number): string {
  return points
    .map((point, i) => {
      const x = (i / (points.length - 1)) * WIDTH;
      const y = PAD_TOP + PLOT_HEIGHT - (accessor(point) / max) * PLOT_HEIGHT;
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

/**
 * System Activity: a plain, functional line chart — not decorative.
 * Two series (error rate, latency) share one time axis so the anomaly
 * that drives the active incidents is visible as a single obvious step
 * rather than something you have to infer from a table.
 */
export function HealthTrendPanel({ points }: HealthTrendPanelProps) {
  const errorPath = buildPath(points, (p) => p.errorRatePct, MAX_ERROR_PCT);
  const latencyPath = buildPath(points, (p) => p.latencyMs, MAX_LATENCY_MS);

  // Mark where the trend clearly breaks from baseline — lines up with the
  // "Checkout API error rate spike" incident above.
  const anomalyIndex = points.findIndex((p) => p.minutesAgo === 10);
  const anomalyX = (anomalyIndex / (points.length - 1)) * WIDTH;

  const latest = points[points.length - 1];

  return (
    <Panel className="flex h-full flex-col">
      <PanelHeader>
        <h2 className="text-[19.5px] font-medium text-[var(--color-text-primary)]">
          System Activity
        </h2>
        <span className="font-mono text-[16.5px] text-[var(--color-text-muted)]">Last 30m</span>
      </PanelHeader>
      <PanelBody>
        <div className="mb-3 flex flex-wrap items-center gap-4 font-mono text-[16.5px]">
          <span className="flex items-center gap-1.5 text-[var(--color-text-secondary)]">
            <span className="inline-block h-0.5 w-3 bg-[var(--color-critical)]" />
            Error rate
            <span className="text-[var(--color-critical-strong)]">
              {latest.errorRatePct.toFixed(1)}%
            </span>
          </span>
          <span className="flex items-center gap-1.5 text-[var(--color-text-secondary)]">
            <span className="inline-block h-0.5 w-3 bg-[var(--color-info)]" />
            Latency
            <span className="text-[var(--color-info-strong)]">{latest.latencyMs} ms</span>
          </span>
        </div>

        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="w-full"
          role="img"
          aria-label="Error rate and latency over the last 30 minutes, showing a sharp increase starting around 10 minutes ago"
        >
          {/* baseline gridlines */}
          {[0.25, 0.5, 0.75].map((f) => (
            <line
              key={f}
              x1={0}
              x2={WIDTH}
              y1={PAD_TOP + PLOT_HEIGHT * f}
              y2={PAD_TOP + PLOT_HEIGHT * f}
              stroke="var(--color-border)"
              strokeWidth={1}
            />
          ))}

          {/* anomaly marker */}
          {anomalyIndex >= 0 && (
            <>
              <line
                x1={anomalyX}
                x2={anomalyX}
                y1={PAD_TOP}
                y2={PAD_TOP + PLOT_HEIGHT}
                stroke="var(--color-critical)"
                strokeWidth={1}
                strokeDasharray="3 3"
                opacity={0.6}
              />
              <text
                x={anomalyX + 5}
                y={PAD_TOP + 10}
                fill="var(--color-critical-strong)"
                fontFamily="var(--font-mono)"
                fontSize="9.5"
              >
                anomaly · 14:32
              </text>
            </>
          )}

          <path
            d={latencyPath}
            fill="none"
            stroke="var(--color-info)"
            strokeWidth={1.5}
            pathLength={1}
            className="draw-in"
          />
          <path
            d={errorPath}
            fill="none"
            stroke="var(--color-critical)"
            strokeWidth={1.5}
            pathLength={1}
            className="draw-in"
            style={{ animationDelay: "0.08s" }}
          />

          {/* x-axis labels */}
          <text
            x={0}
            y={HEIGHT - 4}
            fill="var(--color-text-muted)"
            fontFamily="var(--font-mono)"
            fontSize="10"
          >
            30m ago
          </text>
          <text
            x={WIDTH}
            y={HEIGHT - 4}
            textAnchor="end"
            fill="var(--color-text-muted)"
            fontFamily="var(--font-mono)"
            fontSize="10"
          >
            now
          </text>
        </svg>
      </PanelBody>
    </Panel>
  );
}
