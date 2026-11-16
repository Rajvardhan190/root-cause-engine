import { ArrowLeft, Gauge, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Block, RegionState, ScreenHeader } from "../app-shell/screen";
import { DiagnosisPanel } from "../components/diagnosis/DiagnosisPanel";
import { IncidentStageRail } from "../components/incidents/IncidentStageRail";
import { IncidentWorkPanel } from "../components/incidents/IncidentWorkPanel";
import { StatusBadge } from "../components/ui/StatusBadge";
import { StatusDot } from "../components/ui/StatusDot";
import { useIncident } from "../hooks/useIncident";
import { fetchServiceById } from "../services/servicesApi";
import type { Service } from "../types/service";

/**
 * One incident, rebuilt as a case file: the title and its two ways in at the
 * top, the facts as a strip, the progression, then the analysis and the
 * work in the main column with the affected service's signals beside them.
 */
export function IncidentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { incident, loading, error, notFound } = useIncident(id);
  const [service, setService] = useState<Service | null>(null);

  useEffect(() => {
    if (!incident) return;
    let cancelled = false;
    fetchServiceById(incident.serviceId).then((data) => {
      if (!cancelled) setService(data ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [incident]);

  const back = (
    <Link to="/incidents" className="link-dotted flex w-fit items-center gap-1.5 text-[14px]">
      <ArrowLeft size={16} strokeWidth={1.75} />
      Back to Incidents
    </Link>
  );

  if (loading) {
    return (
      <div className="flex flex-col gap-4">
        {back}
        <Block title="Loading incident…">
          <RegionState kind="loading" />
        </Block>
      </div>
    );
  }

  if (error || notFound || !incident) {
    return (
      <div className="flex flex-col gap-4">
        {back}
        <Block title="Incident">
          <RegionState kind="error">
            <p className="font-medium">{error ?? "Incident not found"}</p>
          </RegionState>
        </Block>
      </div>
    );
  }

  const isCriticalActive = incident.severity === "critical" && incident.workflowStatus !== "Resolved";
  const facts: [string, string][] = [
    ["Service", incident.serviceName],
    ["Workflow", incident.workflowStatus],
    ["Impact", incident.impact],
    ["Started", incident.startedAt],
  ];

  return (
    <div className="flex flex-col gap-6">
      {back}
      <ScreenHeader
        title={incident.title}
        technical={incident.id}
        line={incident.description}
        actions={
          <>
            <StatusBadge status={incident.severity} pulse={isCriticalActive} />
            <button
              type="button"
              onClick={() => navigate(`/services?service=${incident.serviceId}`)}
              className="flex h-[40px] items-center gap-2 border border-[var(--color-text-secondary)] px-3 text-[14px] hover:bg-[var(--color-bg-raised)]"
            >
              <Gauge size={16} strokeWidth={1.75} />
              View {incident.serviceName}
            </button>
            <button
              type="button"
              onClick={() => navigate(`/root-cause?incident=${incident.id}`)}
              className="flex h-[40px] items-center gap-2 bg-[var(--color-accent)] px-3 text-[14px] font-medium text-[var(--color-accent-ink)] hover:bg-[var(--color-accent-strong)]"
            >
              <Search size={16} strokeWidth={1.75} />
              Investigate root cause
            </button>
          </>
        }
      />

      {/* The facts, as one strip. */}
      <dl className="grid grid-cols-2 border border-[var(--color-border)] sm:grid-cols-4">
        {facts.map(([label, value], i) => (
          <div key={label} className={i > 0 ? "border-l border-[var(--color-border)] px-5 py-3.5" : "px-5 py-3.5"}>
            <dt className="text-[13px] text-[var(--color-text-muted)]"># {label}</dt>
            <dd className="mt-1 text-[17px] text-[var(--color-text-primary)]">{value}</dd>
          </div>
        ))}
      </dl>

      {/* NORMAL -> ANOMALY -> DEGRADATION -> FAILURE -> IMPACT, from this
          incident's real severity, impact and workflow status. */}
      <Block
        title="Incident Progression"
        className={isCriticalActive ? "border-l-2 border-l-[var(--color-critical)]" : undefined}
        bodyClassName="px-4 py-4"
      >
        <IncidentStageRail incident={incident} variant="full" />
      </Block>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]">
        <div className="flex min-w-0 flex-col gap-6">
          {/* The automatic analysis: likely cause, evidence, what else was hit, suggested fixes. */}
          <DiagnosisPanel incidentId={incident.id} live={incident.workflowStatus !== "Resolved"} />
          {/* Who's on it, what was tried, and a drafted report. */}
          <IncidentWorkPanel key={incident.id} incident={incident} />
        </div>

        <Block
          title={service ? `Related signals from ${service.name}` : "Related signals"}
          meta={service ? <StatusBadge status={service.status} /> : undefined}
          className="xl:self-start"
        >
          {!service ? (
            <RegionState kind="loading" />
          ) : service.recentActivity.length === 0 ? (
            <RegionState kind="empty">No recent signals from this service.</RegionState>
          ) : (
            <ul className="max-h-[640px] overflow-y-auto">
              {service.recentActivity.map((signal) => (
                <li key={signal.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 border-b border-[var(--color-border)] px-4 py-2.5 last:border-b-0">
                  <StatusDot status={signal.severity} className="mt-1.5" />
                  <div className="min-w-0">
                    <div className="text-[13px] text-[var(--color-text-muted)]">
                      <span className="text-[var(--color-accent)]">{signal.timestamp}</span> {signal.type}
                    </div>
                    <p className="text-[14.5px] text-[var(--color-text-secondary)]">{signal.description}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Block>
      </div>
    </div>
  );
}
