import type { Status } from "../../types/status";
import { STATUS_META } from "../../types/status";
import { cn } from "../../utils/cn";
import { StatusDot } from "./StatusDot";

const BADGE_STYLES: Record<Status, string> = {
  healthy: "text-[var(--color-healthy-strong)] bg-[var(--color-healthy-muted)]",
  warning: "text-[var(--color-warning-strong)] bg-[var(--color-warning-muted)]",
  critical: "text-[var(--color-critical-strong)] bg-[var(--color-critical-muted)]",
  info: "text-[var(--color-info-strong)] bg-[var(--color-info-muted)]",
  unknown: "text-[var(--color-unknown-strong)] bg-[var(--color-unknown-muted)]",
};

interface StatusBadgeProps {
  status: Status;
  /** Override the default label (e.g. "3 firing" instead of "Critical"). */
  label?: string;
  className?: string;
  /** Forwarded to the inner StatusDot — pulses for rows that need attention. */
  pulse?: boolean;
}

/** Labeled status indicator for tables, list rows, and detail headers. */
export function StatusBadge({ status, label, className, pulse = false }: StatusBadgeProps) {
  return (
    <span
      className={cn(
        // Pill-shaped: DESIGN.md reserves fully-rounded shapes for status
        // indicators, tags, and graph nodes specifically.
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-mono text-[16.5px] font-medium uppercase tracking-wide",
        BADGE_STYLES[status],
        className,
      )}
    >
      <StatusDot status={status} pulse={pulse} />
      {label ?? STATUS_META[status].label}
    </span>
  );
}
