import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  IncidentFilterBar,
  type IncidentFilters,
} from "../components/incidents/IncidentFilterBar";
import { IncidentListPanel } from "../components/incidents/IncidentListPanel";
import { Panel } from "../components/ui/Panel";
import { useIncidents } from "../hooks/useIncidents";
import { useLiveChange } from "../hooks/useLiveChange";
import { liveRecently } from "../lib/liveEvents";

const SEVERITY_RANK: Record<string, number> = { critical: 0, warning: 1, info: 2, unknown: 3 };

const DEFAULT_FILTERS: IncidentFilters = {
  query: "",
  severity: "all",
  status: "all",
  sort: "newest",
};

/**
 * Full incident history: every incident (active + resolved), filterable
 * by text/severity/status and sortable, so the list is actually useful
 * once there are more than the three incidents Overview highlights.
 */
export function IncidentsPage() {
  const { incidents: allIncidents, loading, error, refresh } = useIncidents();
  const [filters, setFilters] = useState<IncidentFilters>(DEFAULT_FILTERS);
  const [showSample, setShowSample] = useState(false);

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
    const q = filters.query.trim().toLowerCase();

    const result = incidents.filter((incident) => {
      if (filters.severity !== "all" && incident.severity !== filters.severity) return false;
      if (filters.status !== "all" && incident.workflowStatus !== filters.status) return false;
      if (!q) return true;
      return (
        incident.title.toLowerCase().includes(q) ||
        incident.id.toLowerCase().includes(q) ||
        incident.serviceName.toLowerCase().includes(q)
      );
    });

    const sorted = [...result].sort((a, b) => {
      if (filters.sort === "severity") {
        return (SEVERITY_RANK[a.severity] ?? 9) - (SEVERITY_RANK[b.severity] ?? 9);
      }
      const aTime = new Date(a.startedAtIso).getTime();
      const bTime = new Date(b.startedAtIso).getTime();
      return filters.sort === "oldest" ? aTime - bTime : bTime - aTime;
    });

    return sorted;
  }, [incidents, filters]);

  if (error) {
    return (
      <Panel
        rail="critical"
        className="flex min-h-[50vh] flex-col items-center justify-center gap-2 text-center"
      >
        <p className="text-[19.5px] font-medium text-[var(--color-text-primary)]">
          Failed to load incidents
        </p>
        <p className="text-[19px] text-[var(--color-text-secondary)]">{error}</p>
      </Panel>
    );
  }

  if (loading) {
    return (
      <Panel className="flex min-h-[50vh] items-center justify-center">
        <p className="text-[19px] text-[var(--color-text-muted)]">
          Loading incidents&hellip;
        </p>
      </Panel>
    );
  }

  const openCount = incidents.filter((i) => i.workflowStatus !== "Resolved").length;

  return (
    <div className="flex flex-col gap-5">
      {/* Page header: the heading and its one-line summary. */}
      <motion.div className="flex flex-col gap-1.5 px-1 py-1">
        <h1 className="text-[32px] font-medium leading-[1.1] tracking-[-0.02em] text-[var(--color-text-primary)]">
          Incident History
        </h1>
        <p className="max-w-[80ch] text-[18px] leading-relaxed text-[var(--color-text-muted)]">
          Historical ledger of system failures, degradation events, and root-cause analyses.
          {" "}
          {incidents.length} total, {openCount} still open.
        </p>
        {sampleCount > 0 && (
          <label className="flex w-fit cursor-pointer items-center gap-2 text-[17px] text-[var(--color-text-muted)]">
            <input
              type="checkbox"
              checked={showSample}
              onChange={(e) => setShowSample(e.target.checked)}
              className="h-4 w-4 accent-[var(--color-accent)]"
            />
            Also show {sampleCount} sample incidents
          </label>
        )}
      </motion.div>

      <Panel className="flex flex-col">
        <IncidentFilterBar filters={filters} onChange={setFilters} resultCount={filtered.length} />
      </Panel>

      <IncidentListPanel
        incidents={filtered}
        emptyText={
          incidents.length === 0
            ? "No incidents. When a monitored service goes down, one is created here automatically, and it closes by itself when the service recovers."
            : undefined
        }
      />
    </div>
  );
}
