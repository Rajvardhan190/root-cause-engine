import { ArrowDown, ArrowUp } from "lucide-react";
import { Panel } from "../ui/Panel";
import { StatusBadge } from "../ui/StatusBadge";
import { AnimatedNumber } from "../ui/AnimatedNumber";
import { LineChart, detectAnomalyStart } from "../charts/LineChart";
import type { MetricSeries } from "../../types/metrics";

interface MetricCardProps {
  metric: MetricSeries;
  color: string;
  /** Chart y-axis ceiling; defaults to a headroom multiple of current. */
  max?: number;
  /** A `minutesAgo` hovered on a different, correlated chart — synced here so the same instant reads across every resource at once. */
  linkedMinutesAgo?: number | null;
  /** Reports the hovered point's `minutesAgo` so a parent page can sync this instant across other charts. */
  onHoverPoint?: (minutesAgo: number | null) => void;
}

function formatValue(value: number, unit: string): string {
  if (unit === "%") return `${value.toFixed(1)}%`;
  if (unit === "ms") return `${Math.round(value).toLocaleString("en-US")} ms`;
  return `${value.toLocaleString("en-US", { maximumFractionDigits: 1 })} ${unit}`;
}

function decimalsFor(unit: string): number {
  if (unit === "%") return 1;
  if (unit === "ms") return 0;
  return 1;
}

/** One resource tile: current value, status, delta-vs-30m-ago, and an animated 30-minute trend line that flags a real spike when one is detected. */
export function MetricCard({ metric, color, max, linkedMinutesAgo, onHoverPoint }: MetricCardProps) {
  const ceiling = max ?? (metric.unit === "%" ? 100 : Math.max(...metric.points.map((p) => p.value)) * 1.15);
  const anomalyStartIndex = detectAnomalyStart(metric.points);
  const baseline = metric.points[0]?.value ?? metric.current;
  const deltaPct = baseline !== 0 ? ((metric.current - baseline) / baseline) * 100 : 0;
  const isDramatic = anomalyStartIndex != null;

  return (
    <Panel rail={metric.status} className="flex flex-col">
      <div className="flex items-center justify-between px-4 py-2.5">
        <span className="label-caps text-[var(--color-text-muted)]">{metric.label}</span>
        <StatusBadge status={metric.status} pulse={isDramatic} />
      </div>
      <div className="flex items-baseline gap-2 px-4">
        <span className="data-mono font-tabular text-[28px] font-semibold leading-none text-[var(--color-text-primary)]">
          <AnimatedNumber value={metric.current} decimals={decimalsFor(metric.unit)} suffix={metric.unit === "%" ? "%" : ""} />
          {metric.unit !== "%" && (
            <span className="ml-1 text-[15.5px] font-normal text-[var(--color-text-muted)]">{metric.unit}</span>
          )}
        </span>
        {Math.abs(deltaPct) >= 1 && (
          <span
            className={`data-mono font-tabular flex items-center gap-0.5 text-[14.5px] font-medium ${
              isDramatic ? "text-[var(--color-critical)]" : "text-[var(--color-text-muted)]"
            }`}
            title="Change over the last 30 minutes"
          >
            {deltaPct > 0 ? <ArrowUp size={16} strokeWidth={2.25} /> : <ArrowDown size={16} strokeWidth={2.25} />}
            {Math.abs(deltaPct).toFixed(0)}%
          </span>
        )}
      </div>
      <div className="px-3 pb-3 pt-2">
        <LineChart
          series={[{ points: metric.points, color, formatValue: (v) => formatValue(v, metric.unit) }]}
          max={ceiling}
          height={96}
          anomalyStartIndex={anomalyStartIndex}
          linkedMinutesAgo={linkedMinutesAgo}
          onHoverPoint={onHoverPoint}
        />
      </div>
    </Panel>
  );
}
