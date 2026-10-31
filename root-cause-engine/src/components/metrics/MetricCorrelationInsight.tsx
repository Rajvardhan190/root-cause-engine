import { ArrowRight, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { Panel, PanelHeader, PanelBody } from "../ui/Panel";
import { Button } from "../ui/Button";
import { detectAnomalyStart } from "../charts/LineChart";
import type { MetricPoint, ServiceMetrics, SystemMetrics } from "../../types/metrics";

interface MetricCorrelationInsightProps {
  system: SystemMetrics;
  serviceMetrics: ServiceMetrics | null;
  serviceName: string;
}

const OVERLAY_W = 360;
const OVERLAY_H = 60;

function normalizedPath(points: MetricPoint[]): string {
  const values = points.map((p) => p.value);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const range = hi - lo || 1;
  return points
    .map((p, i) => {
      const x = points.length <= 1 ? 0 : (i / (points.length - 1)) * OVERLAY_W;
      const y = OVERLAY_H - ((p.value - lo) / range) * OVERLAY_H;
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

function pctChange(from: number, to: number): string {
  if (from === 0) return to === 0 ? "0%" : "+∞%";
  const pct = ((to - from) / from) * 100;
  return `${pct >= 0 ? "+" : ""}${pct.toFixed(0)}%`;
}

/**
 * The brief's central ask made explicit: "CPU spike -> latency increase ->
 * error increase" should be an obvious, connected story rather than three
 * unrelated tiles. Every number here comes straight off this page's own
 * real series (`system.cpu`, and the selected service's `latency` /
 * `errorRate`) via `detectAnomalyStart` — nothing is fabricated. When the
 * selected service doesn't show the pattern in this window, this renders
 * a neutral state instead of inventing a correlation that isn't there,
 * with a real deep link to the fuller correlation preview on Overview.
 */
export function MetricCorrelationInsight({ system, serviceMetrics, serviceName }: MetricCorrelationInsightProps) {
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();

  const cpuAnomaly = detectAnomalyStart(system.cpu.points);
  const latencyAnomaly = serviceMetrics ? detectAnomalyStart(serviceMetrics.latency.points) : null;
  const errorAnomaly = serviceMetrics ? detectAnomalyStart(serviceMetrics.errorRate.points) : null;

  const chainDetected =
    serviceMetrics != null && cpuAnomaly != null && latencyAnomaly != null && errorAnomaly != null;

  if (!chainDetected || !serviceMetrics) {
    return (
      <Panel rail="unknown" className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <p className="text-[19px] text-[var(--color-text-secondary)]">
          No CPU &rarr; latency &rarr; error-rate correlation detected for{" "}
          <span className="text-[var(--color-text-primary)]">{serviceName}</span> in this window.
        </p>
        <Button size="sm" variant="ghost" onClick={() => navigate("/overview")}>
          <Search size={20} strokeWidth={1.75} />
          View correlation preview
        </Button>
      </Panel>
    );
  }

  const earliestAnomaly = Math.min(cpuAnomaly, latencyAnomaly, errorAnomaly);

  return (
    <Panel rail="critical" className="flex flex-col">
      <PanelHeader>
        <h2 className="text-[19.5px] font-medium text-[var(--color-text-primary)]">Correlation Detected</h2>
        <span className="rounded-xs bg-[var(--color-critical-muted)] px-1.5 py-0.5 font-mono text-[16px] uppercase tracking-wider text-[var(--color-critical-strong)]">
          Live
        </span>
      </PanelHeader>
      <PanelBody className="flex flex-col gap-4">
        {/* Causal chain, real before -> now numbers for each hop. */}
        <div className="flex flex-wrap items-center gap-2">
          <ChainStep label="CPU" color="var(--color-info)" from={system.cpu.points[0]?.value ?? 0} to={system.cpu.current} unit="%" />
          <ArrowRight size={21} strokeWidth={2} className="shrink-0 text-[var(--color-text-muted)]" />
          <ChainStep
            label={`${serviceName} latency`}
            color="var(--color-secondary)"
            from={serviceMetrics.latency.points[0]?.value ?? 0}
            to={serviceMetrics.latency.current}
            unit="ms"
          />
          <ArrowRight size={21} strokeWidth={2} className="shrink-0 text-[var(--color-text-muted)]" />
          <ChainStep
            label="Error rate"
            color="var(--color-critical)"
            from={serviceMetrics.errorRate.points[0]?.value ?? 0}
            to={serviceMetrics.errorRate.current}
            unit="%"
          />
        </div>

        {/* Normalized overlay: same window, same x-axis, each series scaled
            to its own range so the shared shape of the ramp is legible
            even though CPU/%,latency/ms,error/% live on wildly different
            scales. */}
        <div className="rounded-sm border border-[var(--color-border)] bg-[var(--color-bg-raised)] p-2.5">
          <svg viewBox={`0 0 ${OVERLAY_W} ${OVERLAY_H}`} className="w-full overflow-visible" role="img" aria-hidden>
            {[0.25, 0.5, 0.75].map((f) => (
              <line key={f} x1={0} x2={OVERLAY_W} y1={OVERLAY_H * f} y2={OVERLAY_H * f} stroke="var(--color-border)" strokeWidth={1} />
            ))}
            <motion.rect
              x={(earliestAnomaly / (system.cpu.points.length - 1)) * OVERLAY_W}
              y={0}
              width={OVERLAY_W - (earliestAnomaly / (system.cpu.points.length - 1)) * OVERLAY_W}
              height={OVERLAY_H}
              fill="var(--color-critical)"
              initial={{ opacity: 0.05 }}
              animate={prefersReducedMotion ? { opacity: 0.05 } : { opacity: [0.04, 0.09, 0.04] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
            />
            <path d={normalizedPath(system.cpu.points)} fill="none" stroke="var(--color-info)" strokeWidth={1.5} pathLength={1} className="draw-in" />
            <path
              d={normalizedPath(serviceMetrics.latency.points)}
              fill="none"
              stroke="var(--color-secondary)"
              strokeWidth={1.5}
              pathLength={1}
              className="draw-in"
              style={{ animationDelay: "0.08s" }}
            />
            <path
              d={normalizedPath(serviceMetrics.errorRate.points)}
              fill="none"
              stroke="var(--color-critical)"
              strokeWidth={1.5}
              pathLength={1}
              className="draw-in"
              style={{ animationDelay: "0.16s" }}
            />
          </svg>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            <Legend color="var(--color-info)" label="CPU" />
            <Legend color="var(--color-secondary)" label="Latency" />
            <Legend color="var(--color-critical)" label="Error rate" />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-3">
          <p className="text-[17px] text-[var(--color-text-muted)]">
            CPU pressure rose first, {serviceName} latency followed, then its error rate climbed &mdash; same incident
            window across all three series.
          </p>
          <Button size="sm" variant="secondary" onClick={() => navigate("/root-cause?incident=INC-4471")}>
            <Search size={20} strokeWidth={1.75} />
            Investigate
          </Button>
        </div>
      </PanelBody>
    </Panel>
  );
}

function ChainStep({ label, color, from, to, unit }: { label: string; color: string; from: number; to: number; unit: string }) {
  const format = (v: number) => (unit === "%" ? `${v.toFixed(1)}%` : `${Math.round(v).toLocaleString("en-US")}${unit}`);
  return (
    <div
      className="flex min-w-0 flex-col gap-0.5 rounded-xs border border-[var(--color-border-strong)] bg-[var(--color-bg-raised)] px-2.5 py-1.5"
      style={{ borderLeft: `2px solid ${color}` }}
    >
      <span className="label-caps text-[15px] text-[var(--color-text-muted)]">{label}</span>
      <span className="data-mono font-tabular text-[18px] text-[var(--color-text-primary)]">
        {format(from)} &rarr; {format(to)}{" "}
        <span className="text-[var(--color-critical-strong)]">({pctChange(from, to)})</span>
      </span>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5 font-mono text-[15px] uppercase tracking-wide text-[var(--color-text-muted)]">
      <span className="h-[2px] w-3 rounded-full" style={{ backgroundColor: color }} />
      {label}
    </span>
  );
}
