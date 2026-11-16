import { Download } from "lucide-react";
import { Block, RegionState, ScreenHeader } from "../app-shell/screen";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { TraceListPanel } from "../components/traces/TraceListPanel";
import { TraceWaterfallPanel } from "../components/traces/TraceWaterfallPanel";
import { Panel } from "../components/ui/Panel";
import { useServices } from "../hooks/useServices";
import { useTraces } from "../hooks/useTraces";

/**
 * Distributed trace waterfalls. Filterable to one service via `?service=`
 * (shared with Services/Metrics/Dependencies/Logs), so "show me traces
 * for checkout-api" is one click from anywhere those pages link out to.
 */
export function TracesPage() {
  const { traces, loading, error } = useTraces();
  const { services } = useServices();
  const [searchParams] = useSearchParams();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const serviceFilter = searchParams.get("service");
  const serviceById = useMemo(() => new Map(services.map((s) => [s.id, s])), [services]);

  const filtered = useMemo(() => {
    if (!serviceFilter) return traces;
    return traces.filter((trace) => trace.spans.some((span) => span.serviceId === serviceFilter));
  }, [traces, serviceFilter]);

  const selected = filtered.find((t) => t.id === selectedId) ?? filtered[0] ?? null;

  if (error) {
    return (
      <Panel
        rail="critical"
        className="flex min-h-[50vh] flex-col items-center justify-center gap-2 text-center"
      >
        <p className="text-[16px] font-medium text-[var(--color-text-primary)]">
          Failed to load traces
        </p>
        <p className="text-[16px] text-[var(--color-text-secondary)]">{error}</p>
      </Panel>
    );
  }

  if (loading && traces.length === 0) {
    return (
      <Panel className="flex min-h-[50vh] items-center justify-center">
        <p className="font-mono text-[16px] text-[var(--color-text-muted)]">
          Loading traces&hellip;
        </p>
      </Panel>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader
        title="Request Path"
        technical="Distributed Traces"
        line={
          selected
            ? `How did the request travel? trace_id: ${selected.id}, ${selected.timestamp} UTC`
            : "How did the request travel? See how a single request moved through the system, service by service."
        }
        actions={
          <button
            type="button"
            disabled={!selected}
            onClick={() => {
              if (!selected) return;
              const url = URL.createObjectURL(new Blob([JSON.stringify(selected, null, 2)], { type: "application/json" }));
              const a = document.createElement("a");
              a.href = url;
              a.download = `${selected.id}.json`;
              a.click();
              URL.revokeObjectURL(url);
            }}
            className="flex h-[40px] items-center gap-2 border border-[var(--color-text-secondary)] px-3 text-[14px] hover:bg-[var(--color-bg-raised)] disabled:opacity-40"
          >
            <Download size={16} strokeWidth={1.75} />
            Export JSON
          </button>
        }
      />

      {traces.length === 0 && (
        <Block title="Trace Analysis">
          <RegionState kind="empty">
            <p>
              No traces yet. Your app can send the path of a request in its report (a <code>traces</code> list with the
              steps and how long each took). See the docs for an example.
            </p>
          </RegionState>
        </Block>
      )}

      {serviceFilter && (
        <p className="border-l-2 border-[var(--color-accent)] bg-[var(--color-bg-surface)] px-4 py-2.5 text-[14.5px] text-[var(--color-text-secondary)]">
          Showing traces that pass through{" "}
          <span className="text-[var(--color-text-primary)]">{serviceById.get(serviceFilter)?.name ?? serviceFilter}</span>
        </p>
      )}

      {traces.length > 0 && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,440px)_minmax(0,1fr)] xl:items-start">
          <TraceListPanel traces={filtered} selectedId={selected?.id ?? null} onSelect={setSelectedId} />
          <TraceWaterfallPanel trace={selected} serviceById={serviceById} />
        </div>
      )}
    </div>
  );
}
