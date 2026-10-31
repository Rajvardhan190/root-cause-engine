import { useCallback, useEffect, useState } from "react";
import { Panel, PanelBody, PanelHeader, PanelTitle } from "../ui/Panel";
import { apiGet } from "../../lib/api";
import type { Service } from "../../types/service";

interface LogLine {
  id: number;
  time: string;
  level: "debug" | "info" | "warn" | "error";
  message: string;
}

const FILTERS: { value: string; label: string }[] = [
  { value: "", label: "All" },
  { value: "warn", label: "Warnings+" },
  { value: "error", label: "Errors" },
];

const LEVEL_COLOR: Record<LogLine["level"], string> = {
  debug: "var(--color-text-muted)",
  info: "var(--color-text-secondary)",
  warn: "var(--color-warning, #f5a524)",
  error: "var(--color-critical-strong)",
};

/**
 * The log lines a connected app reported (the "logs" field of its report),
 * newest first. Refreshes every 15 seconds. Nothing is shown for a service
 * that isn't connected, so there is no sample data here.
 */
export function LogsPanel({ service }: { service: Service }) {
  const [filter, setFilter] = useState("");
  const [lines, setLines] = useState<LogLine[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const q = filter ? `?level=${filter}` : "";
      setLines(await apiGet<LogLine[]>(`/services/${encodeURIComponent(service.id)}/logs${q}`));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load logs.");
    }
  }, [service.id, filter]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 15000);
    return () => window.clearInterval(timer);
  }, [load]);

  if (!service.pushEnabled) return null;

  return (
    <Panel className="flex flex-col">
      <PanelHeader>
        <PanelTitle>Logs</PanelTitle>
        <div className="flex gap-1">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              aria-pressed={filter === f.value}
              onClick={() => setFilter(f.value)}
              className={
                filter === f.value
                  ? "rounded-xs border border-[var(--color-accent)] bg-[var(--color-accent-muted)] px-2 py-0.5 text-[15px] text-[var(--color-accent-strong)]"
                  : "rounded-xs border border-[var(--color-border-strong)] px-2 py-0.5 text-[15px] text-[var(--color-text-muted)]"
              }
            >
              {f.label}
            </button>
          ))}
        </div>
      </PanelHeader>
      <PanelBody>
        {error && <p className="text-[17px] text-[var(--color-critical-strong)]">{error}</p>}
        {lines && lines.length === 0 && !error && (
          <p className="text-[17px] text-[var(--color-text-muted)]">
            No log lines yet. Add a <code className="font-mono">logs</code> list to your app&rsquo;s report; see the
            docs.
          </p>
        )}
        {lines && lines.length > 0 && (
          <ul className="flex max-h-96 flex-col overflow-y-auto font-mono text-[15px]">
            {lines.map((l) => (
              <li key={l.id} className="flex gap-3 border-b border-[var(--color-border)] py-1">
                <span className="shrink-0 text-[var(--color-text-muted)]">{new Date(l.time).toLocaleTimeString()}</span>
                <span className="w-12 shrink-0 uppercase" style={{ color: LEVEL_COLOR[l.level] }}>
                  {l.level}
                </span>
                <span className="break-words text-[var(--color-text-primary)]">{l.message}</span>
              </li>
            ))}
          </ul>
        )}
      </PanelBody>
    </Panel>
  );
}
