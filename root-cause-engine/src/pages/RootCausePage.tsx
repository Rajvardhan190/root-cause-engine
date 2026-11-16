import { useMemo } from "react";
import { Block, Readings, RegionState, ScreenHeader } from "../app-shell/screen";
import { useNavigate, useSearchParams } from "react-router-dom";
import { DiagnosisPanel } from "../components/diagnosis/DiagnosisPanel";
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

  const openCount = real.filter((i) => !i.resolvedAt).length;
  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader
        title="Root Cause"
        technical="Root cause analysis"
        line="Why did it happen? Automatic best guess at which part failed first, built from your real checks and the connections you drew."
        actions={
          selected && (
            <button
              type="button"
              onClick={() => navigate(`/incidents/${selected.id}`)}
              className="flex h-[40px] items-center whitespace-nowrap border border-[var(--color-text-secondary)] px-3 text-[14px] hover:bg-[var(--color-bg-raised)]"
            >
              Open incident {selected.id}
            </button>
          )
        }
      />

      {real.length > 0 && (
        <Readings
          items={[
            { label: "incidents analysed", value: real.length },
            { label: "still open", value: openCount, color: openCount > 0 ? "var(--color-warning)" : undefined },
            { label: "resolved", value: real.length - openCount, color: "var(--color-healthy)" },
          ]}
        />
      )}

      {loading ? (
        <Block title="Incidents">
          <RegionState kind="loading" />
        </Block>
      ) : real.length === 0 ? (
        <Block title="No incidents yet">
          <RegionState kind="empty">
            Good news: nothing has failed. When a connected part goes down, an incident opens by itself and its analysis
            shows up here.
          </RegionState>
        </Block>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
          <Block title="Incidents" meta={`${real.length}`} className="xl:sticky xl:top-0 xl:self-start">
            <ul className="flex max-h-[70vh] flex-col overflow-y-auto">
              {real.map((i) => {
                const active = selected?.id === i.id;
                return (
                  <li key={i.id}>
                    <button
                      type="button"
                      onClick={() => select(i.id)}
                      aria-pressed={active}
                      className={
                        active
                          ? "w-full border-b border-l-2 border-[var(--color-border)] border-l-[var(--color-accent)] bg-[var(--color-accent-muted)] px-4 py-2.5 text-left"
                          : "w-full border-b border-l-2 border-[var(--color-border)] border-l-transparent px-4 py-2.5 text-left hover:bg-[var(--color-bg-raised)]"
                      }
                    >
                      <span className="block text-[14.5px] text-[var(--color-text-primary)]">{i.title}</span>
                      <span className="block text-[13px] text-[var(--color-text-muted)]">
                        {i.id}, {i.resolvedAt ? "resolved" : "open"}, {i.startedAt}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Block>

          <div className="flex min-w-0 flex-col gap-3">
            {selected && <DiagnosisPanel key={selected.id} incidentId={selected.id} live={!selected.resolvedAt} />}
          </div>
        </div>
      )}
    </div>
  );
}
