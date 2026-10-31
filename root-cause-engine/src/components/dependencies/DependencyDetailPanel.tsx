import { AlertTriangle, ArrowDownToLine, ArrowUpFromLine } from "lucide-react";
import { Panel, PanelBody, PanelHeader, PanelTitle } from "../ui/Panel";
import { StatusDot } from "../ui/StatusDot";
import type { DependencyEdge } from "../../types/dependency";
import type { Service } from "../../types/service";

interface DependencyDetailPanelProps {
  service: Service | null;
  upstream: DependencyEdge[];
  downstream: DependencyEdge[];
  serviceById: Map<string, Service>;
  onSelectService: (id: string) => void;
}

const KIND_LABEL: Record<DependencyEdge["kind"], string> = {
  sync: "Sync call",
  async: "Async",
  datastore: "Datastore",
};

function EdgeRow({
  edge,
  otherServiceId,
  serviceById,
  onSelectService,
}: {
  edge: DependencyEdge;
  otherServiceId: string;
  serviceById: Map<string, Service>;
  onSelectService: (id: string) => void;
}) {
  const other = serviceById.get(otherServiceId);
  return (
    <button
      type="button"
      onClick={() => onSelectService(otherServiceId)}
      className="flex w-full items-start gap-3 border-t border-[var(--color-border)] px-4 py-2.5 text-left transition-colors first:border-t-0 hover:bg-[var(--color-bg-raised)]"
    >
      <StatusDot status={other?.status ?? "unknown"} className="mt-1.5" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-[19.5px] font-medium text-[var(--color-text-primary)]">
            {other?.name ?? otherServiceId}
          </span>
          <span className="rounded-xs border border-[var(--color-border-strong)] px-1.5 py-0.5 font-mono text-[15px] uppercase tracking-wide text-[var(--color-text-muted)]">
            {KIND_LABEL[edge.kind]}
          </span>
          {edge.critical && (
            <span className="rounded-xs bg-[var(--color-critical-muted)] px-1.5 py-0.5 font-mono text-[15px] uppercase tracking-wide text-[var(--color-critical-strong)]">
              Critical path
            </span>
          )}
        </div>
        {edge.description && (
          <p className="mt-0.5 text-[18px] text-[var(--color-text-secondary)]">{edge.description}</p>
        )}
      </div>
    </button>
  );
}

/**
 * Upstream (what this service calls) and downstream (what calls this
 * service) dependency lists, with a callout when a critical upstream
 * dependency is currently unhealthy — the exact shape of evidence a
 * root-cause investigation needs ("checkout-api critically depends on
 * postgres-primary, which is degraded").
 */
export function DependencyDetailPanel({
  service,
  upstream,
  downstream,
  serviceById,
  onSelectService,
}: DependencyDetailPanelProps) {
  if (!service) {
    return (
      <Panel className="flex h-full min-h-[240px] items-center justify-center">
        <p className="text-[19px] text-[var(--color-text-muted)]">
          Select a service to see its dependencies.
        </p>
      </Panel>
    );
  }

  const atRiskUpstream = upstream.filter((edge) => {
    const target = serviceById.get(edge.to);
    return edge.critical && target && target.status !== "healthy";
  });

  return (
    <div className="flex flex-col gap-4">
      {atRiskUpstream.length > 0 && (
        <Panel rail="critical" className="flex items-start gap-3 px-4 py-3">
          <AlertTriangle
            size={24}
            strokeWidth={1.75}
            className="mt-0.5 shrink-0 text-[var(--color-critical-strong)]"
          />
          <div>
            <p className="text-[19px] font-medium text-[var(--color-text-primary)]">
              Critical-path risk detected
            </p>
            <p className="mt-0.5 text-[18px] text-[var(--color-text-secondary)]">
              {service.name} critically depends on{" "}
              {atRiskUpstream.map((e) => serviceById.get(e.to)?.name ?? e.to).join(", ")}, which{" "}
              {atRiskUpstream.length === 1 ? "is" : "are"} currently not healthy.
            </p>
          </div>
        </Panel>
      )}

      <Panel className="flex flex-col">
        <PanelHeader>
          <div className="flex items-center gap-2">
            <ArrowUpFromLine size={21} strokeWidth={1.75} className="text-[var(--color-text-muted)]" />
            <PanelTitle>Depends on ({upstream.length})</PanelTitle>
          </div>
        </PanelHeader>
        <PanelBody className="p-0">
          {upstream.length === 0 ? (
            <p className="px-4 py-4 text-[19px] text-[var(--color-text-muted)]">
              No outgoing dependencies recorded.
            </p>
          ) : (
            upstream.map((edge) => (
              <EdgeRow
                key={edge.id}
                edge={edge}
                otherServiceId={edge.to}
                serviceById={serviceById}
                onSelectService={onSelectService}
              />
            ))
          )}
        </PanelBody>
      </Panel>

      <Panel className="flex flex-col">
        <PanelHeader>
          <div className="flex items-center gap-2">
            <ArrowDownToLine size={21} strokeWidth={1.75} className="text-[var(--color-text-muted)]" />
            <PanelTitle>Depended on by ({downstream.length})</PanelTitle>
          </div>
        </PanelHeader>
        <PanelBody className="p-0">
          {downstream.length === 0 ? (
            <p className="px-4 py-4 text-[19px] text-[var(--color-text-muted)]">
              No other service depends on this one.
            </p>
          ) : (
            downstream.map((edge) => (
              <EdgeRow
                key={edge.id}
                edge={edge}
                otherServiceId={edge.from}
                serviceById={serviceById}
                onSelectService={onSelectService}
              />
            ))
          )}
        </PanelBody>
      </Panel>
    </div>
  );
}
