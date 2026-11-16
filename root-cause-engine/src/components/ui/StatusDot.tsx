import type { Status } from "../../types/status";
import { cn } from "../../utils/cn";

const DOT_COLOR: Record<Status, string> = {
  healthy: "bg-[var(--color-healthy)]",
  warning: "bg-[var(--color-warning)]",
  critical: "bg-[var(--color-critical)]",
  info: "bg-[var(--color-info)]",
  unknown: "bg-[var(--color-unknown)]",
};

interface StatusDotProps {
  status: Status;
  className?: string;
  /** Rings active/critical states that need attention. */
  pulse?: boolean;
}

/** A minimal 6px status indicator. Used inline next to service/incident names. */
export function StatusDot({ status, className, pulse = false }: StatusDotProps) {
  return (
    <span className={cn("relative inline-flex h-1.5 w-1.5 shrink-0", className)}>
      {pulse && (
        <span
          className={cn(
            // A still ring marks "needs attention" (no endless pulse).
            "absolute -inset-[3px] inline-flex rounded-full opacity-40",
            DOT_COLOR[status],
          )}
        />
      )}
      <span className={cn("relative inline-flex h-1.5 w-1.5 rounded-full", DOT_COLOR[status])} />
    </span>
  );
}
