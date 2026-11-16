import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "../ui/Button";
import { Panel } from "../ui/Panel";
import type { Incident } from "../../types/overview";
import type { Service } from "../../types/service";
import { fetchIncidentsForService } from "../../services/incidentsApi";
import { fetchServiceDiagnosis } from "../../services/diagnosisApi";

/**
 * A red strip at the top of a service when it has an open incident that the
 * monitoring engine opened by itself, with the likely cause (a best guess)
 * and a link straight to the full analysis.
 */
export function ServiceIncidentBanner({ service }: { service: Service }) {
  const navigate = useNavigate();
  const [incident, setIncident] = useState<Incident | null>(null);
  const [cause, setCause] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchIncidentsForService(service.id)
      .then(async (list) => {
        if (cancelled) return;
        const open = list.find((i) => i.source === "auto" && i.workflowStatus !== "Resolved") ?? null;
        setIncident(open);
        if (!open) {
          setCause(null);
          return;
        }
        try {
          const d = await fetchServiceDiagnosis(service.id);
          if (!cancelled && d && (d.state === "found" || d.state === "limited") && d.causes.length > 0) {
            setCause(`${d.headline} (${d.causes[0].confidence} confidence, a best guess)`);
          } else if (!cancelled) {
            setCause(null);
          }
        } catch {
          if (!cancelled) setCause(null);
        }
      })
      .catch(() => {
        if (!cancelled) setIncident(null);
      });
    return () => {
      cancelled = true;
    };
    // Reload whenever the backend records a new check (status or last-checked time changes).
  }, [service.id, service.status, service.lastCheckedAt]);

  if (!incident) return null;

  return (
    <Panel rail="critical" className="flex flex-wrap items-center gap-3 px-4 py-3">
      <AlertTriangle size={22} strokeWidth={1.75} className="shrink-0 text-[var(--color-critical-strong)]" />
      <div className="min-w-0 flex-1">
        <div className="text-[16px] font-medium text-[var(--color-text-primary)]">
          Open incident {incident.id}: {incident.title}
        </div>
        <div className="text-[14.5px] text-[var(--color-text-secondary)]">
          Since {incident.startedAt}. {incident.description}
        </div>
        {cause && <div className="mt-0.5 text-[15px] font-medium text-[var(--color-critical-strong)]">{cause}</div>}
      </div>
      <Button size="sm" variant="primary" onClick={() => navigate(`/incidents/${incident.id}`)}>
        See why
      </Button>
    </Panel>
  );
}
