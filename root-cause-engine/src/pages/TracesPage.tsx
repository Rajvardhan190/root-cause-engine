import { Download } from "lucide-react";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { TraceListPanel } from "../components/traces/TraceListPanel";
import { TraceWaterfallPanel } from "../components/traces/TraceWaterfallPanel";
import { PageHeading } from "../components/shared/PageHeading";
import { Button } from "../components/ui/Button";
import { Panel, PanelTitle } from "../components/ui/Panel";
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
        <p className="text-[19.5px] font-medium text-[var(--color-text-primary)]">
          Failed to load traces
        </p>
        <p className="text-[19px] text-[var(--color-text-secondary)]">{error}</p>
      </Panel>
    );
  }

  if (loading && traces.length === 0) {
    return (
      <Panel className="flex min-h-[50vh] items-center justify-center">
        <p className="font-mono text-[19px] text-[var(--color-text-muted)]">
          Loading traces&hellip;
        </p>
      </Panel>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeading
        question="How did the request travel?"
        simple="Request Path"
        technical="Distributed Traces"
        description="See how a single request moved through the system, service by service."
      />
      <div className="flex flex-wrap items-center justify-between gap-3 py-1">
        <div>
          <PanelTitle>Trace Analysis</PanelTitle>
          {selected && (
            <p className="mt-1 data-mono text-[17px] text-[var(--color-text-muted)]">
              trace_id: {selected.id} · {selected.timestamp} UTC
            </p>
          )}
        </div>
        <Button
          size="sm"
          variant="ghost"
          disabled={!selected}
          onClick={() => {
            if (!selected) return;
            const url = URL.createObjectURL(
              new Blob([JSON.stringify(selected, null, 2)], { type: "application/json" }),
            );
            const a = document.createElement("a");
            a.href = url;
            a.download = `${selected.id}.json`;
            a.click();
            URL.revokeObjectURL(url);
          }}
        >
          <Download size={20} strokeWidth={1.75} />
          Export JSON
        </Button>
      </div>

      {traces.length === 0 && (
        <Panel className="p-5">
          <p className="text-[19px] leading-relaxed text-[var(--color-text-secondary)]">
            No traces yet. Your app can send the path of a request in its report (a <code className="font-mono">traces</code>{" "}
            list with the steps and how long each took). See the docs for an example.
          </p>
        </Panel>
      )}

      {serviceFilter && (
        <Panel className="px-4 py-2.5">
          <p className="text-[19px] text-[var(--color-text-secondary)]">
            Showing traces that pass through{" "}
            <span className="data-mono text-[var(--color-text-primary)]">
              {serviceById.get(serviceFilter)?.name ?? serviceFilter}
            </span>
          </p>
        </Panel>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,440px)_minmax(0,1fr)] xl:items-start">
        <TraceListPanel traces={filtered} selectedId={selected?.id ?? null} onSelect={setSelectedId} />
        <TraceWaterfallPanel trace={selected} serviceById={serviceById} />
      </div>
    </div>
  );
}
