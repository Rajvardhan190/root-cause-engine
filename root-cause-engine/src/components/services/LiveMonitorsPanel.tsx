import { Trash2 } from "lucide-react";
import { Panel, PanelHeader, PanelBody, PanelTitle } from "../ui/Panel";
import { StatusBadge } from "../ui/StatusBadge";
import type { Service } from "../../types/service";
import { deleteService } from "../../services/servicesApi";
import { SERVICE_STATUS_LABEL, formatLatency, formatUptime } from "../../utils/services";
import { AddMonitorWizard } from "./AddMonitorWizard";

interface LiveMonitorsPanelProps {
  services: Service[];
  /** Called after a monitor is added/removed so the page re-fetches. */
  onChanged: () => void;
  /** Called with the new service after it is added, so the page can select it. */
  onCreated?: (service: Service) => void;
}

/**
 * The real-monitoring UI: a guided wizard to add a website, a database/server
 * port, or your own app, plus the list of what you added with its live numbers.
 * Monitored items are just regular services, so they also appear in the normal
 * grid/list below — this panel is the place to add/remove them.
 */
export function LiveMonitorsPanel({ services, onChanged, onCreated }: LiveMonitorsPanelProps) {
  // Only the things the user added here — not the built-in demo services
  // (Authentication Service / Database are live too, but they live in the main
  // list below, not in this add/remove panel).
  // Parts of a project are shown on their project card, not repeated here.
  const monitors = services.filter((s) => s.monitored && !s.builtin && !s.project);

  async function handleRemove(id: string) {
    try {
      await deleteService(id);
      onChanged();
    } catch {
      // A failed delete just leaves the row; the next refresh reconciles it.
    }
  }

  return (
    <Panel className="flex flex-col">
      <PanelHeader>
        <PanelTitle>Live monitors</PanelTitle>
        <span className="font-mono text-[14.5px] text-[var(--color-text-muted)]">
          real data, updates live
        </span>
      </PanelHeader>
      <PanelBody className="flex flex-col gap-4">
        <AddMonitorWizard onChanged={onChanged} onCreated={onCreated} />

        {monitors.length === 0 ? (
          <p className="text-[15px] text-[var(--color-text-muted)]">
            Nothing added yet. Use the steps above to connect a website, a database or server, or your own
            app. It then shows real response times and whether it&rsquo;s up.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-[var(--color-border)]">
            {monitors.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-3 py-2.5">
                <StatusBadge
                  status={m.status}
                  label={SERVICE_STATUS_LABEL[m.status]}
                  pulse={m.status === "critical"}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 truncate text-[16px] font-medium text-[var(--color-text-primary)]">
                    {m.name}
                    {m.paused && (
                      <span className="rounded-xs border border-[var(--color-warning)] px-1.5 py-0.5 label-caps text-[var(--color-warning-strong)]">
                        Paused
                      </span>
                    )}
                  </div>
                  <div className="truncate text-[14px] text-[var(--color-text-muted)]">
                    {m.healthCheckUrl ?? "Reports via API key"}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-4 data-mono text-[14.5px] text-[var(--color-text-secondary)]">
                  <span title="Response time">{formatLatency(m.latencyMs)}</span>
                  <span title="Uptime observed">{formatUptime(m.uptimePct30d)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemove(m.id)}
                  aria-label={`Remove ${m.name}`}
                  className="shrink-0 rounded-sm p-1.5 text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-bg-raised)] hover:text-[var(--color-critical-strong)]"
                >
                  <Trash2 size={18} strokeWidth={1.75} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </PanelBody>
    </Panel>
  );
}
