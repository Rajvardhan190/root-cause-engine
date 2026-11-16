import { ArrowRight } from "lucide-react";
import { Button } from "../ui/Button";
import { Panel, PanelBody } from "../ui/Panel";
import { StatusBadge } from "../ui/StatusBadge";
import type { Service } from "../../types/service";
import { SERVICE_STATUS_PLAIN, formatRelativeIncident, serviceStatusLabel } from "../../utils/services";

interface SimpleServiceDetailProps {
  service: Service | null;
  /** Switches the page to the full "Detailed" view, still focused on
   *  this same service — the escape hatch for anyone who outgrows the
   *  simplified summary. */
  onShowDetailed: () => void;
}

/**
 * Beginner-friendly stand-in for ServiceDetailPanel: just the plain
 * status sentence, the service's own description, and when it last had
 * a problem — no stat grid, no dependency focus map, no action buttons
 * for Logs/Traces/Metrics. "See technical details" is the one way out,
 * so nothing here is a dead end.
 */
export function SimpleServiceDetail({ service, onShowDetailed }: SimpleServiceDetailProps) {
  if (!service) {
    return (
      <Panel className="flex h-full min-h-[240px] items-center justify-center">
        <p className="text-[16px] text-[var(--color-text-muted)]">
          Select a service above to see how it's doing.
        </p>
      </Panel>
    );
  }

  return (
    <Panel rail={service.status} className="flex flex-col">
      <PanelBody className="flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-[17px] font-medium text-[var(--color-text-primary)]">{service.name}</h2>
            <p className="mt-0.5 text-[16px] text-[var(--color-text-secondary)]">{service.description}</p>
          </div>
          <StatusBadge
            status={service.monitored ? service.status : "unknown"}
            label={serviceStatusLabel(service)}
            pulse={service.monitored && service.status === "critical"}
          />
        </div>

        <p className="text-[16px] text-[var(--color-text-primary)]">
          {service.monitored
            ? SERVICE_STATUS_PLAIN[service.status]
            : "Nothing is connected to this service yet. Use the Monitoring and Connect your app sections below to connect a website, a server or your own app."}
        </p>

        {service.monitored && (
          <p className="text-[15px] text-[var(--color-text-muted)]">
            Last problem: <span className="text-[var(--color-text-secondary)]">{formatRelativeIncident(service.lastIncidentAt)}</span>
          </p>
        )}

        <div>
          <Button size="sm" variant="secondary" onClick={onShowDetailed}>
            See technical details
            <ArrowRight size={18} strokeWidth={1.75} />
          </Button>
        </div>
      </PanelBody>
    </Panel>
  );
}
