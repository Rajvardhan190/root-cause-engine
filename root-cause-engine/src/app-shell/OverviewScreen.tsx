import {
  Activity,
  ArrowRight,
  Gauge,
  GitBranch,
  ScrollText,
  Search,
  Siren,
  Waypoints,
} from "lucide-react";
import { useState } from "react";
import type { ComponentType } from "react";
import { Link } from "react-router-dom";
import { SystemAwakening } from "../components/home/SystemAwakening";
import { StatusBadge } from "../components/ui/StatusBadge";
import { StatusDot } from "../components/ui/StatusDot";
import { useAllDependencies } from "../hooks/useAllDependencies";
import { useIncidents } from "../hooks/useIncidents";
import { useMetrics } from "../hooks/useMetrics";
import { useServices } from "../hooks/useServices";
import { useSignals } from "../hooks/useSignals";
import type { Status } from "../types/status";
import { cn } from "../utils/cn";
import { OVERALL_STATUS_LABEL, summarizeServices } from "../utils/overview";

const STATUS_COLOR: Record<Status, string> = {
  healthy: "var(--color-healthy)",
  warning: "var(--color-warning)",
  critical: "var(--color-critical)",
  info: "var(--color-info)",
  unknown: "var(--color-unknown)",
};

const ACTIONS: {
  icon: ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
  title: string;
  description: string;
  to: string;
}[] = [
  {
    icon: Search,
    title: "Investigate an Incident",
    description: "A guided, step-by-step walkthrough that finds and explains the likely root cause of an incident.",
    to: "/root-cause",
  },
  { icon: Gauge, title: "Check Service Health", description: "See the status, uptime, and latency of every service at a glance.", to: "/services" },
  { icon: Siren, title: "View Incidents", description: "Browse every past and active incident, with filters to find what you need.", to: "/incidents" },
  {
    icon: Activity,
    title: "Explore Metrics",
    description: "System resource usage and per-service latency, error rate, and throughput trends.",
    to: "/metrics",
  },
  { icon: ScrollText, title: "Explore Logs", description: "Search the raw structured log stream across every service.", to: "/logs" },
  { icon: GitBranch, title: "Explore Traces", description: "Follow a request across services as a span-by-span waterfall.", to: "/traces" },
  { icon: Waypoints, title: "Explore Dependencies", description: "See what each service depends on, and what depends on it.", to: "/dependencies" },
];

/** A panel with a header line; the app's one container recipe. */
function Block({ title, meta, children, className }: { title: string; meta?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("flex min-w-0 flex-col border border-[var(--color-border)] bg-[var(--color-bg-surface)]", className)}>
      <header className="flex items-center justify-between gap-3 border-b border-[var(--color-border-strong)] px-4 py-2.5">
        <h2 className="text-[15px] font-medium text-[var(--color-text-primary)] [font-stretch:inherit]">{title}</h2>
        {meta && <span className="text-[13px] text-[var(--color-text-muted)]">{meta}</span>}
      </header>
      {children}
    </section>
  );
}

/**
 * Overview, rebuilt as a console: the verdict as the screen's one line set
 * large, the readings beneath it as a tool would print them, then the open
 * incidents and the live signal log side by side, the service board, the
 * quick actions as a command list, and the animated network story on demand.
 */
export function OverviewScreen() {
  const { services, loading: servicesLoading } = useServices();
  const { incidents, loading: incidentsLoading } = useIncidents();
  const { edges } = useAllDependencies();
  const { signals, loading: signalsLoading } = useSignals(12);
  const { system } = useMetrics(null);
  const [showStory, setShowStory] = useState(false);

  const summary = summarizeServices(services);
  const open = incidents.filter((i) => i.workflowStatus !== "Resolved");
  const verdict =
    summary.overall === "critical"
      ? "Critical problem detected"
      : summary.overall === "warning"
        ? "Something needs attention"
        : "All systems healthy";

  const readings: { label: string; value: string; color?: string }[] = [
    { label: "active problems", value: String(open.length), color: open.length > 0 ? "var(--color-critical)" : undefined },
    { label: "services", value: String(services.length) },
  ];
  if (system) {
    for (const key of ["cpu", "memory", "network"] as const) {
      const m = system[key];
      readings.push({
        label: m.label.toLowerCase(),
        value: `${Math.round(m.current * 10) / 10}${m.unit}`,
        color: STATUS_COLOR[m.status],
      });
    }
  }

  return (
    <div className="flex flex-col">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* ---- The verdict ---- */}
        <section className="flex flex-col gap-4 border border-[var(--color-border-strong)] bg-[var(--color-bg-surface)] p-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <span className="mt-3 h-3 w-3 shrink-0 rounded-full" style={{ background: STATUS_COLOR[summary.overall] }} aria-hidden="true" />
            <div className="flex flex-col gap-1">
              <h1 className="text-[30px] font-medium leading-[1.15] sm:text-[40px]" style={{ color: STATUS_COLOR[summary.overall] }}>
                {servicesLoading && services.length === 0 ? "Checking your services…" : verdict}
              </h1>
              <p className="text-[15px] text-[var(--color-text-muted)]">
                #{" "}
                {summary.overall === "healthy"
                  ? `${summary.total} services, ${OVERALL_STATUS_LABEL[summary.overall]}`
                  : `${open.length} active incident${open.length === 1 ? "" : "s"}, tap to see what's wrong`}
              </p>
            </div>
          </div>
          <Link
            to={summary.overall === "healthy" ? "/services" : "/incidents"}
            className="flex h-[40px] w-fit items-center gap-2 whitespace-nowrap bg-[var(--color-accent)] px-4 text-[15px] font-medium text-[var(--color-accent-ink)] hover:bg-[var(--color-accent-strong)]"
          >
            {summary.overall === "healthy" ? "Check Service Health" : "View Incidents"}
            <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
          </Link>
        </section>

        {/* ---- Readings, as a tool prints them ---- */}
        <section aria-label="At a glance" className="grid grid-cols-2 border border-[var(--color-border)] sm:grid-cols-3 lg:grid-cols-5">
          {readings.map((r, i) => (
            <div key={r.label} className={cn("flex flex-col gap-1 px-5 py-4", i > 0 && "border-l border-[var(--color-border)]")}>
              <span className="reading text-[34px]" style={r.color ? { color: r.color } : undefined}>
                {r.value}
              </span>
              <span className="text-[13px] text-[var(--color-text-muted)]"># {r.label}</span>
            </div>
          ))}
        </section>

        {/* ---- Open incidents beside the live signal log ---- */}
        <div className="grid gap-6 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <Block title="Open incidents" meta={`${open.length} open`}>
            {incidentsLoading && incidents.length === 0 ? (
              <div className="flex flex-col gap-2 p-4" aria-busy="true">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-[44px] bg-[var(--color-bg-raised)]" />
                ))}
              </div>
            ) : open.length === 0 ? (
              <div className="flex flex-col items-start gap-3 p-5">
                <p className="text-[15px] text-[var(--color-text-secondary)]">No open incidents. Every part is answering.</p>
                <Link to="/incidents" className="link-dotted text-[14px]">
                  View Incidents
                </Link>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-[14px]">
                  <thead className="text-[13px] text-[var(--color-text-muted)]">
                    <tr className="border-b border-[var(--color-border)]">
                      <th className="px-4 py-2 font-normal">Incident</th>
                      <th className="px-4 py-2 font-normal">Service</th>
                      <th className="px-4 py-2 font-normal">Started</th>
                      <th className="px-4 py-2 font-normal">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {open.slice(0, 8).map((incident) => (
                      <tr key={incident.id} className="border-b border-[var(--color-border)] last:border-b-0 hover:bg-[var(--color-bg-raised)]">
                        <td className="px-4 py-2.5">
                          <Link to={`/incidents/${incident.id}`} className="flex items-center gap-2 text-[var(--color-text-primary)] hover:text-[var(--color-accent)]">
                            <StatusDot status={incident.severity} />
                            <span className="text-[var(--color-text-muted)]">{incident.id}</span>
                            <span className="truncate">{incident.title}</span>
                          </Link>
                        </td>
                        <td className="px-4 py-2.5 text-[var(--color-text-secondary)]">{incident.serviceName}</td>
                        <td className="px-4 py-2.5 text-[var(--color-text-muted)]">{incident.startedAt}</td>
                        <td className="px-4 py-2.5">
                          <StatusBadge status={incident.severity} label={incident.workflowStatus} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Block>

          <Block title="Recent Activity" meta="live">
            <div
              className="max-h-[360px] flex-1 overflow-y-auto"
              tabIndex={0}
              role="region"
              aria-label="Recent activity"
            >
              {signalsLoading && signals.length === 0 ? (
                <p className="p-4 text-[14px] text-[var(--color-text-muted)]">Loading signals…</p>
              ) : signals.length === 0 ? (
                <p className="p-4 text-[14px] text-[var(--color-text-muted)]">No signals yet. They appear as checks run.</p>
              ) : (
                signals.map((signal) => (
                  <div key={signal.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 border-b border-[var(--color-border)] px-4 py-2.5 last:border-b-0">
                    <StatusDot status={signal.severity} className="mt-1.5" />
                    <div className="min-w-0">
                      <div className="text-[13px] text-[var(--color-text-muted)]">
                        <span className="text-[var(--color-accent)]">{signal.timestamp}</span> {signal.source}
                      </div>
                      <div className="truncate text-[14.5px] text-[var(--color-text-primary)]">{signal.description}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Block>
        </div>

        {/* ---- The service board ---- */}
        <Block title="Services" meta={`${summary.healthy} healthy, ${summary.warning} warning, ${summary.critical} critical`}>
          {services.length === 0 ? (
            <div className="flex flex-col items-start gap-3 p-5">
              <p className="text-[15px] text-[var(--color-text-secondary)]">
                {servicesLoading ? "Loading services…" : "No services yet. Add your website, backend, server and database to start."}
              </p>
              {!servicesLoading && (
                <Link to="/services" className="link-dotted text-[14px]">
                  Check Service Health
                </Link>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-[14px]">
                <thead className="text-[13px] text-[var(--color-text-muted)]">
                  <tr className="border-b border-[var(--color-border)]">
                    <th className="px-4 py-2 font-normal">Service</th>
                    <th className="px-4 py-2 font-normal">Status</th>
                    <th className="px-4 py-2 text-right font-normal">Uptime 30d</th>
                    <th className="px-4 py-2 text-right font-normal">Latency</th>
                    <th className="px-4 py-2 text-right font-normal">Errors</th>
                  </tr>
                </thead>
                <tbody>
                  {services.map((service) => (
                    <tr key={service.id} className="border-b border-[var(--color-border)] last:border-b-0 hover:bg-[var(--color-bg-raised)]">
                      <td className="px-4 py-2.5">
                        <Link to={`/services?service=${service.id}`} className="text-[var(--color-text-primary)] hover:text-[var(--color-accent)]">
                          {service.name}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={service.status} />
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-[var(--color-text-secondary)]">{service.uptimePct30d}%</td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-[var(--color-text-secondary)]">{service.latencyMs}ms</td>
                      <td className="px-4 py-2.5 text-right tabular-nums text-[var(--color-text-secondary)]">{service.errorRatePct}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Block>

        {/* ---- Quick Actions, as a command list ---- */}
        <Block title="Quick Actions">
          <ul className="grid grid-cols-1 md:grid-cols-2">
            {ACTIONS.map((action, i) => (
              <li key={action.to} className={cn("border-b border-[var(--color-border)]", i % 2 === 0 && "md:border-r", i === 0 && "md:col-span-2 md:border-r-0")}>
                <Link
                  to={action.to}
                  className={cn(
                    "group flex items-start gap-4 px-5 py-4 hover:bg-[var(--color-bg-raised)]",
                    i === 0 && "bg-[var(--color-accent-muted)]",
                  )}
                >
                  <action.icon size={18} strokeWidth={1.75} className="mt-1 shrink-0 text-[var(--color-accent)]" />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="text-[16px] font-medium text-[var(--color-text-primary)]">{action.title}</span>
                    <span className="text-[14px] text-[var(--color-text-muted)]">{action.description}</span>
                  </span>
                  <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" className="mt-1 shrink-0 text-[var(--color-text-muted)] group-hover:text-[var(--color-accent)]" />
                </Link>
              </li>
            ))}
          </ul>
        </Block>

        {/* ---- The network story, on demand ---- */}
        <section className="flex flex-col items-start gap-3 border border-dashed border-[var(--color-border-strong)] p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[14.5px] text-[var(--color-text-secondary)]">
            # The animated view of your service network: every service, named, and every connection, live.
          </p>
          <button
            type="button"
            onClick={() => setShowStory((v) => !v)}
            aria-expanded={showStory}
            className="h-[40px] whitespace-nowrap border border-[var(--color-text-secondary)] px-4 text-[14px] text-[var(--color-text-primary)] hover:bg-[var(--color-bg-raised)]"
          >
            {showStory ? "Hide the network view" : "Open the network view"}
          </button>
        </section>
      </div>

      {showStory && services.length > 0 && (
        <SystemAwakening services={services} edges={edges} incidents={incidents} system={system} />
      )}
    </div>
  );
}
