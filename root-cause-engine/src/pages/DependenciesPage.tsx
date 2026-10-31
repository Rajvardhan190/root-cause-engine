import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { DependencyDetailPanel } from "../components/dependencies/DependencyDetailPanel";
import { DependencyGraph } from "../components/dependencies/DependencyGraph";
import { PageHeading } from "../components/shared/PageHeading";
import { ServiceListPanel } from "../components/shared/ServiceListPanel";
import { Panel, PanelTitle } from "../components/ui/Panel";
import { useAllDependencies } from "../hooks/useAllDependencies";
import { useDependencies } from "../hooks/useDependencies";
import { useServices } from "../hooks/useServices";

/**
 * Dependency graph, browsed one service at a time: pick a service on the
 * left, see what it depends on and what depends on it on the right, with
 * live health folded in so a critical-path risk (a service that critically
 * depends on something currently unhealthy) is visible immediately. This
 * is the shape of evidence a future root-cause engine walks — "what else
 * could this failure touch" — not just a static diagram.
 */
export function DependenciesPage() {
  const { services } = useServices();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedId, setSelectedId] = useState<string | null>(() => searchParams.get("service"));

  useEffect(() => {
    const paramId = searchParams.get("service");
    if (paramId && paramId !== selectedId) {
      setSelectedId(paramId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const selected = services.find((s) => s.id === selectedId) ?? services[0] ?? null;
  const { upstream, downstream, loading, error } = useDependencies(selected?.id ?? null);
  const { edges: allEdges } = useAllDependencies();

  const serviceById = useMemo(() => new Map(services.map((s) => [s.id, s])), [services]);

  function handleSelect(id: string) {
    setSelectedId(id);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("service", id);
        return next;
      },
      { replace: true },
    );
  }

  if (error) {
    return (
      <Panel
        rail="critical"
        className="flex min-h-[50vh] flex-col items-center justify-center gap-2 text-center"
      >
        <p className="text-[19.5px] font-medium text-[var(--color-text-primary)]">
          Failed to load dependencies
        </p>
        <p className="text-[19px] text-[var(--color-text-secondary)]">{error}</p>
      </Panel>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeading
        question="What depends on what?"
        simple="Service Connections"
        technical="Dependencies"
        description="See which services depend on each other, so you can tell what else a failure might reach."
      />
      <div className="flex items-center gap-3">
        <PanelTitle>Dependency Topology</PanelTitle>
        <div className="divider-fade flex-1" />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[360px_1fr]">
        <ServiceListPanel services={services} selectedId={selected?.id ?? null} onSelect={handleSelect} />

        <div className="flex flex-col gap-4">
          {loading || !selected ? (
            <Panel className="flex h-full min-h-[240px] items-center justify-center">
              <p className="data-mono text-[19px] text-[var(--color-text-muted)]">
                Loading dependencies&hellip;
              </p>
            </Panel>
          ) : (
            <>
              <DependencyGraph
                services={services}
                edges={allEdges}
                selectedId={selected.id}
                onSelectService={handleSelect}
              />
              <DependencyDetailPanel
                service={selected}
                upstream={upstream}
                downstream={downstream}
                serviceById={serviceById}
                onSelectService={handleSelect}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
