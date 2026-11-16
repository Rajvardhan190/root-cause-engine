import { useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { DiagnosisPanel } from "../components/diagnosis/DiagnosisPanel";
import { PageHeading } from "../components/shared/PageHeading";
import { Button } from "../components/ui/Button";
import { Panel, PanelTitle } from "../components/ui/Panel";
import { useIncidents } from "../hooks/useIncidents";

/**
 * Root Cause: pick a real incident and read the automatic analysis of it
 * (likely cause, evidence, confidence, suggested fixes). The analysis is the
 * same rule-based engine the incident page uses; this page just lets you move
 * between incidents. Sample incidents are left out because they have no real
 * data behind them. `?incident=` and `?service=` (from other pages) preselect.
 */
export function RootCausePage() {
  const { incidents, loading } = useIncidents();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const real = useMemo(() => incidents.filter((i) => i.source !== "sample"), [incidents]);

  const incidentParam = searchParams.get("incident");
  const serviceParam = searchParams.get("service");
  const selected = useMemo(() => {
    if (incidentParam) return real.find((i) => i.id === incidentParam) ?? null;
    if (serviceParam) {
      const forService = real.find((i) => i.serviceId === serviceParam);
      if (forService) return forService;
    }
    return real.find((i) => !i.resolvedAt) ?? real[0] ?? null;
  }, [real, incidentParam, serviceParam]);

  function select(id: string) {
    setSearchParams({ incident: id }, { replace: true });
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeading
        question="Why did it happen?"
        simple="Root Cause"
        technical="Root cause analysis"
        description="Automatic best guess at which part failed first, built from your real checks and the connections you drew."
      />

      {loading && (
        <Panel className="p-5">
          <p className="font-mono text-[16px] text-[var(--color-text-muted)]">Loading&hellip;</p>
        </Panel>
      )}

      {!loading && real.length === 0 && (
        <Panel className="flex flex-col gap-2 p-5">
          <PanelTitle>No incidents yet</PanelTitle>
          <p className="text-[16px] leading-relaxed text-[var(--color-text-secondary)]">
            Good news: nothing has failed. When a connected part goes down, an incident opens by itself and its
            analysis shows up here.
          </p>
        </Panel>
      )}

      {real.length > 0 && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[320px_1fr]">
          <Panel className="flex flex-col gap-1 p-3">
            <PanelTitle>Incidents</PanelTitle>
            <ul className="mt-2 flex max-h-[70vh] flex-col gap-1 overflow-y-auto">
              {real.map((i) => (
                <li key={i.id}>
                  <button
                    type="button"
                    onClick={() => select(i.id)}
                    aria-pressed={selected?.id === i.id}
                    className={
                      selected?.id === i.id
                        ? "w-full rounded-sm border border-[var(--color-accent)] bg-[var(--color-accent-muted)] px-3 py-2 text-left"
                        : "w-full rounded-sm border border-[var(--color-border)] px-3 py-2 text-left hover:border-[var(--color-border-strong)]"
                    }
                  >
                    <span className="block text-[15.5px] text-[var(--color-text-primary)]">{i.title}</span>
                    <span className="block font-mono text-[14px] text-[var(--color-text-muted)]">
                      {i.id} &middot; {i.resolvedAt ? "resolved" : "open"} &middot; {i.startedAt}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Panel>

          <div className="flex flex-col gap-3">
            {selected && (
              <>
                <DiagnosisPanel key={selected.id} incidentId={selected.id} live={!selected.resolvedAt} />
                <Button
                  size="sm"
                  variant="secondary"
                  className="self-start"
                  onClick={() => navigate(`/incidents/${selected.id}`)}
                >
                  Open incident {selected.id}
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
