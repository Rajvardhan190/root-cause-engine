import { ExternalLink, Search } from "lucide-react";
import { Fragment, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Block, FilterGroup, Readings, RegionState, ScreenHeader } from "../app-shell/screen";
import type { IncidentFilters, IncidentSort } from "../components/incidents/IncidentFilterBar";
import { IncidentStageRail } from "../components/incidents/IncidentStageRail";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useIncidents } from "../hooks/useIncidents";
import { useLiveChange } from "../hooks/useLiveChange";
import { liveRecently } from "../lib/liveEvents";
import type { IncidentWorkflowStatus } from "../types/overview";
import type { Status } from "../types/status";
import { cn } from "../utils/cn";

const SEVERITY_RANK: Record<string, number> = { critical: 0, warning: 1, info: 2, unknown: 3 };

const SEVERITY_OPTIONS: { value: Status | "all"; label: string }[] = [
  { value: "all", label: "All severities" },
  { value: "critical", label: "Critical" },
  { value: "warning", label: "Warning" },
  { value: "info", label: "Informational" },
];
const STATUS_OPTIONS: { value: IncidentWorkflowStatus | "all"; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "Investigating", label: "Investigating" },
  { value: "Identified", label: "Identified" },
  { value: "Monitoring", label: "Monitoring" },
  { value: "Resolved", label: "Resolved" },
];
const SORT_OPTIONS: { value: IncidentSort; label: string }[] = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "severity", label: "Severity" },
];

/**
 * Incident history, rebuilt as a ledger: the counts across the top, the
 * filters as a rail on the left (kept in the URL), and every incident as one
 * table row that opens in place to its full progression and the two ways in.
 */
export function IncidentsPage() {
  const { incidents: allIncidents, loading, error, refresh } = useIncidents();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const query = params.get("q") ?? "";
  const severity = (params.get("severity") as IncidentFilters["severity"]) ?? "all";
  const status = (params.get("status") as IncidentFilters["status"]) ?? "all";
  const sort = (params.get("sort") as IncidentSort) ?? "newest";
  const showSample = params.get("sample") === "1";

  function update(patch: Partial<IncidentFilters> & { sample?: boolean }) {
    const next = new URLSearchParams(params);
    const merged = { query, severity, status, sort, ...patch };
    const set = (k: string, v: string, def: string) => (v === def ? next.delete(k) : next.set(k, v));
    set("q", merged.query, "");
    set("severity", merged.severity, "all");
    set("status", merged.status, "all");
    set("sort", merged.sort, "newest");
    if (patch.sample !== undefined) set("sample", patch.sample ? "1" : "0", "0");
    setParams(next, { replace: true });
  }

  // Real incidents are opened and closed by the backend on its own, so keep
  // the list fresh without the user having to reload.
  useEffect(() => {
    // Fallback only: skipped while live updates are arriving (they already trigger a refresh).
    const timer = setInterval(() => {
      if (!liveRecently(20000)) refresh();
    }, 15000);
    return () => clearInterval(timer);
  }, [refresh]);
  useLiveChange(refresh);

  const sampleCount = allIncidents.filter((incident) => incident.source === "sample").length;
  // By default only real incidents (opened from real outages) are listed.
  const incidents = useMemo(
    () => (showSample ? allIncidents : allIncidents.filter((incident) => incident.source !== "sample")),
    [allIncidents, showSample],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const result = incidents.filter((incident) => {
      if (severity !== "all" && incident.severity !== severity) return false;
      if (status !== "all" && incident.workflowStatus !== status) return false;
      if (!q) return true;
      return (
        incident.title.toLowerCase().includes(q) ||
        incident.id.toLowerCase().includes(q) ||
        incident.serviceName.toLowerCase().includes(q)
      );
    });
    return [...result].sort((a, b) => {
      if (sort === "severity") return (SEVERITY_RANK[a.severity] ?? 9) - (SEVERITY_RANK[b.severity] ?? 9);
      const aTime = new Date(a.startedAtIso).getTime();
      const bTime = new Date(b.startedAtIso).getTime();
      return sort === "oldest" ? aTime - bTime : bTime - aTime;
    });
  }, [incidents, query, severity, status, sort]);

  const openCount = incidents.filter((i) => i.workflowStatus !== "Resolved").length;
  const criticalOpen = incidents.filter((i) => i.workflowStatus !== "Resolved" && i.severity === "critical").length;
  const resolvedCount = incidents.length - openCount;
  const countSeverity = (v: string) => (v === "all" ? incidents.length : incidents.filter((i) => i.severity === v).length);
  const countStatus = (v: string) => (v === "all" ? incidents.length : incidents.filter((i) => i.workflowStatus === v).length);

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader
        title="Incident History"
        technical="Incidents"
        line={
          <>
            Historical ledger of system failures, degradation events, and root-cause analyses. {incidents.length} total,{" "}
            {openCount} still open.
          </>
        }
        actions={
          sampleCount > 0 && (
            <label className="flex h-[40px] cursor-pointer items-center gap-2 border border-[var(--color-border)] px-3 text-[14px] text-[var(--color-text-secondary)]">
              <input
                type="checkbox"
                checked={showSample}
                onChange={(e) => update({ sample: e.target.checked })}
                className="h-4 w-4 accent-[var(--color-accent)]"
              />
              Also show {sampleCount} sample incidents
            </label>
          )
        }
      />

      <Readings
        items={[
          { label: "incidents", value: incidents.length },
          { label: "still open", value: openCount, color: openCount > 0 ? "var(--color-warning)" : undefined },
          { label: "critical, open", value: criticalOpen, color: criticalOpen > 0 ? "var(--color-critical)" : undefined },
          { label: "resolved", value: resolvedCount, color: "var(--color-healthy)" },
        ]}
      />

      <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        {/* ---- The filter rail ---- */}
        <aside className="flex flex-col gap-6" aria-label="Filters">
          <label className="flex h-[40px] items-center gap-2 border border-[var(--color-text-disabled)] bg-[var(--color-bg-deep)] px-3 focus-within:outline focus-within:outline-2 focus-within:outline-[var(--color-accent)]">
            <Search size={16} strokeWidth={1.75} aria-hidden="true" className="shrink-0 text-[var(--color-text-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => update({ query: e.target.value })}
              placeholder="Search incidents..."
              aria-label="Search incidents"
              className="w-full bg-transparent text-[14px] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:outline-none"
            />
          </label>
          {/* Under lg the rail folds into three selects. */}
          <div className="grid gap-2 sm:grid-cols-3 lg:hidden">
            <select
              value={severity}
              onChange={(e) => update({ severity: e.target.value as IncidentFilters["severity"] })}
              aria-label="Severity"
              className="h-[40px] border bg-[var(--color-bg-deep)] px-2 text-[14px] text-[var(--color-text-primary)]"
            >
              {SEVERITY_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <select
              value={status}
              onChange={(e) => update({ status: e.target.value as IncidentFilters["status"] })}
              aria-label="Status"
              className="h-[40px] border bg-[var(--color-bg-deep)] px-2 text-[14px] text-[var(--color-text-primary)]"
            >
              {STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <select
              value={sort}
              onChange={(e) => update({ sort: e.target.value as IncidentSort })}
              aria-label="Sort"
              className="h-[40px] border bg-[var(--color-bg-deep)] px-2 text-[14px] text-[var(--color-text-primary)]"
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div className="hidden flex-col gap-6 lg:flex">
          <FilterGroup
            label="Severity"
            value={severity}
            onChange={(v) => update({ severity: v })}
            options={SEVERITY_OPTIONS.map((o) => ({ ...o, count: countSeverity(o.value) }))}
          />
          <FilterGroup
            label="Status"
            value={status}
            onChange={(v) => update({ status: v })}
            options={STATUS_OPTIONS.map((o) => ({ ...o, count: countStatus(o.value) }))}
          />
          <FilterGroup label="Sort" value={sort} onChange={(v) => update({ sort: v })} options={SORT_OPTIONS} />
          </div>
        </aside>

        {/* ---- The ledger ---- */}
        <Block title="Incidents" meta={`${filtered.length} results`}>
          {error ? (
            <RegionState kind="error">
              <p className="font-medium">Failed to load incidents</p>
              <p>{error}</p>
            </RegionState>
          ) : loading ? (
            <RegionState kind="loading" />
          ) : filtered.length === 0 ? (
            <RegionState kind="empty">
              {incidents.length === 0
                ? "No incidents. When a monitored service goes down, one is created here automatically, and it closes by itself when the service recovers."
                : "No incidents match the current filters."}
            </RegionState>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-[14px]">
                <thead className="text-[13px] text-[var(--color-text-muted)]">
                  <tr className="border-b border-[var(--color-border)]">
                    <th className="px-4 py-2 font-normal">Severity</th>
                    <th className="px-4 py-2 font-normal">Incident</th>
                    <th className="px-4 py-2 font-normal">Progression</th>
                    <th className="px-4 py-2 font-normal">Service</th>
                    <th className="px-4 py-2 font-normal">Status</th>
                    <th className="px-4 py-2 text-right font-normal">Started</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((incident) => {
                    const isOpen = expandedId === incident.id;
                    return (
                      <Fragment key={incident.id}>
                        <tr
                          className={cn(
                            "cursor-pointer border-b border-[var(--color-border)] hover:bg-[var(--color-bg-raised)]",
                            isOpen && "bg-[var(--color-bg-raised)]",
                          )}
                          onClick={() => setExpandedId(isOpen ? null : incident.id)}
                        >
                          <td className="px-4 py-2.5">
                            <StatusBadge status={incident.severity} />
                          </td>
                          <td className="px-4 py-2.5">
                            <button
                              type="button"
                              aria-expanded={isOpen}
                              onClick={(e) => {
                                e.stopPropagation();
                                setExpandedId(isOpen ? null : incident.id);
                              }}
                              className="flex flex-col items-start text-left"
                            >
                              <span className="text-[var(--color-text-primary)]">{incident.title}</span>
                              <span className="text-[13px] text-[var(--color-text-muted)]">{incident.id}</span>
                            </button>
                          </td>
                          <td className="px-4 py-2.5">
                            <IncidentStageRail incident={incident} variant="compact" className="w-[104px]" />
                          </td>
                          <td className="px-4 py-2.5 text-[var(--color-text-secondary)]">{incident.serviceName}</td>
                          <td className="px-4 py-2.5 text-[var(--color-text-secondary)]">{incident.workflowStatus}</td>
                          <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums text-[var(--color-text-muted)]">
                            {incident.startedAt}
                          </td>
                        </tr>
                        {isOpen && (
                          <tr className="border-b border-[var(--color-border-strong)] bg-[var(--color-bg-deep)]">
                            <td colSpan={6} className="px-4 py-4">
                              <div className="flex flex-col gap-3">
                                <IncidentStageRail incident={incident} variant="full" />
                                <p className="max-w-[80ch] text-[14.5px] leading-relaxed text-[var(--color-text-secondary)]">
                                  {incident.description}
                                </p>
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    onClick={() => navigate(`/incidents/${incident.id}`)}
                                    className="flex h-[36px] items-center gap-2 border border-[var(--color-text-secondary)] px-3 text-[14px] hover:bg-[var(--color-bg-raised)]"
                                  >
                                    <ExternalLink size={16} strokeWidth={1.75} />
                                    Open full details
                                  </button>
                                  {/* Always offered: RootCausePage handles the "not_started" case
                                      gracefully when no investigation exists yet for this incident. */}
                                  <button
                                    type="button"
                                    onClick={() => navigate(`/root-cause?incident=${incident.id}`)}
                                    className="flex h-[36px] items-center gap-2 bg-[var(--color-accent)] px-3 text-[14px] font-medium text-[var(--color-accent-ink)] hover:bg-[var(--color-accent-strong)]"
                                  >
                                    <Search size={16} strokeWidth={1.75} />
                                    Investigate root cause
                                  </button>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Block>
      </div>
    </div>
  );
}
