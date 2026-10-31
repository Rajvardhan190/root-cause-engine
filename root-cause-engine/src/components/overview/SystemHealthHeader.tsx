import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { Button } from "../ui/Button";
import { StatusBadge } from "../ui/StatusBadge";
import { Panel } from "../ui/Panel";
import type { SystemSummary } from "../../utils/overview";
import { OVERALL_STATUS_LABEL, formatClock } from "../../utils/overview";

interface StatCellProps {
  label: string;
  value: number;
  tone?: "healthy" | "warning" | "critical" | "neutral";
}

const TONE_TEXT: Record<NonNullable<StatCellProps["tone"]>, string> = {
  healthy: "text-[var(--color-healthy-strong)]",
  warning: "text-[var(--color-warning-strong)]",
  critical: "text-[var(--color-critical-strong)]",
  neutral: "text-[var(--color-text-primary)]",
};

function StatCell({ label, value, tone = "neutral" }: StatCellProps) {
  return (
    <div className="flex flex-1 flex-col gap-0.5 px-4 py-3">
      <span className="font-mono text-[16px] uppercase tracking-wider text-[var(--color-text-muted)]">
        {label}
      </span>
      <span className={`font-mono text-[30px] font-semibold leading-none ${TONE_TEXT[tone]}`}>
        {value}
      </span>
    </div>
  );
}

interface SystemHealthHeaderProps {
  summary: SystemSummary;
  loading: boolean;
  onRefresh: () => void;
}

/**
 * Top-of-page banner: environment + overall status + last-updated/refresh,
 * followed by the four headline counts (services / healthy / warning /
 * critical). "Refresh" re-runs the actual data fetch (see OverviewPage's
 * `handleRefresh`) — the spinner reflects real loading state, not a timer.
 */
export function SystemHealthHeader({ summary, loading, onRefresh }: SystemHealthHeaderProps) {
  const [lastUpdated, setLastUpdated] = useState(() => new Date());

  function handleRefresh() {
    onRefresh();
    setLastUpdated(new Date());
  }

  return (
    <Panel rail={summary.overall}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-4 py-2.5">
        <div className="flex items-center gap-3">
          <h2 className="text-[19.5px] font-medium text-[var(--color-text-primary)]">
            System Health
          </h2>
          <span className="rounded-xs border border-[var(--color-border-strong)] px-1.5 py-0.5 font-mono text-[16px] uppercase tracking-wider text-[var(--color-text-muted)]">
            Production
          </span>
          <StatusBadge status={summary.overall} label={OVERALL_STATUS_LABEL[summary.overall]} />
        </div>

        <div className="flex items-center gap-3">
          <span className="font-mono text-[16.5px] text-[var(--color-text-muted)]">
            Last updated <span className="text-[var(--color-text-secondary)]">{formatClock(lastUpdated)}</span>
          </span>
          <Button size="sm" variant="secondary" onClick={handleRefresh} aria-label="Refresh dashboard data">
            <RefreshCw size={20} strokeWidth={1.75} className={loading ? "animate-spin" : ""} />
            Refresh
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap divide-x divide-[var(--color-border)]">
        <StatCell label="Services" value={summary.total} tone="neutral" />
        <StatCell label="Healthy" value={summary.healthy} tone="healthy" />
        <StatCell label="Degraded" value={summary.warning} tone="warning" />
        <StatCell label="Critical" value={summary.critical} tone="critical" />
      </div>
    </Panel>
  );
}
