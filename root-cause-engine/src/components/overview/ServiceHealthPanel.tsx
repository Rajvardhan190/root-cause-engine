import { useNavigate } from "react-router-dom";
import { Panel, PanelHeader, PanelBody } from "../ui/Panel";
import { StatusBadge } from "../ui/StatusBadge";
import type { Service } from "../../types/service";

interface ServiceHealthPanelProps {
  services: Service[];
}

function formatLatency(ms: number): string {
  return `${ms.toLocaleString("en-US")} ms`;
}

function formatErrorRate(pct: number): string {
  return `${pct.toFixed(2)}%`;
}

function formatThroughput(rps: number): string {
  return `${rps.toLocaleString("en-US")} req/s`;
}

/**
 * Service Health: a dense, scannable table. Every numeric value renders
 * in mono and is right-aligned so magnitudes are comparable at a glance —
 * this is the layout an SRE actually reads during triage.
 */
export function ServiceHealthPanel({ services }: ServiceHealthPanelProps) {
  const navigate = useNavigate();

  return (
    <Panel className="flex h-full flex-col">
      <PanelHeader>
        <h2 className="text-[19.5px] font-medium text-[var(--color-text-primary)]">
          Service Health
        </h2>
        <span className="font-mono text-[16.5px] text-[var(--color-text-muted)]">
          {services.length} services
        </span>
      </PanelHeader>
      <PanelBody className="p-0">
        <div className="grid grid-cols-[1fr_auto_auto_auto_auto] items-center gap-x-4 px-4 py-1.5 font-mono text-[16px] uppercase tracking-wider text-[var(--color-text-muted)]">
          <span>Service</span>
          <span className="text-right">Status</span>
          <span className="text-right">Latency</span>
          <span className="text-right">Error rate</span>
          <span className="text-right">Req/s</span>
        </div>
        <div className="flex flex-col">
          {services.map((service) => (
            <button
              key={service.id}
              type="button"
              onClick={() => navigate(`/services?service=${service.id}`)}
              className="grid grid-cols-[1fr_auto_auto_auto_auto] items-center gap-x-4 border-t border-[var(--color-border)] px-4 py-2 text-left transition-colors hover:bg-[var(--color-bg-raised)]"
            >
              <span className="truncate font-mono text-[19px] text-[var(--color-text-primary)]">
                {service.name}
              </span>
              <span className="justify-self-end">
                <StatusBadge status={service.status} />
              </span>
              <span className="justify-self-end font-mono text-[18px] text-[var(--color-text-secondary)]">
                {formatLatency(service.latencyMs)}
              </span>
              <span className="justify-self-end font-mono text-[18px] text-[var(--color-text-secondary)]">
                {formatErrorRate(service.errorRatePct)}
              </span>
              <span className="justify-self-end font-mono text-[18px] text-[var(--color-text-secondary)]">
                {formatThroughput(service.requestsPerSec)}
              </span>
            </button>
          ))}
        </div>
      </PanelBody>
    </Panel>
  );
}
