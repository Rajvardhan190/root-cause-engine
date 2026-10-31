import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ConnectAppPanel } from "../components/services/ConnectAppPanel";
import { ConnectionsPanel } from "../components/services/ConnectionsPanel";
import { GettingStartedPanel } from "../components/services/GettingStartedPanel";
import { useLiveChange } from "../hooks/useLiveChange";
import { liveRecently } from "../lib/liveEvents";
import { LogsPanel } from "../components/services/LogsPanel";
import { ReliabilityPanel } from "../components/services/ReliabilityPanel";
import { LiveMonitorsPanel } from "../components/services/LiveMonitorsPanel";
import { MonitorPanel } from "../components/services/MonitorPanel";
import { ProjectsPanel } from "../components/services/ProjectsPanel";
import { ServiceHistoryChart } from "../components/services/ServiceHistoryChart";
import { ServiceIncidentBanner } from "../components/services/ServiceIncidentBanner";
import { ServiceCardGrid } from "../components/services/ServiceCardGrid";
import { ServiceDetailPanel } from "../components/services/ServiceDetailPanel";
import { ServicesSummaryHeader } from "../components/services/ServicesSummaryHeader";
import { SimpleServiceDetail } from "../components/services/SimpleServiceDetail";
import { SimpleServiceList } from "../components/services/SimpleServiceList";
import { PageHeading } from "../components/shared/PageHeading";
import { Button } from "../components/ui/Button";
import { Panel } from "../components/ui/Panel";
import { useAuth } from "../context/AuthContext";
import { usePlan } from "../context/PlanContext";
import { ProNote } from "../components/plan/ProGate";
import { useServiceLinks } from "../hooks/useServiceLinks";
import { useStatusPages } from "../hooks/useStatusPages";
import { useServices } from "../hooks/useServices";
import { cn } from "../utils/cn";
import { summarizeServiceStatus } from "../utils/services";

type ViewMode = "simple" | "detailed";

/**
 * Service inventory: a master/detail view over every instrumented service.
 * Data flows through `useServices` -> `services/servicesApi.ts` ->
 * `data/services-mock.ts`, the same layering the rest of the app will use
 * once real telemetry replaces the fixtures — this page doesn't import
 * mock data directly.
 *
 * The selected service is mirrored into the `?service=` search param, so
 * other pages (Overview, Incidents, Dependencies, Root Cause) can deep
 * link straight to a specific service and the selection survives a
 * refresh or a shared URL.
 *
 * "Simple" vs "Detailed" (below) is a separate, beginner-facing split:
 * Simple swaps the latency/error-rate/throughput-heavy card grid and
 * dependency focus map for just a name, a plain status, and the
 * service's own description — the full technical view is always one
 * click away via "See technical details", never removed.
 */
export function ServicesPage() {
  const { services, loading, refreshing, error, refresh } = useServices();
  const { links } = useServiceLinks(services);
  const { pages, reload: reloadPages } = useStatusPages();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedId, setSelectedId] = useState<string | null>(() => searchParams.get("service"));
  const [viewMode, setViewMode] = useState<ViewMode>("simple");
  const { user } = useAuth();
  const { plan } = usePlan();
  // Connected apps and their logs are Pro; until the plan is known, assume they're allowed.
  const fullAccess = plan?.fullAccess ?? true;
  const showWelcome = searchParams.get("welcome") === "1";

  function dismissWelcome() {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("welcome");
        return next;
      },
      { replace: true },
    );
  }

  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [connectFilter, setConnectFilter] = useState<"all" | "connected" | "not">("all");

  // Keep the selection in sync when another page links in with a
  // different `?service=` id while this page is already mounted.
  useEffect(() => {
    const paramId = searchParams.get("service");
    if (paramId && paramId !== selectedId) {
      setSelectedId(paramId);
    }
    // Only react to the URL changing, not to our own selection state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Auto-refresh so live monitors (checked by the backend every 15s) update
  // on their own without the user having to hit Refresh.
  useEffect(() => {
    // Fallback only: skipped while live updates are arriving (they already trigger a refresh).
    const timer = setInterval(() => {
      if (!liveRecently(20000)) refresh();
    }, 15000);
    return () => clearInterval(timer);
  }, [refresh]);

  // Update the moment the backend reports a change, without waiting for the timer.
  useLiveChange(refresh);

  function handleSelect(id: string) {
    setSelectedId(id);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("service", id);
        return next;
      },
      { replace: true },
    );
  }

  if (error) {
    return (
      <Panel
        rail="critical"
        className="flex min-h-[50vh] flex-col items-center justify-center gap-2 text-center"
      >
        <p className="text-[19.5px] font-medium text-[var(--color-text-primary)]">
          Failed to load services
        </p>
        <p className="text-[19px] text-[var(--color-text-secondary)]">{error}</p>
      </Panel>
    );
  }

  if (loading) {
    return (
      <Panel className="flex min-h-[50vh] items-center justify-center">
        <p className="font-mono text-[19px] text-[var(--color-text-muted)]">
          Loading services&hellip;
        </p>
      </Panel>
    );
  }

  const summary = summarizeServiceStatus(services);
  const projectNames = [...new Set(services.map((s) => s.project).filter((p): p is string => Boolean(p)))];
  const visible = services.filter((s) => {
    if (projectFilter === "none" && s.project) return false;
    if (projectFilter !== "all" && projectFilter !== "none" && s.project !== projectFilter) return false;
    if (connectFilter === "connected" && !s.monitored) return false;
    if (connectFilter === "not" && s.monitored) return false;
    return true;
  });
  const selected = services.find((service) => service.id === selectedId) ?? visible[0] ?? services[0] ?? null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <PageHeading
          question="Which component is affected?"
          simple="Service Health"
          technical="Services"
          description="Every instrumented part of the system, and whether each one is currently healthy."
        />

        <div
          role="radiogroup"
          aria-label="View"
          className="flex items-center gap-1 self-start rounded-sm border border-[var(--color-border-strong)] p-0.5"
        >
          {(["simple", "detailed"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              role="radio"
              aria-checked={viewMode === mode}
              onClick={() => setViewMode(mode)}
              className={cn(
                "rounded-xs px-3 py-1 text-[16.5px] font-medium capitalize transition-colors",
                viewMode === mode
                  ? "bg-[var(--color-accent-muted)] text-[var(--color-accent-strong)]"
                  : "text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)]",
              )}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {showWelcome && (
        <Panel rail="info" className="flex flex-wrap items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <div className="text-[20px] font-medium text-[var(--color-text-primary)]">
              Welcome{user?.name ? `, ${user.name.split(" ")[0]}` : ""}. Let&rsquo;s connect your first website.
            </div>
            <div className="text-[17px] text-[var(--color-text-secondary)]">
              Under &ldquo;Add something to monitor&rdquo; below, choose <strong>I have a website</strong> or{" "}
              <strong>I have an app</strong>, fill in what you have, and click Connect everything.
            </div>
          </div>
          <Button size="sm" variant="secondary" onClick={dismissWelcome}>
            Got it
          </Button>
        </Panel>
      )}

      <ServicesSummaryHeader summary={summary} loading={refreshing} onRefresh={refresh} focusedService={selected} />

      <LiveMonitorsPanel services={services} onChanged={refresh} onCreated={(created) => handleSelect(created.id)} />

      <GettingStartedPanel services={services} links={links} pages={pages} />

      <ProjectsPanel
        services={services}
        links={links}
        selectedId={selected?.id ?? null}
        onSelect={handleSelect}
        onChanged={refresh}
        pages={pages}
        onPagesChanged={reloadPages}
      />

      {services.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-[16.5px] text-[var(--color-text-muted)]">
          <span>Show</span>
          <select
            value={connectFilter}
            onChange={(e) => setConnectFilter(e.target.value as "all" | "connected" | "not")}
            className="rounded-sm border border-[var(--color-border-strong)] bg-[var(--color-bg-raised)] px-2 py-1 text-[17px] text-[var(--color-text-primary)]"
            aria-label="Filter by connection"
          >
            <option value="all">all services</option>
            <option value="connected">connected only</option>
            <option value="not">not connected only</option>
          </select>
          <span>in</span>
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="rounded-sm border border-[var(--color-border-strong)] bg-[var(--color-bg-raised)] px-2 py-1 text-[17px] text-[var(--color-text-primary)]"
            aria-label="Filter by project"
          >
            <option value="all">every project</option>
            <option value="none">no project</option>
            {projectNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          <span className="font-mono">
            {visible.length} of {services.length}
          </span>
        </div>
      )}

      {services.length === 0 ? (
        <Panel className="flex min-h-[120px] items-center justify-center text-center">
          <p className="px-4 text-[19px] text-[var(--color-text-muted)]">
            No services yet. Use &ldquo;Add something to monitor&rdquo; above to connect a website, a database
            or server, or your own app.
          </p>
        </Panel>
      ) : viewMode === "simple" ? (
        <>
          <SimpleServiceList services={visible} selectedId={selected?.id ?? null} onSelect={handleSelect} />
          <SimpleServiceDetail service={selected} onShowDetailed={() => setViewMode("detailed")} />
        </>
      ) : (
        <>
          <ServiceCardGrid services={visible} selectedId={selected?.id ?? null} onSelect={handleSelect} />
          {/* No dependency focus map here: dependencies are still sample data. */}
          {selected && <ServiceDetailPanel service={selected} />}
        </>
      )}

      {selected && <ServiceIncidentBanner key={`inc-${selected.id}`} service={selected} />}
      {selected && <ServiceHistoryChart key={`hist-${selected.id}`} service={selected} />}
      {selected && (
        <ConnectionsPanel
          key={`links-${selected.id}`}
          service={selected}
          services={services}
          onSelect={handleSelect}
        />
      )}
      {selected && <ReliabilityPanel key={`rel-${selected.id}`} service={selected} onChanged={refresh} />}
      {selected && <MonitorPanel key={selected.id} service={selected} onChanged={refresh} />}
      {selected && fullAccess && (
        <ConnectAppPanel key={`connect-${selected.id}`} service={selected} onChanged={refresh} />
      )}
      {selected && fullAccess && <LogsPanel key={`logs-${selected.id}`} service={selected} />}
      {selected && !fullAccess && (
        <ProNote text="Connecting your app or computer with an API key, and reading its logs, are part of Pro." />
      )}
    </div>
  );
}
