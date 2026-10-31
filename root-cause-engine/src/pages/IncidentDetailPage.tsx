import { ArrowLeft, Gauge, Search } from "lucide-react";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { DiagnosisPanel } from "../components/diagnosis/DiagnosisPanel";
import { IncidentStageRail } from "../components/incidents/IncidentStageRail";
import { IncidentWorkPanel } from "../components/incidents/IncidentWorkPanel";
import { SPRING_SOFT } from "../lib/motion";
import { Button } from "../components/ui/Button";
import { Disclosure } from "../components/ui/Disclosure";
import { Panel, PanelBody, PanelHeader, PanelTitle } from "../components/ui/Panel";
import { StatusBadge } from "../components/ui/StatusBadge";
import { StatusDot } from "../components/ui/StatusDot";
import { useIncident } from "../hooks/useIncident";
import { fetchServiceById } from "../services/servicesApi";
import type { Service } from "../types/service";

/**
 * Single incident detail: full description, affected service, and the
 * two investigation entry points this whole phase is building toward —
 * jump to the affected service's live health, or open the Root Cause
 * workspace pre-loaded with this incident.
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

  if (loading) {
    return (
      <Panel className="flex min-h-[50vh] items-center justify-center">
        <p className="font-mono text-[19px] text-[var(--color-text-muted)]">
          Loading incident&hellip;
        </p>
      </Panel>
    );
  }

  if (error || notFound || !incident) {
    return (
      <Panel
        rail="critical"
        className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-center"
      >
        <p className="text-[19.5px] font-medium text-[var(--color-text-primary)]">
          {error ?? "Incident not found"}
        </p>
        <Button size="sm" variant="secondary" onClick={() => navigate("/incidents")}>
          <ArrowLeft size={20} strokeWidth={1.75} />
          Back to Incidents
        </Button>
      </Panel>
    );
  }

  const isCriticalActive = incident.severity === "critical" && incident.workflowStatus !== "Resolved";

  return (
    <div className="flex flex-col gap-4">
      <button
        type="button"
        onClick={() => navigate("/incidents")}
        className="flex w-fit items-center gap-1.5 text-[18px] text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"
      >
        <ArrowLeft size={20} strokeWidth={1.75} />
        Back to Incidents
      </button>

      {/* The spring entrance here (rather than a flat fade) is the page's
          "transition into an investigation experience" beat — selecting an
          incident should feel like dropping into its file, not swapping a
          div. */}
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={SPRING_SOFT}
      >
        <Panel
          rail={incident.severity}
          className={isCriticalActive ? "glow-active" : undefined}
          style={isCriticalActive ? ({ "--glow-color": "rgb(255 0 60 / 14%)" } as never) : undefined}
        >
          <PanelHeader className="flex-col items-start gap-2 sm:flex-row sm:items-center">
            <div>
              <span className="label-caps text-[var(--color-text-muted)]">What's wrong?</span>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <h2 className="text-[22.5px] font-medium text-[var(--color-text-primary)]">
                  {incident.title}
                </h2>
                <span className="font-mono text-[16.5px] text-[var(--color-text-muted)]">
                  {incident.id}
                </span>
              </div>
              <p className="mt-1 max-w-2xl text-[19px] leading-relaxed text-[var(--color-text-secondary)]">
                {incident.description}
              </p>
            </div>
            <StatusBadge status={incident.severity} pulse={isCriticalActive} />
          </PanelHeader>

          <div className="grid grid-cols-2 divide-x divide-y divide-[var(--color-border)] border-b border-[var(--color-border)] sm:grid-cols-4 sm:divide-y-0">
            <DetailStat label="Service" value={incident.serviceName} />
            <DetailStat label="Workflow" value={incident.workflowStatus} />
            <DetailStat label="Impact" value={incident.impact} />
            <DetailStat label="Started" value={incident.startedAt} />
          </div>

          {/* The brief's NORMAL -> ANOMALY -> DEGRADATION -> FAILURE -> IMPACT
              spectrum, positioned from this incident's real severity/impact/
              workflowStatus — see IncidentStageRail for the mapping. */}
          <div className="border-b border-[var(--color-border)] px-4 py-3.5">
            <PanelTitle className="mb-2.5">Incident Progression</PanelTitle>
            <IncidentStageRail incident={incident} variant="full" />
          </div>

          <PanelBody className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => navigate(`/services?service=${incident.serviceId}`)}
            >
              <Gauge size={20} strokeWidth={1.75} />
              View {incident.serviceName}
            </Button>
            <Button
              size="sm"
              variant="primary"
              onClick={() => navigate(`/root-cause?incident=${incident.id}`)}
            >
              <Search size={20} strokeWidth={1.75} />
              Investigate root cause
            </Button>
          </PanelBody>
        </Panel>
      </motion.div>

      {/* The automatic analysis: likely cause, evidence, what else was hit, suggested fixes. */}
      <DiagnosisPanel incidentId={incident.id} live={incident.workflowStatus !== "Resolved"} />

      {/* Who's on it, what was tried, and a drafted report. */}
      <IncidentWorkPanel key={incident.id} incident={incident} />

      {service && (
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...SPRING_SOFT, delay: 0.08 }}
        >
          {/* Technical evidence — collapsed by default (progressive
              disclosure) rather than always rendered, so this page leads
              with "what's wrong" above and only offers the raw signal feed
              to whoever chooses to open it. */}
          <Disclosure
            title={`Related signals from ${service.name}`}
            description="System Signals / recent telemetry from this service"
            meta={<StatusBadge status={service.status} />}
          >
            {service.recentActivity.length === 0 ? (
              <p className="text-[19px] text-[var(--color-text-muted)]">
                No recent signals from this service.
              </p>
            ) : (
              <div className="-mx-4 -my-4 flex flex-col gap-0">
                {service.recentActivity.map((signal) => (
                  <div
                    key={signal.id}
                    className="flex items-start gap-3 border-t border-[var(--color-border)] px-4 py-2.5 first:border-t-0"
                  >
                    <StatusDot status={signal.severity} className="mt-1.5" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span className="font-mono text-[16.5px] text-[var(--color-text-muted)]">
                          {signal.timestamp}
                        </span>
                        <span className="font-mono text-[16px] uppercase tracking-wide text-[var(--color-text-muted)]">
                          {signal.type}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[19px] text-[var(--color-text-secondary)]">
                        {signal.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Disclosure>
        </motion.div>
      )}
    </div>
  );
}

function DetailStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 px-4 py-3">
      <span className="font-mono text-[16px] uppercase tracking-wider text-[var(--color-text-muted)]">
        {label}
      </span>
      <span className="font-mono text-[19.5px] font-medium text-[var(--color-text-primary)]">
        {value}
      </span>
    </div>
  );
}
