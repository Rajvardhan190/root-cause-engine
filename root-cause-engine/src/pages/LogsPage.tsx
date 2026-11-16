import { useEffect, useMemo, useState } from "react";
import { Block, Readings, ScreenHeader } from "../app-shell/screen";
import { useSearchParams } from "react-router-dom";
import { LogFilterBar, type LogFilters } from "../components/logs/LogFilterBar";
import { LogHistogram, type LogTimeRange } from "../components/logs/LogHistogram";
import { LogListPanel } from "../components/logs/LogListPanel";
import { Panel } from "../components/ui/Panel";
import { useLogs } from "../hooks/useLogs";

/**
 * System-wide structured log stream: search across message/service/request
 * id, plus service and level filters. Backed by `useLogs` ->
 * `services/logsApi.ts` -> the backend (`/api/logs`).
 *
 * Honors an incoming `?service=` param (e.g. a "View logs" link from the
 * Services page) by pre-selecting that service filter.
 */
export function LogsPage() {
  const { logs, loading, error } = useLogs();
  const [searchParams] = useSearchParams();
  const [filters, setFilters] = useState<LogFilters>(() => ({
    query: "",
    service: searchParams.get("service") ?? "all",
    level: "all",
  }));
  // Time window selected by clicking/dragging across the histogram — kept
  // separate from `filters` since it narrows an already-filtered set
  // rather than being another independent facet.
  const [timeRange, setTimeRange] = useState<LogTimeRange | null>(null);

  useEffect(() => {
    const service = searchParams.get("service");
    if (service) {
      setFilters((prev) => (prev.service === service ? prev : { ...prev, service }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const services = useMemo(() => {
    const unique = new Set(logs.map((log) => log.service));
    return Array.from(unique).sort();
  }, [logs]);

  const filteredByFacets = useMemo(() => {
    const q = filters.query.trim().toLowerCase();
    return logs.filter((log) => {
      if (filters.service !== "all" && log.service !== filters.service) return false;
      if (filters.level !== "all" && log.level !== filters.level) return false;
      if (!q) return true;
      return (
        log.message.toLowerCase().includes(q) ||
        log.service.toLowerCase().includes(q) ||
        (log.requestId?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [logs, filters]);

  // The histogram is built from the facet-filtered set (search/service/
  // level) so its shape doesn't jump around while a time window is
  // selected; the time window then narrows that set further for the list.
  const filtered = useMemo(() => {
    if (!timeRange) return filteredByFacets;
    return filteredByFacets.filter(
      (log) => log.timestamp >= timeRange.start && log.timestamp <= timeRange.end,
    );
  }, [filteredByFacets, timeRange]);

  // A new search/service/level facet invalidates whatever time window was
  // selected against the old bucket shape.
  useEffect(() => {
    setTimeRange(null);
  }, [filters]);

  if (error) {
    return (
      <Panel
        rail="critical"
        className="flex min-h-[50vh] flex-col items-center justify-center gap-2 text-center"
      >
        <p className="text-[16px] font-medium text-[var(--color-text-primary)]">
          Failed to load logs
        </p>
        <p className="text-[16px] text-[var(--color-text-secondary)]">{error}</p>
      </Panel>
    );
  }

  if (loading && logs.length === 0) {
    return (
      <Panel className="flex min-h-[50vh] items-center justify-center">
        <p className="font-mono text-[16px] text-[var(--color-text-muted)]">
          Loading logs&hellip;
        </p>
      </Panel>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader
        title="System Signals"
        technical="Logs"
        line="What did the system report? The raw structured messages every service writes out as it runs."
      />
      <Readings
        items={[
          { label: "lines shown", value: filtered.length },
          { label: "services", value: services.length },
        ]}
      />
      <Block title="Log volume" meta="drag across the bars to pick a time window">
        <LogHistogram logs={filteredByFacets} selectedRange={timeRange} onSelectRange={setTimeRange} />
        <LogFilterBar filters={filters} onChange={setFilters} services={services} resultCount={filtered.length} />
      </Block>

      <LogListPanel logs={filtered} />
    </div>
  );
}
