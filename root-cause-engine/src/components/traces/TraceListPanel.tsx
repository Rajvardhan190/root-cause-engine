import { Panel, PanelBody } from "../ui/Panel";
import { StatusBadge } from "../ui/StatusBadge";
import type { Trace } from "../../types/trace";
import { formatDuration } from "../../utils/traces";

interface TraceListPanelProps {
  traces: Trace[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

/** Selectable list of recent traces, newest first. */
export function TraceListPanel({ traces, selectedId, onSelect }: TraceListPanelProps) {
  return (
    <Panel className="flex h-full flex-col">
      <div className="grid grid-cols-[auto_1fr_auto_auto] items-center gap-x-4 border-b border-[var(--color-border)] px-4 py-1.5 label-caps text-[var(--color-text-muted)]">
        <span>Status</span>
        <span>Operation</span>
        <span className="text-right">Duration</span>
        <span className="text-right">Time</span>
      </div>
      <PanelBody className="p-0">
        {traces.map((trace) => (
          <button
            key={trace.id}
            type="button"
            aria-current={trace.id === selectedId}
            onClick={() => onSelect(trace.id)}
            className={`grid w-full grid-cols-[auto_1fr_auto_auto] items-center gap-x-4 border-t border-[var(--color-border)] px-4 py-2.5 text-left transition-colors first:border-t-0 ${
              trace.id === selectedId ? "bg-[var(--color-accent-muted)]" : "hover:bg-[var(--color-bg-raised)]"
            }`}
          >
            <StatusBadge status={trace.status} />
            <span className="min-w-0">
              <span className="block truncate data-mono text-[19px] text-[var(--color-text-primary)]">
                {trace.operation}
              </span>
              <span className="block truncate data-mono text-[16.5px] text-[var(--color-text-muted)]">
                {trace.rootService} · {trace.id}
              </span>
            </span>
            <span className="justify-self-end whitespace-nowrap data-mono text-[18px] text-[var(--color-text-secondary)]">
              {formatDuration(trace.totalDurationMs)}
            </span>
            <span className="justify-self-end whitespace-nowrap data-mono text-[16.5px] text-[var(--color-text-muted)]">
              {trace.timestamp}
            </span>
          </button>
        ))}
      </PanelBody>
    </Panel>
  );
}
