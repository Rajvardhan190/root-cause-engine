import { useState } from "react";
import { Copy, ExternalLink, Globe, Plus, RefreshCw } from "lucide-react";
import { Button } from "../ui/Button";
import { Panel, PanelBody, PanelHeader, PanelTitle } from "../ui/Panel";
import { StatusBadge } from "../ui/StatusBadge";
import type { Service, ServiceLink } from "../../types/service";
import { SERVICE_ROLE_LABEL } from "../../types/service";
import { addProjectPart, type ProjectPartInput } from "../../services/projectsApi";
import { newStatusPageLink, setStatusPageEnabled, statusPageUrl, type StatusPageSetting } from "../../services/statusPagesApi";
import type { Status } from "../../types/status";
import { useProjectCauses } from "../../hooks/useProjectCauses";
import { ChainDiagram } from "./ChainDiagram";
import { DB_PRESETS } from "./dbPresets";

interface ProjectsPanelProps {
  services: Service[];
  links: ServiceLink[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Called after a part is added so the page re-fetches. */
  onChanged: () => void;
  /** Each project's public status page setting. */
  pages: StatusPageSetting[];
  /** Called after a status page is switched on or off. */
  onPagesChanged: () => void;
}

const INPUT_CLASS =
  "w-full rounded-sm border border-[var(--color-border-strong)] bg-[var(--color-bg-raised)] px-2.5 py-1.5 text-[18px] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:border-[var(--color-accent)] focus:outline-none";

type AddRole = "frontend" | "backend" | "server" | "database";

const ROLE_LABEL: Record<AddRole, string> = {
  frontend: "Website",
  backend: "Backend",
  server: "Server",
  database: "Database",
};

function overallStatus(parts: Service[]): Status {
  const connected = parts.filter((p) => p.monitored);
  if (connected.some((p) => p.status === "critical")) return "critical";
  if (connected.some((p) => p.status === "warning")) return "warning";
  if (connected.some((p) => p.status === "healthy")) return "healthy";
  return "unknown";
}

const OVERALL_LABEL: Record<string, string> = {
  critical: "Down",
  warning: "Degraded",
  healthy: "Healthy",
  unknown: "Waiting for data",
};

/** Inline form to add one more part to a project. */
function AddPartForm({
  project,
  parts,
  onAdded,
  onCancel,
}: {
  project: string;
  parts: Service[];
  onAdded: () => void;
  onCancel: () => void;
}) {
  const roles = new Set(parts.map((p) => p.role));
  const hasTop = roles.has("frontend") || roles.has("app");
  const available = (["frontend", "backend", "server", "database"] as AddRole[]).filter(
    (r) => !roles.has(r) && !(r === "frontend" && hasTop),
  );

  const [role, setRole] = useState<AddRole | "">(available[0] ?? "");
  const [address, setAddress] = useState("");
  const [dbPreset, setDbPreset] = useState(DB_PRESETS[0].label);
  const [dbHost, setDbHost] = useState("");
  const [dbPort, setDbPort] = useState(DB_PRESETS[0].port);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (available.length === 0) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-sm border border-[var(--color-border)] px-3 py-2">
        <p className="text-[16.5px] text-[var(--color-text-muted)]">This project already has every part.</p>
        <Button size="sm" variant="secondary" onClick={onCancel}>
          Close
        </Button>
      </div>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!role) return;
    setError(null);
    setBusy(true);
    try {
      const input: ProjectPartInput =
        role === "database"
          ? { role, dbHost: dbHost.trim(), dbPort: dbPort.trim(), dbType: dbPreset }
          : { role, address: address.trim() };
      await addProjectPart(project, input);
      onAdded();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-sm border border-[var(--color-border)] p-3">
      <div className="flex flex-wrap gap-3">
        <label className="flex flex-col gap-1 sm:w-44">
          <span className="label-caps text-[var(--color-text-muted)]">Part to add</span>
          <select className={INPUT_CLASS} value={role} onChange={(e) => setRole(e.target.value as AddRole)}>
            {available.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABEL[r]}
              </option>
            ))}
          </select>
        </label>

        {role === "database" ? (
          <>
            <label className="flex flex-col gap-1 sm:w-48">
              <span className="label-caps text-[var(--color-text-muted)]">Type</span>
              <select
                className={INPUT_CLASS}
                value={dbPreset}
                onChange={(e) => {
                  setDbPreset(e.target.value);
                  const preset = DB_PRESETS.find((p) => p.label === e.target.value);
                  if (preset) setDbPort(preset.port);
                }}
              >
                {DB_PRESETS.map((p) => (
                  <option key={p.label} value={p.label}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex min-w-[160px] flex-1 flex-col gap-1">
              <span className="label-caps text-[var(--color-text-muted)]">Host</span>
              <input className={INPUT_CLASS} value={dbHost} onChange={(e) => setDbHost(e.target.value)} placeholder="db.myshop.com" required />
            </label>
            <label className="flex flex-col gap-1 sm:w-28">
              <span className="label-caps text-[var(--color-text-muted)]">Port</span>
              <input
                className={INPUT_CLASS}
                value={dbPort}
                onChange={(e) => setDbPort(e.target.value.replace(/\D/g, ""))}
                inputMode="numeric"
                required
              />
            </label>
          </>
        ) : (
          <label className="flex min-w-[200px] flex-1 flex-col gap-1">
            <span className="label-caps text-[var(--color-text-muted)]">
              {role === "server" ? "Address and port" : "Web address"}
            </span>
            <input
              className={INPUT_CLASS}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={role === "server" ? "45.12.9.3:22" : role === "backend" ? "api.myshop.com/health" : "myshop.com"}
              required
            />
          </label>
        )}
      </div>

      {error && (
        <p className="rounded-sm border border-[var(--color-critical)]/40 bg-[var(--color-critical-muted)] px-3 py-2 text-[16.5px] text-[var(--color-critical-strong)]">
          {error}
        </p>
      )}

      <div className="flex gap-2">
        <Button type="submit" size="sm" variant="primary" disabled={busy || !role}>
          {busy ? "Adding…" : "Add part"}
        </Button>
        <Button type="button" size="sm" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/**
 * One card per project (a website or app setup): its overall status, the chain
 * drawn as boxes, and a way to add another part later. Clicking a box selects
 * that service below for its details.
 */
export function ProjectsPanel({ services, links, selectedId, onSelect, onChanged, pages, onPagesChanged }: ProjectsPanelProps) {
  const causes = useProjectCauses(services);
  const [adding, setAdding] = useState<string | null>(null);
  const [pageBusy, setPageBusy] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  async function togglePage(project: string, enabled: boolean) {
    setPageBusy(project);
    setPageError(null);
    try {
      await setStatusPageEnabled(project, enabled);
      onPagesChanged();
    } catch (err) {
      setPageError(err instanceof Error ? err.message : "Could not change the status page.");
    } finally {
      setPageBusy(null);
    }
  }

  /** A fresh random link for the page; the old link stops working. */
  async function renewLink(project: string) {
    if (!window.confirm(`Give the ${project} status page a new link? Anyone using the old link will no longer be able to open it.`)) return;
    setPageBusy(project);
    setPageError(null);
    try {
      await newStatusPageLink(project);
      onPagesChanged();
    } catch (err) {
      setPageError(err instanceof Error ? err.message : "Could not make a new link.");
    } finally {
      setPageBusy(null);
    }
  }

  async function copyLink(project: string, url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(project);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      // Clipboard can be blocked; the link is selectable on screen.
    }
  }

  const groups = new Map<string, Service[]>();
  for (const s of services) {
    if (s.project) {
      const list = groups.get(s.project) ?? [];
      list.push(s);
      groups.set(s.project, list);
    }
  }
  if (groups.size === 0) return null;

  return (
    <div className="flex flex-col gap-4">
      {[...groups.entries()].map(([name, parts]) => {
        const status = overallStatus(parts);
        return (
          <Panel key={name} rail={status}>
            <PanelHeader>
              <div className="flex items-center gap-3">
                <PanelTitle>{name}</PanelTitle>
                <StatusBadge status={status} label={OVERALL_LABEL[status] ?? status} pulse={status === "critical"} />
              </div>
              <span className="font-mono text-[15.5px] text-[var(--color-text-muted)]">
                {parts.map((p) => (p.role ? SERVICE_ROLE_LABEL[p.role] : p.name)).join(" · ")}
              </span>
            </PanelHeader>
            <PanelBody className="flex flex-col gap-3">
              {causes.get(name) && (
                <p className="rounded-sm border border-[var(--color-critical)]/50 bg-[var(--color-critical-muted)] px-3 py-2 text-[18px] text-[var(--color-critical-strong)]">
                  {causes.get(name)!.headline}
                  {causes.get(name)!.confidence ? ` · ${causes.get(name)!.confidence} confidence` : ""}. Open the
                  incident for the evidence and suggested fixes.
                </p>
              )}
              <ChainDiagram
                parts={parts}
                links={links}
                selectedId={selectedId}
                onSelect={onSelect}
                causeIds={causes.get(name)?.causeIds}
              />

              {adding === name ? (
                <AddPartForm
                  project={name}
                  parts={parts}
                  onCancel={() => setAdding(null)}
                  onAdded={() => {
                    setAdding(null);
                    onChanged();
                  }}
                />
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <Button size="sm" variant="secondary" onClick={() => setAdding(name)}>
                    <Plus size={18} strokeWidth={1.75} />
                    Add a part
                  </Button>
                  {!pages.some((p) => p.project === name && p.enabled) && (
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={pageBusy === name}
                      onClick={() => void togglePage(name, true)}
                    >
                      <Globe size={18} strokeWidth={1.75} />
                      Turn on public status page
                    </Button>
                  )}
                </div>
              )}

              {(() => {
                const page = pages.find((p) => p.project === name && p.enabled);
                if (!page) return null;
                const url = statusPageUrl(page.slug);
                return (
                  <div className="flex flex-col gap-2 rounded-sm border border-[var(--color-border)] p-3">
                    <p className="text-[16.5px] text-[var(--color-text-secondary)]">
                      Public status page is <strong className="text-[var(--color-healthy-strong)]">on</strong>. Anyone with
                      this link can see whether {name} is up. It shows no addresses or private details.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="min-w-0 flex-1 break-all rounded-xs bg-[var(--color-bg-raised)] px-2 py-1.5 font-mono text-[15.5px] text-[var(--color-text-primary)]">
                        {url}
                      </code>
                      <Button size="sm" variant="secondary" onClick={() => void copyLink(name, url)}>
                        <Copy size={16} strokeWidth={1.75} />
                        {copied === name ? "Copied" : "Copy"}
                      </Button>
                      <a
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-[var(--color-border-strong)] px-3 text-[17px] text-[var(--color-text-primary)] hover:border-[var(--color-accent)]"
                      >
                        <ExternalLink size={16} strokeWidth={1.75} />
                        Open
                      </a>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={pageBusy === name}
                        onClick={() => void togglePage(name, false)}
                      >
                        Turn off
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={pageBusy === name}
                        onClick={() => void renewLink(name)}
                        title="Make a new link and stop the old one working"
                      >
                        <RefreshCw size={16} strokeWidth={1.75} />
                        New link
                      </Button>
                    </div>
                  </div>
                );
              })()}

              {pageError && (
                <p className="rounded-sm border border-[var(--color-critical)]/40 bg-[var(--color-critical-muted)] px-3 py-2 text-[16.5px] text-[var(--color-critical-strong)]">
                  {pageError}
                </p>
              )}
            </PanelBody>
          </Panel>
        );
      })}
    </div>
  );
}
