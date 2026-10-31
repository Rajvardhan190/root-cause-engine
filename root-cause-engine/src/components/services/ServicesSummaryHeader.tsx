import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { motion } from "framer-motion";
import { AnimatedNumber } from "../ui/AnimatedNumber";
import { Button } from "../ui/Button";
import { Panel, PanelTitle } from "../ui/Panel";
import { StatusBadge } from "../ui/StatusBadge";
import { StatusDot } from "../ui/StatusDot";
import { formatClock } from "../../utils/overview";
import { SERVICE_STATUS_LABEL, type ServiceStatusSummary } from "../../utils/services";
import type { Service } from "../../types/service";

interface StatCellProps {
  label: string;
  value: number;
  tone?: "healthy" | "warning" | "critical" | "neutral";
  /** True when the currently-focused service belongs to this cell's
   *  status bucket — the cell flashes to acknowledge it, so the
   *  aggregate header visibly reacts to a per-service selection instead
   *  of staying inert while the page's real "center" changes below it. */
  isFocused?: boolean;
}

const TONE_TEXT: Record<NonNullable<StatCellProps["tone"]>, string> = {
  healthy: "text-[var(--color-healthy-strong)]",
  warning: "text-[var(--color-warning-strong)]",
  critical: "text-[var(--color-critical-strong)]",
  neutral: "text-[var(--color-text-primary)]",
};

function StatCell({ label, value, tone = "neutral", isFocused = false }: StatCellProps) {
  return (
    <motion.div
      className="flex flex-1 flex-col gap-0.5 px-4 py-3"
      initial={{ filter: "brightness(1)" }}
      animate={isFocused ? { filter: ["brightness(1)", "brightness(1.7)", "brightness(1)"] } : { filter: "brightness(1)" }}
      transition={{ duration: 0.7, ease: "easeOut" }}
    >
      <span className="font-mono text-[16px] uppercase tracking-wider text-[var(--color-text-muted)]">
        {label}
      </span>
      <span className={`font-mono font-tabular text-[30px] font-semibold leading-none ${TONE_TEXT[tone]}`}>
        <AnimatedNumber value={value} />
      </span>
    </motion.div>
  );
}

interface ServicesSummaryHeaderProps {
  summary: ServiceStatusSummary;
  loading: boolean;
  onRefresh: () => void;
  /** The currently-selected service, so the header can visibly acknowledge
   *  focus (see StatCell's `isFocused`) rather than being a static banner
   *  disconnected from the master/detail selection below it. */
  focusedService?: Service | null;
}

/**
 * Top-of-page banner for the Services inventory: overall status + refresh,
 * followed by headline counts. Mirrors the Overview page's
 * SystemHealthHeader so the two pages read as one product, but "Refresh"
 * here actually re-runs the data-layer fetch (see useServices) rather than
 * just re-stamping a timestamp.
 */
export function ServicesSummaryHeader({ summary, loading, onRefresh, focusedService }: ServicesSummaryHeaderProps) {
  const [lastUpdated, setLastUpdated] = useState(() => new Date());

  function handleRefresh() {
    onRefresh();
    setLastUpdated(new Date());
  }

  const focusKey = focusedService?.id ?? "none";
  const focusedBucket: "healthy" | "warning" | "critical" | null =
    focusedService?.status === "healthy" || focusedService?.status === "warning" || focusedService?.status === "critical"
      ? focusedService.status
      : null;

  return (
    <Panel rail={summary.overall}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-4 py-2.5">
        <div className="flex items-center gap-3">
          <PanelTitle>Service Inventory</PanelTitle>
          <StatusBadge
            status={summary.overall}
            label={summary.overall === "unknown" ? "Nothing connected" : SERVICE_STATUS_LABEL[summary.overall]}
          />
          {focusedService && (
            <span className="hidden items-center gap-1.5 rounded-full border border-[var(--color-border-strong)] px-2 py-0.5 font-mono text-[16px] text-[var(--color-text-muted)] sm:inline-flex">
              <StatusDot status={focusedService.monitored ? focusedService.status : "unknown"} pulse={focusedService.status === "critical"} />
              Focused on <span className="text-[var(--color-text-secondary)]">{focusedService.name}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <span className="font-mono text-[16.5px] text-[var(--color-text-muted)]">
            Last updated{" "}
            <span className="text-[var(--color-text-secondary)]">{formatClock(lastUpdated)}</span>
          </span>
          <Button size="sm" variant="secondary" onClick={handleRefresh} aria-label="Refresh">
            <RefreshCw size={20} strokeWidth={1.75} className={loading ? "animate-spin" : ""} />
            Refresh
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap divide-x divide-[var(--color-border)]">
        <StatCell label="Services" value={summary.total} tone="neutral" />
        <StatCell
          key={`healthy-${focusKey}`}
          label="Healthy"
          value={summary.healthy}
          tone="healthy"
          isFocused={focusedBucket === "healthy"}
        />
        <StatCell
          key={`warning-${focusKey}`}
          label="Degraded"
          value={summary.warning}
          tone="warning"
          isFocused={focusedBucket === "warning"}
        />
        <StatCell
          key={`critical-${focusKey}`}
          label="Down"
          value={summary.critical}
          tone="critical"
          isFocused={focusedBucket === "critical"}
        />
        <StatCell label="Not connected" value={summary.notConnected} tone="neutral" />
      </div>
    </Panel>
  );
}
