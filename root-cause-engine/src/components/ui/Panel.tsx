import type { HTMLAttributes } from "react";
import type { Status } from "../../types/status";
import { cn } from "../../utils/cn";

const RAIL_COLOR: Record<Status, string> = {
  healthy: "var(--color-healthy)",
  warning: "var(--color-warning)",
  critical: "var(--color-critical)",
  info: "var(--color-info)",
  unknown: "var(--color-unknown)",
};

interface PanelProps extends HTMLAttributes<HTMLDivElement> {
  /** When set, renders a 3px colored status rail on the left edge. */
  rail?: Status;
}

/**
 * Base container for the whole product: flat surface, 1px hairline border,
 * small radius. Deliberately not a "card" — no shadow, no large radius,
 * no hover-lift. The status rail is the only decoration it's allowed.
 */
export function Panel({ rail, className, style, children, ...props }: PanelProps) {
  return (
    <div
      className={cn(
        "rounded-md border border-[var(--color-border)] bg-[var(--color-bg-surface)]",
        rail && "status-rail",
        className,
      )}
      style={rail ? ({ ...style, ["--rail-color" as string]: RAIL_COLOR[rail] }) : style}
      {...props}
    >
      {children}
    </div>
  );
}

interface PanelHeaderProps extends HTMLAttributes<HTMLDivElement> {}

/** Standard panel header: title row with a bottom hairline, consistent padding. */
export function PanelHeader({ className, children, ...props }: PanelHeaderProps) {
  return (
    <div
      className={cn(
        "flex items-center justify-between border-b border-[var(--color-border)] px-4 py-2.5",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

/**
 * Panel title using the Stitch label-caps treatment (uppercase tracked
 * JetBrains Mono) — "Header: Use label-caps typography for section titles
 * to create a 'panel' feel" per DESIGN.md. Used on every rebuilt Stitch
 * screen's panel/card titles (SYSTEM_HEALTH, RECENT_ACTIVITY, etc).
 */
export function PanelTitle({ className, children, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h2 className={cn("label-caps text-[var(--color-text-secondary)]", className)} {...props}>
      {children}
    </h2>
  );
}

interface PanelBodyProps extends HTMLAttributes<HTMLDivElement> {}

export function PanelBody({ className, children, ...props }: PanelBodyProps) {
  return (
    <div className={cn("p-4", className)} {...props}>
      {children}
    </div>
  );
}
