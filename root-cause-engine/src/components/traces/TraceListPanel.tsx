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
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 border-b border-[var(--color-border)] px-4 py-1.5 label-caps text-[var(--color-text-muted)]">
        <span>
          <span>Status</span> / <span>Operation</span>
        </span>
        <span className="text-right">
          <span>Duration</span> / <span>Time</span>
        </span>
      </div>
      <PanelBody className="max-h-[1100px] overflow-y-auto p-0">
        {traces.map((trace) => (
          <button
            key={trace.id}
            type="button"
            aria-current={trace.id === selectedId}
            onClick={() => onSelect(trace.id)}
            className={`grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 border-l-2 border-t border-t-[var(--color-border)] px-4 py-2.5 text-left transition-colors first:border-t-0 ${
              trace.id === selectedId
                ? "border-l-[var(--color-accent)] bg-[var(--color-bg-raised)]"
                : "border-l-transparent hover:bg-[var(--color-bg-raised)]"
            }`}
          >
            <span className="flex min-w-0 flex-col gap-1">
              <span className="flex min-w-0 items-center gap-2">
                <StatusBadge status={trace.status} />
                <span className="truncate text-[18px] font-medium text-[var(--color-text-primary)]">{trace.operation}</span>
              </span>
              <span className="truncate data-mono text-[15.5px] text-[var(--color-text-muted)]">{trace.rootService}</span>
              <span className="truncate data-mono text-[15.5px] text-[var(--color-secondary)]">{trace.id}</span>
            </span>
            <span className="flex flex-col items-end gap-1">
              <span className="whitespace-nowrap data-mono text-[17px] text-[var(--color-text-secondary)]">
                {formatDuration(trace.totalDurationMs)}
              </span>
              <span className="whitespace-nowrap data-mono text-[15.5px] text-[var(--color-text-muted)]">
                {trace.timestamp}
              </span>
            </span>
          </button>
        ))}
      </PanelBody>
    </Panel>
  );
}
