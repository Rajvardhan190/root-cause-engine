import { useEffect, useMemo, useState } from "react";
import { Block, RegionState, ScreenHeader } from "../app-shell/screen";
import { useSearchParams } from "react-router-dom";
import { DependencyDetailPanel } from "../components/dependencies/DependencyDetailPanel";
import { DependencyGraph } from "../components/dependencies/DependencyGraph";
import { ServiceListPanel } from "../components/shared/ServiceListPanel";
import { Panel } from "../components/ui/Panel";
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
        <p className="text-[16px] font-medium text-[var(--color-text-primary)]">
          Failed to load dependencies
        </p>
        <p className="text-[16px] text-[var(--color-text-secondary)]">{error}</p>
      </Panel>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader
        title="Service Connections"
        technical="Dependencies"
        line="What depends on what? See which services depend on each other, so you can tell what else a failure might reach."
        actions={selected && <span className="text-[13px] text-[var(--color-text-muted)]">Focused on {selected.name}</span>}
      />

      {/* The topology first, full width: it is the screen. */}
      {loading || !selected ? (
        <Block title="Dependency Topology">
          <RegionState kind="loading" />
        </Block>
      ) : (
        <>
          <Block title="Dependency Topology" meta={`${services.length} services, ${allEdges.length} connections`} bodyClassName="p-2">
            <DependencyGraph services={services} edges={allEdges} selectedId={selected.id} onSelectService={handleSelect} />
          </Block>
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[360px_minmax(0,1fr)]">
            <ServiceListPanel services={services} selectedId={selected.id} onSelect={handleSelect} />
            <DependencyDetailPanel
              service={selected}
              upstream={upstream}
              downstream={downstream}
              serviceById={serviceById}
              onSelectService={handleSelect}
            />
          </div>
        </>
      )}
    </div>
  );
}
