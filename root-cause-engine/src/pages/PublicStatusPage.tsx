import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { StatusBadge } from "../components/ui/StatusBadge";
import { Panel, PanelBody, PanelHeader, PanelTitle } from "../components/ui/Panel";
import { fetchPublicStatus, type PublicStatus } from "../services/statusPagesApi";

const HEADLINE: Record<string, { text: string; sub: string }> = {
  healthy: { text: "All systems operational", sub: "Everything is working normally." },
  warning: { text: "Some systems are slow", sub: "A part of the service is running slower than normal." },
  critical: { text: "Some systems are down", sub: "We know about the problem and are looking into it." },
  unknown: { text: "Waiting for data", sub: "Status will appear once checks have run." },
};

const PART_LABEL: Record<string, string> = {
  healthy: "Operational",
  warning: "Degraded",
  critical: "Down",
  unknown: "No data",
};

/**
 * The public status page: anyone with the link can open it, no login. It shows
 * whether the project is up, each part's status and 30-day uptime, and the
 * incidents of the last 30 days. It never shows addresses or any private detail.
 */
export function PublicStatusPage() {
  const { slug = "" } = useParams();
  const [data, setData] = useState<PublicStatus | null>(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState(false);

  const load = useCallback(() => {
    fetchPublicStatus(slug)
      .then((result) => {
        if (result) {
          setData(result);
          setMissing(false);
        } else {
          setMissing(true);
        }
        setError(false);
      })
      .catch(() => setError(true));
  }, [slug]);

  useEffect(() => {
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    document.title = data ? `${data.project} status` : "Status";
  }, [data]);

  if (missing) {
    return (
      <div className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center gap-2 px-5 text-center">
        <h1 className="text-[28px] font-semibold text-[var(--color-text-primary)]">Status page not found</h1>
        <p className="text-[19px] text-[var(--color-text-secondary)]">
          This page doesn&rsquo;t exist, or its owner has switched it off.
        </p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="font-mono text-[19px] text-[var(--color-text-muted)]">
          {error ? "Could not load the status. Retrying…" : "Loading…"}
        </p>
      </div>
    );
  }

  const headline = HEADLINE[data.overall] ?? HEADLINE.unknown;

  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col gap-5 px-5 py-10 sm:px-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-[44px] font-medium leading-[1.05] tracking-[-0.03em] text-[var(--color-text-primary)]">
          {data.project} <span className="text-[var(--color-text-muted)]">status</span>
        </h1>
      </header>

      <Panel rail={data.overall} className="flex flex-col gap-1 px-5 py-4">
        <div className="text-[24px] font-medium text-[var(--color-text-primary)]">{headline.text}</div>
        <div className="text-[18px] text-[var(--color-text-secondary)]">{headline.sub}</div>
      </Panel>

      <Panel>
        <PanelHeader>
          <PanelTitle>Parts</PanelTitle>
        </PanelHeader>
        <ul className="flex flex-col divide-y divide-[var(--color-border)]">
          {data.parts.map((part) => (
            <li key={part.name} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className="flex-1 text-[20px] text-[var(--color-text-primary)]">{part.name}</span>
              {part.status !== "unknown" && (
                <span className="font-mono text-[16.5px] text-[var(--color-text-muted)]">
                  {part.uptimePct30d.toFixed(2)}% uptime
                </span>
              )}
              <StatusBadge status={part.status} label={PART_LABEL[part.status] ?? part.status} pulse={part.status === "critical"} />
            </li>
          ))}
        </ul>
      </Panel>

      <Panel>
        <PanelHeader>
          <PanelTitle>Incidents, last 30 days</PanelTitle>
        </PanelHeader>
        <PanelBody>
          {data.incidents.length === 0 ? (
            <p className="text-[18px] text-[var(--color-text-muted)]">No incidents in the last 30 days.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-[var(--color-border)]">
              {data.incidents.map((incident, i) => (
                <li key={`${incident.startedAt}-${i}`} className="flex flex-col gap-0.5 py-2.5">
                  <div className="flex flex-wrap items-center gap-2 text-[19px] text-[var(--color-text-primary)]">
                    {incident.title}
                    <span
                      className={
                        incident.status === "Ongoing"
                          ? "rounded-xs border border-[var(--color-critical)] px-1.5 py-0.5 label-caps text-[var(--color-critical-strong)]"
                          : "rounded-xs border border-[var(--color-border-strong)] px-1.5 py-0.5 label-caps text-[var(--color-text-muted)]"
                      }
                    >
                      {incident.status}
                    </span>
                  </div>
                  <div className="font-mono text-[15.5px] text-[var(--color-text-muted)]">
                    Started {new Date(incident.startedAt).toLocaleString()}
                    {incident.resolvedAt && ` · resolved ${new Date(incident.resolvedAt).toLocaleString()}`}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </PanelBody>
      </Panel>

      <footer className="mt-auto pt-4 text-center text-[15px] text-[var(--color-text-muted)]">
        Updated {new Date(data.updatedAt).toLocaleTimeString()} · refreshes by itself · Powered by Root Cause Engine
      </footer>
    </div>
  );
}
