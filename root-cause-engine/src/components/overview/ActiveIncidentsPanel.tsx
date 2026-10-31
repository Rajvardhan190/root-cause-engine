import { Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "../ui/Button";
import { Panel, PanelHeader, PanelBody } from "../ui/Panel";
import { StatusBadge } from "../ui/StatusBadge";
import type { Incident } from "../../types/overview";

interface ActiveIncidentsPanelProps {
  incidents: Incident[];
}

/**
 * Active Incidents: the most important panel on the page during an
 * incident, so it gets full width and its own status rail per row —
 * but stays flat and dense rather than "flashy." Each row's own
 * "Root cause" button is the dashboard's direct on-ramp to the Root
 * Cause Engine — the product's central feature, not just another nav
 * item — so investigating an active incident is never more than one
 * click from here.
 */
export function ActiveIncidentsPanel({ incidents }: ActiveIncidentsPanelProps) {
  const navigate = useNavigate();

  return (
    <Panel>
      <PanelHeader>
        <h2 className="text-[19.5px] font-medium text-[var(--color-text-primary)]">
          Active Incidents
        </h2>
        <span className="font-mono text-[16.5px] text-[var(--color-text-muted)]">
          {incidents.length} open
        </span>
      </PanelHeader>
      <PanelBody className="flex flex-col gap-2 p-3">
        {incidents.map((incident) => (
          <div
            key={incident.id}
            className="status-rail flex flex-col gap-2 rounded-sm border border-[var(--color-border)] bg-[var(--color-bg-raised)] px-3 py-2.5 transition-colors hover:border-[var(--color-border-strong)] hover:bg-[var(--color-bg-overlay)]"
            style={{
              ["--rail-color" as string]: `var(--color-${incident.severity})`,
            }}
          >
            <button
              type="button"
              onClick={() => navigate(`/incidents/${incident.id}`)}
              className="flex flex-col gap-2 text-left"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <StatusBadge status={incident.severity} />
                  <span className="font-mono text-[16.5px] text-[var(--color-text-muted)]">
                    {incident.id}
                  </span>
                </div>
                <span className="font-mono text-[16.5px] text-[var(--color-text-muted)]">
                  {incident.workflowStatus}
                </span>
              </div>

              <p className="text-[19.5px] font-medium text-[var(--color-text-primary)]">
                {incident.title}
              </p>

              <p className="text-[19px] leading-relaxed text-[var(--color-text-secondary)]">
                {incident.description}
              </p>
            </button>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap gap-x-6 gap-y-1 font-mono text-[16.5px] text-[var(--color-text-muted)]">
                <span>
                  Service <span className="text-[var(--color-text-secondary)]">{incident.serviceName}</span>
                </span>
                <span>
                  Started <span className="text-[var(--color-text-secondary)]">{incident.startedAt}</span>
                </span>
                <span>
                  Impact <span className="text-[var(--color-text-secondary)]">{incident.impact}</span>
                </span>
              </div>
              <Button
                size="sm"
                variant="primary"
                onClick={() => navigate(`/root-cause?incident=${incident.id}`)}
              >
                <Search size={18} strokeWidth={1.75} />
                Root cause
              </Button>
            </div>
          </div>
        ))}
      </PanelBody>
    </Panel>
  );
}
