import { ArrowDown, ArrowUp } from "lucide-react";
import { Panel, PanelBody, PanelHeader, PanelTitle } from "../ui/Panel";
import { AnimatedNumber } from "../ui/AnimatedNumber";
import { LineChart, detectAnomalyStart } from "../charts/LineChart";
import type { ServiceMetrics } from "../../types/metrics";

interface ServiceMetricsPanelProps {
  metrics: ServiceMetrics;
  serviceName: string;
  /** A `minutesAgo` hovered on a different, correlated chart (e.g. a system resource tile above) — synced here so the same instant reads across latency/error/throughput too. */
  linkedMinutesAgo?: number | null;
  /** Reports the hovered point's `minutesAgo` so a parent page can sync this instant across other charts. */
  onHoverPoint?: (minutesAgo: number | null) => void;
}

function formatValue(value: number, unit: string): string {
  if (unit === "%") return `${value.toFixed(2)}%`;
  if (unit === "ms") return `${Math.round(value).toLocaleString("en-US")} ms`;
  return `${value.toLocaleString("en-US", { maximumFractionDigits: 1 })} ${unit}`;
}

function decimalsFor(unit: string): number {
  if (unit === "%") return 2;
  if (unit === "ms") return 0;
  return 1;
}

function Series({
  label,
  color,
  series,
  max,
  linkedMinutesAgo,
  onHoverPoint,
}: {
  label: string;
  color: string;
  series: ServiceMetrics["latency"];
  max: number;
  linkedMinutesAgo?: number | null;
  onHoverPoint?: (minutesAgo: number | null) => void;
}) {
  const anomalyStartIndex = detectAnomalyStart(series.points);
  const baseline = series.points[0]?.value ?? series.current;
  const deltaPct = baseline !== 0 ? ((series.current - baseline) / baseline) * 100 : 0;
  const isDramatic = anomalyStartIndex != null;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <span className="label-caps text-[var(--color-text-muted)]">{label}</span>
        <div className="flex items-baseline gap-1.5">
          <span className="data-mono font-tabular text-[19.5px] font-medium text-[var(--color-text-primary)]">
            <AnimatedNumber value={series.current} decimals={decimalsFor(series.unit)} />
            <span className="ml-0.5 text-[16.5px] font-normal text-[var(--color-text-muted)]">{series.unit}</span>
          </span>
          {Math.abs(deltaPct) >= 1 && (
            <span
              className={`data-mono font-tabular flex items-center gap-0.5 text-[16px] font-medium ${
                isDramatic ? "text-[var(--color-critical)]" : "text-[var(--color-text-muted)]"
              }`}
              title="Change over the last 30 minutes"
            >
              {deltaPct > 0 ? <ArrowUp size={15} strokeWidth={2.25} /> : <ArrowDown size={15} strokeWidth={2.25} />}
              {Math.abs(deltaPct).toFixed(0)}%
            </span>
          )}
        </div>
      </div>
      <LineChart
        series={[{ points: series.points, color, formatValue: (v) => formatValue(v, series.unit) }]}
        max={max}
        height={105}
        anomalyStartIndex={anomalyStartIndex}
        linkedMinutesAgo={linkedMinutesAgo}
        onHoverPoint={onHoverPoint}
      />
    </div>
  );
}

/** Latency / error rate / throughput trend for one selected service. */
export function ServiceMetricsPanel({ metrics, serviceName, linkedMinutesAgo, onHoverPoint }: ServiceMetricsPanelProps) {
  const latencyMax = Math.max(...metrics.latency.points.map((p) => p.value)) * 1.2;
  const errorMax = Math.max(10, Math.max(...metrics.errorRate.points.map((p) => p.value)) * 1.3);
  const throughputMax = metrics.throughput ? Math.max(...metrics.throughput.points.map((p) => p.value)) * 1.2 : 0;

  return (
    <Panel className="flex flex-col">
      <PanelHeader>
        <PanelTitle>{serviceName}</PanelTitle>
        <span className="data-mono text-[16.5px] text-[var(--color-text-muted)]">Last 30m &middot; hover to inspect</span>
      </PanelHeader>
      <PanelBody className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Series
          label="Latency"
          color="var(--color-info)"
          series={metrics.latency}
          max={latencyMax}
          linkedMinutesAgo={linkedMinutesAgo}
          onHoverPoint={onHoverPoint}
        />
        <Series
          label="Error rate"
          color="var(--color-critical)"
          series={metrics.errorRate}
          max={errorMax}
          linkedMinutesAgo={linkedMinutesAgo}
          onHoverPoint={onHoverPoint}
        />
        {metrics.throughput && (
          <Series
            label="Throughput"
            color="var(--color-healthy)"
            series={metrics.throughput}
            max={throughputMax}
            linkedMinutesAgo={linkedMinutesAgo}
            onHoverPoint={onHoverPoint}
          />
        )}
      </PanelBody>
    </Panel>
  );
}
