import { useCallback, useEffect, useState } from "react";
import { X } from "lucide-react";
import { Button } from "../ui/Button";
import { Panel, PanelBody, PanelHeader, PanelTitle } from "../ui/Panel";
import { StatusDot } from "../ui/StatusDot";
import type { Service, ServiceLink } from "../../types/service";
import { SERVICE_ROLE_LABEL } from "../../types/service";
import { addServiceLink, fetchServiceLinks, removeServiceLink } from "../../services/serviceLinksApi";
import { ChainDiagram } from "./ChainDiagram";

interface ConnectionsPanelProps {
  service: Service;
  /** Every service, to name the other end of each link and to offer choices. */
  services: Service[];
  /** Selects another service (clicking a box in the chain picture). */
  onSelect?: (id: string) => void;
}

const SELECT_CLASS =
  "rounded-sm border border-[var(--color-border-strong)] bg-[var(--color-bg-raised)] px-2.5 py-1.5 text-[15.5px] text-[var(--color-text-primary)] focus:border-[var(--color-accent)] focus:outline-none";

/**
 * The real "depends on" chain for the selected service: what it depends on
 * (below it) and what depends on it (above it). When something fails, this
 * chain is how the engine will tell a cause from a symptom. Links are created
 * automatically by "I have a website / an app", and can be changed here.
 * Render with `key={service.id}` so the form resets on selection change.
 */
export function ConnectionsPanel({ service, services, onSelect }: ConnectionsPanelProps) {
  const [links, setLinks] = useState<ServiceLink[]>([]);
  const [addTo, setAddTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    fetchServiceLinks()
      .then(setLinks)
      .catch(() => {
        // The panel is secondary; a failed load just leaves the previous list.
      });
  }, []);

  // Reload on mount and whenever the page refreshes its service list.
  useEffect(() => {
    load();
  }, [load, services]);

  const byId = new Map(services.map((s) => [s.id, s]));
  const dependsOn = links.filter((l) => l.from === service.id);
  const usedBy = links.filter((l) => l.to === service.id);

  const candidates = services.filter(
    (s) => s.id !== service.id && s.monitored && !dependsOn.some((l) => l.to === s.id),
  );

  async function run(action: () => Promise<unknown>) {
    setError(null);
    setBusy(true);
    try {
      await action();
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  function renderRow(otherId: string, link: ServiceLink) {
    const other = byId.get(otherId);
    return (
      <li key={`${link.from}>${link.to}`} className="flex items-center gap-2 py-1.5">
        <StatusDot status={other?.monitored ? other.status : "unknown"} />
        <span className="min-w-0 flex-1 truncate text-[15.5px] text-[var(--color-text-secondary)]">
          {other?.name ?? otherId}
          {other?.role && (
            <span className="ml-2 text-[13.5px] text-[var(--color-text-muted)]">{SERVICE_ROLE_LABEL[other.role]}</span>
          )}
        </span>
        <button
          type="button"
          disabled={busy}
          onClick={() => void run(() => removeServiceLink(link.from, link.to))}
          aria-label={`Remove connection with ${other?.name ?? otherId}`}
          className="rounded-sm p-1 text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-bg-raised)] hover:text-[var(--color-critical-strong)]"
        >
          <X size={16} strokeWidth={1.75} />
        </button>
      </li>
    );
  }

  return (
    <Panel className="flex flex-col">
      <PanelHeader>
        <PanelTitle>Connections</PanelTitle>
        <span className="font-mono text-[14.5px] text-[var(--color-text-muted)]">
          {service.project ? `part of ${service.project}` : "who depends on whom"}
        </span>
      </PanelHeader>

      <PanelBody className="flex flex-col gap-4">
        {service.project && (
          <ChainDiagram
            parts={services.filter((s) => s.project === service.project)}
            links={links}
            selectedId={service.id}
            onSelect={onSelect}
          />
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <h3 className="label-caps mb-1 text-[var(--color-text-muted)]">{service.name} depends on</h3>
            {dependsOn.length === 0 ? (
              <p className="text-[14.5px] text-[var(--color-text-muted)]">Nothing yet.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-[var(--color-border)]">
                {dependsOn.map((l) => renderRow(l.to, l))}
              </ul>
            )}
          </div>
          <div>
            <h3 className="label-caps mb-1 text-[var(--color-text-muted)]">Depends on {service.name}</h3>
            {usedBy.length === 0 ? (
              <p className="text-[14.5px] text-[var(--color-text-muted)]">Nothing yet.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-[var(--color-border)]">
                {usedBy.map((l) => renderRow(l.from, l))}
              </ul>
            )}
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (addTo) void run(() => addServiceLink(service.id, addTo)).then(() => setAddTo(""));
          }}
          className="flex flex-wrap items-center gap-2"
        >
          <span className="text-[14.5px] text-[var(--color-text-muted)]">{service.name} depends on</span>
          <select className={SELECT_CLASS} value={addTo} onChange={(e) => setAddTo(e.target.value)}>
            <option value="">Choose a service…</option>
            {candidates.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <Button type="submit" size="sm" variant="secondary" disabled={busy || !addTo}>
            Add connection
          </Button>
        </form>

        {error && (
          <p className="rounded-sm border border-[var(--color-critical)]/40 bg-[var(--color-critical-muted)] px-3 py-2 text-[15px] text-[var(--color-critical-strong)]">
            {error}
          </p>
        )}
      </PanelBody>
    </Panel>
  );
}
