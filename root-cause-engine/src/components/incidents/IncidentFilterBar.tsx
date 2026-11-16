import { Search } from "lucide-react";
import type { IncidentWorkflowStatus } from "../../types/overview";
import type { Status } from "../../types/status";

export type IncidentSort = "newest" | "oldest" | "severity";

export interface IncidentFilters {
  query: string;
  severity: Status | "all";
  status: IncidentWorkflowStatus | "all";
  sort: IncidentSort;
}

interface IncidentFilterBarProps {
  filters: IncidentFilters;
  onChange: (filters: IncidentFilters) => void;
  resultCount: number;
}

const SEVERITY_OPTIONS: Array<{ value: Status | "all"; label: string }> = [
  { value: "all", label: "All severities" },
  { value: "critical", label: "Critical" },
  { value: "warning", label: "Warning" },
  { value: "info", label: "Informational" },
];

const STATUS_OPTIONS: Array<{ value: IncidentWorkflowStatus | "all"; label: string }> = [
  { value: "all", label: "All statuses" },
  { value: "Investigating", label: "Investigating" },
  { value: "Identified", label: "Identified" },
  { value: "Monitoring", label: "Monitoring" },
  { value: "Resolved", label: "Resolved" },
];

const SORT_OPTIONS: Array<{ value: IncidentSort; label: string }> = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "severity", label: "Severity" },
];

const SELECT_CLASS =
  "h-8 rounded-sm border border-[var(--color-border-strong)] bg-[var(--color-bg-raised)] px-2 text-[19px] text-[var(--color-text-primary)] focus:outline-none focus-visible:outline-1 focus-visible:outline-[var(--color-accent)]";

/** Search + severity/status filters + sort, all lifted to the parent page. */
export function IncidentFilterBar({ filters, onChange, resultCount }: IncidentFilterBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-[var(--color-border)] p-3">
      <label className="flex h-8 min-w-[200px] flex-1 items-center gap-2 rounded-md border border-[var(--color-text-disabled)] bg-[var(--color-bg-deep)] focus-within:outline focus-within:outline-2 focus-within:outline-[var(--color-accent)] px-2.5">
        <Search size={20} strokeWidth={1.75} className="shrink-0 text-[var(--color-text-muted)]" />
        <input
          type="text"
          value={filters.query}
          onChange={(e) => onChange({ ...filters, query: e.target.value })}
          placeholder="Search incidents..."
          className="w-full bg-transparent text-[19px] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:outline-none"
        />
      </label>

      <select
        value={filters.severity}
        onChange={(e) => onChange({ ...filters, severity: e.target.value as Status | "all" })}
        className={SELECT_CLASS}
        aria-label="Filter by severity"
      >
        {SEVERITY_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>

      <select
        value={filters.status}
        onChange={(e) =>
          onChange({ ...filters, status: e.target.value as IncidentWorkflowStatus | "all" })
        }
        className={SELECT_CLASS}
        aria-label="Filter by status"
      >
        {STATUS_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>

      <select
        value={filters.sort}
        onChange={(e) => onChange({ ...filters, sort: e.target.value as IncidentSort })}
        className={SELECT_CLASS}
        aria-label="Sort incidents"
      >
        {SORT_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>

      <span className="ml-auto font-mono text-[16.5px] text-[var(--color-text-muted)]">
        {resultCount} {resultCount === 1 ? "result" : "results"}
      </span>
    </div>
  );
}
