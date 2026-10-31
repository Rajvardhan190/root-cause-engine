import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MetricCard } from "../components/metrics/MetricCard";
import { ServiceMetricsPanel } from "../components/metrics/ServiceMetricsPanel";
import { MetricCorrelationInsight } from "../components/metrics/MetricCorrelationInsight";
import { TrackThisComputer } from "../components/metrics/TrackThisComputer";
import { useLiveChange } from "../hooks/useLiveChange";
import { PageHeading } from "../components/shared/PageHeading";
import { Panel, PanelTitle } from "../components/ui/Panel";
import { useMetrics } from "../hooks/useMetrics";
import { useServices } from "../hooks/useServices";

/**
 * System + per-service metrics. Host-level resource gauges (CPU/memory/
 * disk/network) up top, then a service picker driving a latency/error
 * rate/throughput trend panel below. The `?service=` param is shared with
 * the Services and Incidents pages so a link like
 * `/metrics?service=postgres-primary` lands here pre-selected.
 */
export function MetricsPage() {
  const { services, refresh: refreshServices } = useServices();
  // New services (like a computer added below) appear without reloading the page.
  useLiveChange(refreshServices);
  const [searchParams, setSearchParams] = useSearchParams();

  const selectedId =
    searchParams.get("service") ??
    services.find((s) => s.monitored && !s.paused)?.id ??
    services[0]?.id ??
    null;
  const { system, machineName, serviceMetrics, loading, error } = useMetrics(selectedId);
  // Shared across every chart on the page: hovering one metric's point
  // syncs a marker at the same `minutesAgo` on every other chart, so a
  // CPU spike and the latency/error-rate increase it caused are visibly
  // the same moment in time — not just two charts that happen to trend up.
  const [hoveredMinutesAgo, setHoveredMinutesAgo] = useState<number | null>(null);

  function handleServiceChange(id: string) {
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
          Failed to load metrics
        </p>
        <p className="text-[19px] text-[var(--color-text-secondary)]">{error}</p>
      </Panel>
    );
  }

  if (loading && !system) {
    return (
      <Panel className="flex min-h-[50vh] items-center justify-center">
        <p className="font-mono text-[19px] text-[var(--color-text-muted)]">
          Loading metrics&hellip;
        </p>
      </Panel>
    );
  }

  const selectedService = services.find((s) => s.id === selectedId);

  return (
    <div className="flex flex-col gap-4">
      <PageHeading
        question="What changed?"
        simple="System Signals"
        technical="Metrics"
        description={
          machineName
            ? `Real numbers: machine load from ${machineName} and each service's own check history, last 30 minutes.`
            : "Real numbers: each service's own check history, last 30 minutes. Machine load appears once a server agent reports."
        }
      />
      {!system && (
        <Panel className="flex flex-col gap-3 p-5">
          <PanelTitle>Machine load</PanelTitle>
          <p className="text-[19px] leading-relaxed text-[var(--color-text-secondary)]">
            No computer is reporting yet. Track this laptop (or any server) to see its CPU, memory and disk here,
            live.
          </p>
          <TrackThisComputer onCreated={refreshServices} />
        </Panel>
      )}

      {system && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <MetricCard
            metric={system.cpu}
            color="var(--color-info)"
            max={100}
            linkedMinutesAgo={hoveredMinutesAgo}
            onHoverPoint={setHoveredMinutesAgo}
          />
          <MetricCard
            metric={system.memory}
            color="var(--color-accent)"
            max={100}
            linkedMinutesAgo={hoveredMinutesAgo}
            onHoverPoint={setHoveredMinutesAgo}
          />
          <MetricCard
            metric={system.disk}
            color="var(--color-warning)"
            max={100}
            linkedMinutesAgo={hoveredMinutesAgo}
            onHoverPoint={setHoveredMinutesAgo}
          />
        </div>
      )}

      <Panel className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
        <PanelTitle>Service Metrics</PanelTitle>
        <select
          value={selectedId ?? ""}
          onChange={(e) => handleServiceChange(e.target.value)}
          className="h-8 rounded-sm border border-[var(--color-border-strong)] bg-[var(--color-bg-raised)] px-2 text-[19px] text-[var(--color-text-primary)] focus:outline-none focus-visible:outline-1 focus-visible:outline-[var(--color-accent)]"
          aria-label="Select service"
        >
          {services.map((service) => (
            <option key={service.id} value={service.id}>
              {service.name}
            </option>
          ))}
        </select>
      </Panel>

      {!serviceMetrics && (
        <Panel className="p-5">
          <p className="text-[19px] text-[var(--color-text-secondary)]">
            No checks in the last 30 minutes for this service, so there is nothing to chart. Connect it, or check that
            it isn&rsquo;t paused.
          </p>
        </Panel>
      )}

      {serviceMetrics && selectedService && (
        <ServiceMetricsPanel
          metrics={serviceMetrics}
          serviceName={selectedService.name}
          linkedMinutesAgo={hoveredMinutesAgo}
          onHoverPoint={setHoveredMinutesAgo}
        />
      )}

      {system && (
        <MetricCorrelationInsight
          system={system}
          serviceMetrics={serviceMetrics}
          serviceName={selectedService?.name ?? "the selected service"}
        />
      )}
    </div>
  );
}
