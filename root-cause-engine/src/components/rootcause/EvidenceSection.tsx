import { Activity, Cpu, GitBranch, ScrollText, Waypoints } from "lucide-react";
import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "../ui/Button";
import { Disclosure } from "../ui/Disclosure";
import { StatusBadge } from "../ui/StatusBadge";
import { RecentSignalsPanel } from "../shared/RecentSignalsPanel";
import { useLogs } from "../../hooks/useLogs";
import { useTraces } from "../../hooks/useTraces";
import { useMetrics } from "../../hooks/useMetrics";
import { useAllDependencies } from "../../hooks/useAllDependencies";
import { getDependedOnByChain, getDependsOnChain } from "../../utils/dependencyGraph";
import type { Service } from "../../types/service";
import type { Signal } from "../../types/overview";

interface EvidenceSectionProps {
  /** The service the incident actually started in — every category below
   *  is scoped to it, since "show me why" means "show me the evidence
   *  from the service where this happened," not a firehose of everything. */
  originServiceId?: string;
  serviceById: Map<string, Service>;
  relatedSignals: Signal[];
}

/**
 * Step 6 of the guided investigation ("show me the evidence") — the point
 * where the brief says "advanced functionality can begin appearing."
 * Everything above this (what happened / what's affected / when / why) is
 * plain language; from here down it's the same real technical data the
 * dedicated Metrics/Logs/Traces/Dependencies pages show, just scoped to
 * this incident's service and collapsed by default so five categories of
 * technical detail don't all compete for attention at once. Each section
 * opens on demand (`Disclosure`) and deep-links to its full page for
 * anyone who wants the complete, unscoped view.
 *
 * "Process Activity" is listed because the brief's own example evidence
 * category is process-level CPU consumption — but this app's data model
 * has no per-process telemetry anywhere (only service-level metrics), so
 * rather than invent a "Process X" this section says so plainly. Honest
 * about a gap beats a fabricated number.
 */
export function EvidenceSection({ originServiceId, serviceById, relatedSignals }: EvidenceSectionProps) {
  const navigate = useNavigate();
  const { logs } = useLogs();
  const { traces } = useTraces();
  const { serviceMetrics } = useMetrics(originServiceId ?? null);
  const { edges } = useAllDependencies();

  const originService = originServiceId ? serviceById.get(originServiceId) : undefined;

  const serviceLogs = useMemo(
    () => (originServiceId ? logs.filter((l) => l.service === originServiceId) : []),
    [logs, originServiceId],
  );
  const alarmingLogs = serviceLogs.filter((l) => l.level === "error" || l.level === "critical");

  const serviceTraces = useMemo(
    () =>
      originServiceId
        ? traces.filter((t) => t.rootService === originServiceId || t.spans.some((s) => s.serviceId === originServiceId))
        : [],
    [traces, originServiceId],
  );
  const degradedTraces = serviceTraces.filter((t) => t.status === "critical" || t.status === "warning");

  const dependsOn = useMemo(
    () => (originServiceId ? getDependsOnChain(originServiceId, edges) : new Set<string>()),
    [originServiceId, edges],
  );
  const dependedOnBy = useMemo(
    () => (originServiceId ? getDependedOnByChain(originServiceId, edges) : new Set<string>()),
    [originServiceId, edges],
  );
  // Both chains include the origin itself (hop 0), so the real "other services" count excludes it.
  const dependsOnCount = Math.max(dependsOn.size - 1, 0);
  const dependedOnByCount = Math.max(dependedOnBy.size - 1, 0);

  return (
    <div className="flex flex-col gap-2.5">
      <Disclosure
        title="Metrics"
        description="System Signals / resource &amp; performance readings"
        icon={<Activity size={22} strokeWidth={1.75} />}
        meta={serviceMetrics && <StatusBadge status={serviceMetrics.latency.status} />}
      >
        {serviceMetrics ? (
          <div className="flex flex-col gap-3">
            <p className="text-[19px] leading-relaxed text-[var(--color-text-secondary)]">
              Real latency, error rate, and throughput readings for{" "}
              <span className="text-[var(--color-text-primary)]">{originService?.name ?? "this service"}</span> —
              the same series the Metrics page charts in full.
            </p>
            <div className="grid grid-cols-3 gap-2">
              {[serviceMetrics.latency, serviceMetrics.errorRate, serviceMetrics.throughput].flatMap((m) => (m ? [m] : [])).map((m) => (
                <div key={m.id} className="rounded-sm border border-[var(--color-border)] px-3 py-2">
                  <p className="label-caps text-[15px] text-[var(--color-text-muted)]">{m.label}</p>
                  <p className="data-mono text-[22.5px] font-semibold text-[var(--color-text-primary)]">
                    {Math.round(m.current * 10) / 10}
                    {m.unit}
                  </p>
                </div>
              ))}
            </div>
            <Button
              size="sm"
              variant="ghost"
              className="self-start"
              onClick={() => navigate(`/metrics?service=${originServiceId}`)}
            >
              Open full Metrics
            </Button>
          </div>
        ) : (
          <p className="text-[19px] text-[var(--color-text-muted)]">
            No affected service to scope metrics to yet.
          </p>
        )}
      </Disclosure>

      <Disclosure
        title="Logs"
        description="System Signals / structured log lines"
        icon={<ScrollText size={22} strokeWidth={1.75} />}
        meta={
          alarmingLogs.length > 0 ? (
            <span className="data-mono text-[16.5px] text-[var(--color-critical-strong)]">
              {alarmingLogs.length} error/critical
            </span>
          ) : (
            <span className="data-mono text-[16.5px] text-[var(--color-text-muted)]">{serviceLogs.length} lines</span>
          )
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-[19px] leading-relaxed text-[var(--color-text-secondary)]">
            {serviceLogs.length === 0
              ? `No log lines for ${originService?.name ?? "this service"} in the current window.`
              : `${originService?.name ?? "This service"} has logged ${serviceLogs.length} line${
                  serviceLogs.length === 1 ? "" : "s"
                }, ${alarmingLogs.length} of them error or critical.`}
          </p>
          {alarmingLogs.slice(0, 3).map((log) => (
            <div key={log.id} className="rounded-sm border border-[var(--color-border)] px-3 py-2">
              <p className="data-mono text-[16px] text-[var(--color-text-muted)]">{log.timestamp}</p>
              <p className="text-[19px] text-[var(--color-text-primary)]">{log.message}</p>
            </div>
          ))}
          <Button
            size="sm"
            variant="ghost"
            className="self-start"
            onClick={() => navigate(`/logs?service=${originServiceId}`)}
          >
            Open full Logs
          </Button>
        </div>
      </Disclosure>

      <Disclosure
        title="Traces"
        description="Request Path / distributed traces through this service"
        icon={<GitBranch size={22} strokeWidth={1.75} />}
        meta={
          degradedTraces.length > 0 ? (
            <span className="data-mono text-[16.5px] text-[var(--color-critical-strong)]">
              {degradedTraces.length} degraded
            </span>
          ) : (
            <span className="data-mono text-[16.5px] text-[var(--color-text-muted)]">{serviceTraces.length} traces</span>
          )
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-[19px] leading-relaxed text-[var(--color-text-secondary)]">
            {serviceTraces.length === 0
              ? `No captured request traces pass through ${originService?.name ?? "this service"}.`
              : `${serviceTraces.length} captured request${serviceTraces.length === 1 ? "" : "s"} pass through ${
                  originService?.name ?? "this service"
                }, ${degradedTraces.length} of them degraded or failing.`}
          </p>
          <Button
            size="sm"
            variant="ghost"
            className="self-start"
            onClick={() => navigate(`/traces?service=${originServiceId}`)}
          >
            Open full Traces
          </Button>
        </div>
      </Disclosure>

      <Disclosure
        title="Dependencies"
        description="Service Connections / what this service depends on"
        icon={<Waypoints size={22} strokeWidth={1.75} />}
        meta={
          <span className="data-mono text-[16.5px] text-[var(--color-text-muted)]">
            {dependsOnCount + dependedOnByCount} connected
          </span>
        }
      >
        <div className="flex flex-col gap-2">
          <p className="text-[19px] leading-relaxed text-[var(--color-text-secondary)]">
            {originService?.name ?? "This service"} depends on {dependsOnCount} other service
            {dependsOnCount === 1 ? "" : "s"}, and {dependedOnByCount} service{dependedOnByCount === 1 ? "" : "s"}{" "}
            depend on it — any of those could be part of how this problem started or spread.
          </p>
          <Button
            size="sm"
            variant="ghost"
            className="self-start"
            onClick={() => navigate(`/dependencies?service=${originServiceId}`)}
          >
            Open full dependency graph
          </Button>
        </div>
      </Disclosure>

      <Disclosure
        title="System Events"
        description="Telemetry / the raw signal feed behind this investigation"
        icon={<Activity size={22} strokeWidth={1.75} />}
        meta={<span className="data-mono text-[16.5px] text-[var(--color-text-muted)]">{relatedSignals.length}</span>}
      >
        {relatedSignals.length > 0 ? (
          <RecentSignalsPanel signals={relatedSignals} bare />
        ) : (
          <p className="text-[19px] text-[var(--color-text-muted)]">No related signals recorded.</p>
        )}
      </Disclosure>

      <Disclosure
        title="Process Activity"
        description="Per-process resource usage — not available"
        icon={<Cpu size={22} strokeWidth={1.75} />}
      >
        <p className="text-[19px] leading-relaxed text-[var(--color-text-muted)]">
          This system doesn't collect per-process telemetry (only service-level metrics, shown above under
          Metrics), so there's no real "which process" data to show here. If that level of detail matters for
          this investigation, it would need to come from the host or container runtime directly.
        </p>
      </Disclosure>
    </div>
  );
}
