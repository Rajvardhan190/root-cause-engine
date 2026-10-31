import { Panel, PanelHeader, PanelBody, PanelTitle } from "../ui/Panel";
import { StatusDot } from "../ui/StatusDot";
import type { Signal } from "../../types/overview";

interface RecentSignalsPanelProps {
  signals: Signal[];
  /** Skip the outer Panel/header chrome — for embedding inside a container
   *  (e.g. a `Disclosure`) that already provides its own title and border. */
  bare?: boolean;
}

/**
 * Recent Signals: the raw event feed underneath the incidents above it —
 * timestamp and source lead every row in mono, exactly like a log/alert
 * stream, so it reads as real telemetry rather than a marketing list.
 */
export function RecentSignalsPanel({ signals, bare = false }: RecentSignalsPanelProps) {
  const rows = (
    <div className="flex flex-col gap-0">
      {signals.map((signal) => (
        <div
          key={signal.id}
          className="flex items-start gap-3 border-t border-[var(--color-border)] px-4 py-2 transition-colors first:border-t-0 hover:bg-[var(--color-bg-raised)]"
        >
          <StatusDot status={signal.severity} className="mt-1.5" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-mono text-[16.5px] text-[var(--color-text-muted)]">
                {signal.timestamp}
              </span>
              <span className="font-mono text-[17px] text-[var(--color-text-primary)]">
                {signal.source}
              </span>
              <span className="font-mono text-[16px] uppercase tracking-wide text-[var(--color-text-muted)]">
                {signal.type}
              </span>
            </div>
            <p className="mt-0.5 truncate text-[19px] text-[var(--color-text-secondary)]">
              {signal.description}
            </p>
          </div>
        </div>
      ))}
    </div>
  );

  if (bare) {
    return <div className="-mx-4 -my-4">{rows}</div>;
  }

  return (
    <Panel className="flex h-full flex-col">
      <PanelHeader>
        <PanelTitle>Recent Signals</PanelTitle>
        <span className="font-mono text-[16.5px] text-[var(--color-text-muted)]">
          Last {signals.length}
        </span>
      </PanelHeader>
      <PanelBody className="flex flex-col gap-0 p-0">{rows}</PanelBody>
    </Panel>
  );
}
