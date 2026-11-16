import type { ReactNode } from "react";
import { cn } from "../utils/cn";

/**
 * The header every rebuilt app screen opens with: the title (and the real
 * technical term beside it), one `#` line under it, and the screen's actions
 * at the right edge.
 */
export function ScreenHeader({
  title,
  technical,
  line,
  actions,
}: {
  title: string;
  technical?: string;
  line?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 border-b border-[var(--color-border-strong)] pb-5 lg:flex-row lg:items-end lg:justify-between">
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <h1 className="text-[30px] font-medium leading-[1.1] text-[var(--color-text-primary)]">{title}</h1>
          {technical && <span className="text-[14px] text-[var(--color-text-muted)]">/ {technical}</span>}
        </div>
        {line && <p className="max-w-[90ch] text-[14.5px] leading-relaxed text-[var(--color-text-muted)]"># {line}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

/** A row of readings as a tool prints them: the figure, a `#` label beneath, parted by rules. */
export function Readings({ items }: { items: { label: string; value: ReactNode; color?: string }[] }) {
  return (
    <section
      aria-label="At a glance"
      className="grid border border-[var(--color-border)]"
      style={{ gridTemplateColumns: `repeat(auto-fit, minmax(150px, 1fr))` }}
    >
      {items.map((r) => (
        <div key={r.label} className="-ml-px flex flex-col gap-1 border-l border-[var(--color-border)] px-5 py-3.5">
          <span className="reading text-[28px]" style={r.color ? { color: r.color } : undefined}>
            {r.value}
          </span>
          <span className="text-[13px] text-[var(--color-text-muted)]"># {r.label}</span>
        </div>
      ))}
    </section>
  );
}

/** The app's one container: a panel with a header line. */
export function Block({
  title,
  meta,
  children,
  className,
  bodyClassName,
}: {
  title: ReactNode;
  meta?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("flex min-w-0 flex-col border border-[var(--color-border)] bg-[var(--color-bg-surface)]", className)}>
      <header className="flex min-h-[44px] items-center justify-between gap-3 border-b border-[var(--color-border-strong)] px-4 py-2">
        <h2 className="text-[15px] font-medium text-[var(--color-text-primary)] [font-stretch:inherit]">{title}</h2>
        {meta && <div className="text-[13px] text-[var(--color-text-muted)]">{meta}</div>}
      </header>
      <div className={cn("min-w-0", bodyClassName)}>{children}</div>
    </section>
  );
}

/** A vertical filter group: a label, then options as rows; the chosen row takes the green wash. */
export function FilterGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="flex flex-col">
      <legend className="mb-1.5 text-[13px] text-[var(--color-text-muted)]"># {label}</legend>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "flex min-h-[36px] items-center justify-between gap-3 border-l-2 px-3 text-left text-[14px]",
              active
                ? "border-l-[var(--color-accent)] bg-[var(--color-accent-muted)] text-[var(--color-text-primary)]"
                : "border-l-transparent text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-raised)]",
            )}
          >
            <span>{o.label}</span>
            {o.count != null && <span className="text-[13px] tabular-nums text-[var(--color-text-muted)]">{o.count}</span>}
          </button>
        );
      })}
    </fieldset>
  );
}

/** The four states of a region that loads data, drawn the same way everywhere. */
export function RegionState({ kind, children }: { kind: "loading" | "empty" | "error"; children?: ReactNode }) {
  if (kind === "loading") {
    return (
      <div className="flex flex-col gap-2 p-4" aria-busy="true">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-[40px] bg-[var(--color-bg-raised)]" />
        ))}
        <span className="sr-only">Loading…</span>
      </div>
    );
  }
  return (
    <div
      className={cn(
        "flex min-h-[160px] flex-col items-start justify-center gap-2 p-5 text-[14.5px]",
        kind === "error" ? "border-l-2 border-l-[var(--color-critical)] text-[var(--color-critical-strong)]" : "text-[var(--color-text-secondary)]",
      )}
    >
      {children}
    </div>
  );
}
