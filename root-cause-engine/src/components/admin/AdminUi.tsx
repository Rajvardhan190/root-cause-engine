import type { ReactNode } from "react";
import { Search } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Panel } from "../ui/Panel";
import { cn } from "../../utils/cn";

/** Shared building blocks for the admin console, so every section looks the same. */

export function KpiCard({
  icon: Icon,
  label,
  value,
  sub,
  tone = "default",
}: {
  icon: LucideIcon;
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: "default" | "good" | "warn" | "bad";
}) {
  const toneColor = {
    default: "var(--color-accent-strong)",
    good: "var(--color-healthy-strong)",
    warn: "var(--color-warning-strong)",
    bad: "var(--color-critical-strong)",
  }[tone];
  return (
    <Panel className="flex items-start gap-3 px-4 py-3.5">
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border border-[var(--color-border-strong)] bg-[var(--color-bg-raised)]"
        style={{ color: toneColor }}
      >
        <Icon size={20} strokeWidth={1.75} />
      </span>
      <div className="min-w-0">
        <p className="label-caps text-[13px] text-[var(--color-text-muted)]">{label}</p>
        <p className="font-mono text-[24px] font-semibold leading-tight text-[var(--color-text-primary)]">{value}</p>
        {sub && <p className="text-[13.5px] text-[var(--color-text-muted)]">{sub}</p>}
      </div>
    </Panel>
  );
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="relative flex min-w-[14rem] flex-1 items-center sm:max-w-sm">
      <Search size={16} strokeWidth={1.75} className="pointer-events-none absolute left-2.5 text-[var(--color-text-muted)]" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-full rounded-sm border border-[var(--color-border-strong)] bg-[var(--color-bg-raised)] py-1.5 pl-8 pr-2.5 text-[14.5px] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-accent)] focus:outline-none"
      />
    </label>
  );
}

export function FilterSelect<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  label: string;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as T)}
      aria-label={label}
      className="rounded-sm border border-[var(--color-border-strong)] bg-[var(--color-bg-raised)] px-2 py-1.5 text-[14.5px] text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

const PILL_TONES = {
  neutral: "border-[var(--color-border-strong)] text-[var(--color-text-muted)]",
  accent: "border-[var(--color-accent)] text-[var(--color-accent-strong)]",
  good: "border-[var(--color-healthy)] text-[var(--color-healthy-strong)]",
  warn: "border-[var(--color-warning)] text-[var(--color-warning-strong)]",
  bad: "border-[var(--color-critical)] text-[var(--color-critical-strong)]",
} as const;

export function Pill({ children, tone = "neutral" }: { children: ReactNode; tone?: keyof typeof PILL_TONES }) {
  // Joined by hand: tailwind-merge would drop the size class next to the color class.
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-xs border px-1.5 py-0.5 label-caps text-[12.5px] ${PILL_TONES[tone]}`}>
      {children}
    </span>
  );
}

/** Table classes used by every admin table. */
export const TABLE = "w-full min-w-[640px] border-collapse text-left text-[14.5px]";
export const TH = "whitespace-nowrap border-b border-[var(--color-border-strong)] px-3 py-2 label-caps text-[13px] font-medium text-[var(--color-text-muted)]";
export const TD = "border-b border-[var(--color-border)] px-3 py-2.5 align-middle text-[var(--color-text-secondary)]";

export function IconAction({
  icon: Icon,
  label,
  onClick,
  disabled,
  danger,
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "rounded-sm p-1.5 text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-bg-raised)] disabled:cursor-not-allowed disabled:opacity-35",
        danger ? "hover:text-[var(--color-critical-strong)]" : "hover:text-[var(--color-text-primary)]",
      )}
    >
      <Icon size={17} strokeWidth={1.75} />
    </button>
  );
}

/** "3 min ago", "2 h ago", "5 days ago". */
export function timeAgo(iso: string | null): string {
  if (!iso) return "never";
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  const d = Math.floor(s / 86400);
  return `${d} day${d === 1 ? "" : "s"} ago`;
}

/**
 * Save rows as a CSV file. Cells that a spreadsheet would run as a formula
 * (starting with = + - @) get a leading quote mark, so an account name can't
 * smuggle a formula into the admin's spreadsheet.
 */
export function downloadCsv(filename: string, header: string[], rows: (string | number | null)[][]) {
  const cell = (v: string | number | null) => {
    let s = v === null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const text = [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([`﻿${text}`], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Notice({ kind, children }: { kind: "error" | "info"; children: ReactNode }) {
  return (
    <p
      role={kind === "error" ? "alert" : "status"}
      className={
        kind === "error"
          ? "rounded-sm border border-[var(--color-critical)]/40 bg-[var(--color-critical-muted)] px-3 py-2 text-[14.5px] text-[var(--color-critical-strong)]"
          : "rounded-sm border border-[var(--color-border-strong)] bg-[var(--color-bg-raised)] px-3 py-2 text-[14.5px] text-[var(--color-text-secondary)]"
      }
    >
      {children}
    </p>
  );
}
