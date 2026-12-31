import { Search } from "lucide-react";
import type { LogLevel } from "../../types/log";
import { LOG_LEVEL_LABEL, LOG_LEVEL_STATUS } from "../../types/log";
import { cn } from "../../utils/cn";

export interface LogFilters {
  query: string;
  service: string | "all";
  level: LogLevel | "all";
}

interface LogFilterBarProps {
  filters: LogFilters;
  onChange: (filters: LogFilters) => void;
  services: string[];
  resultCount: number;
}

const LEVELS: LogLevel[] = ["debug", "info", "warn", "error", "critical"];

const SELECT_CLASS =
  "h-8 rounded-sm border border-[var(--color-border-strong)] bg-[var(--color-bg-raised)] px-2 font-mono text-[15.5px] text-[var(--color-text-primary)] focus:outline-none focus-visible:outline-1 focus-visible:outline-[var(--color-accent)]";

/** Search + service/level filters for the log stream. */
export function LogFilterBar({ filters, onChange, services, resultCount }: LogFilterBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-[var(--color-border)] p-3">
      <label className="flex h-8 min-w-[220px] flex-1 items-center gap-2 rounded-md border border-[var(--color-text-disabled)] bg-[var(--color-bg-deep)] focus-within:outline focus-within:outline-2 focus-within:outline-[var(--color-accent)] px-2.5">
        <Search size={20} strokeWidth={1.75} className="shrink-0 text-[var(--color-text-muted)]" />
        <input
          type="text"
          value={filters.query}
          onChange={(e) => onChange({ ...filters, query: e.target.value })}
          placeholder="Search messages, request ids..."
          className="w-full bg-transparent font-mono text-[15.5px] text-[var(--color-text-primary)] placeholder:font-sans placeholder:text-[var(--color-text-muted)] focus:outline-none"
        />
      </label>

      <select
        value={filters.service}
        onChange={(e) => onChange({ ...filters, service: e.target.value })}
        className={SELECT_CLASS}
        aria-label="Filter by service"
      >
        <option value="all">All services</option>
        {services.map((service) => (
          <option key={service} value={service}>
            {service}
          </option>
        ))}
      </select>

      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by level">
        {LEVELS.map((level) => {
          const active = filters.level === level;
          return (
            <button
              key={level}
              type="button"
              onClick={() => onChange({ ...filters, level: active ? "all" : level })}
              aria-pressed={active}
              className={cn(
                "rounded-full border px-2.5 py-1 label-caps transition-colors",
                active
                  ? "border-transparent"
                  : "border-[var(--color-border-strong)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]",
              )}
              style={
                active
                  ? {
                      color: `var(--color-${LOG_LEVEL_STATUS[level]}-strong)`,
                      backgroundColor: `var(--color-${LOG_LEVEL_STATUS[level]}-muted)`,
                    }
                  : undefined
              }
            >
              {LOG_LEVEL_LABEL[level]}
            </button>
          );
        })}
      </div>

      <span className="ml-auto font-mono text-[14.5px] text-[var(--color-text-muted)]">
        {resultCount.toLocaleString("en-US")} {resultCount === 1 ? "line" : "lines"}
      </span>
    </div>
  );
}
