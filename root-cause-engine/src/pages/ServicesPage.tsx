import { RefreshCw } from "lucide-react";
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
import { Block, Readings, RegionState, ScreenHeader } from "../app-shell/screen";
import { SimpleServiceDetail } from "../components/services/SimpleServiceDetail";
import { SimpleServiceList } from "../components/services/SimpleServiceList";
import { Button } from "../components/ui/Button";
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
 * the backend (`/api/services`). Pages never call the API directly, so
 * the data layer stays in one place.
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
      <Block title="Services">
        <RegionState kind="error">
          <p className="font-medium">Failed to load services</p>
          <p>{error}</p>
        </RegionState>
      </Block>
    );
  }

  if (loading) {
    return (
      <Block title="Loading services…">
        <RegionState kind="loading" />
      </Block>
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

  const tab =
    (searchParams.get("tab") as "service" | "add" | "projects" | null) ??
    (showWelcome || services.length === 0 ? "add" : "service");
  function setTab(next: "service" | "add" | "projects") {
    setSearchParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        if (next === "service") p.delete("tab");
        else p.set("tab", next);
        return p;
      },
      { replace: true },
    );
  }

  const TABS: { id: "service" | "add" | "projects"; label: string }[] = [
    { id: "service", label: "Services" },
    { id: "add", label: "Add something to monitor" },
    { id: "projects", label: "Projects" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader
        title="Service Health"
        technical="Services"
        line="Which component is affected? Every instrumented part of the system, and whether each one is currently healthy."
        actions={
          <>
            {selected && <span className="text-[13px] text-[var(--color-text-muted)]">Focused on {selected.name}</span>}
            <button
              type="button"
              onClick={refresh}
              disabled={refreshing}
              className="flex h-[40px] items-center gap-2 border border-[var(--color-text-secondary)] px-3 text-[14px] hover:bg-[var(--color-bg-raised)] disabled:opacity-50"
            >
              <RefreshCw size={16} strokeWidth={1.75} />
              Refresh
            </button>
            <div role="radiogroup" aria-label="View" className="flex h-[40px] items-stretch border border-[var(--color-border-strong)]">
              {(["simple", "detailed"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  role="radio"
                  aria-checked={viewMode === mode}
                  onClick={() => setViewMode(mode)}
                  className={cn(
                    "px-3 text-[14px] capitalize",
                    viewMode === mode
                      ? "bg-[var(--color-accent-muted)] text-[var(--color-accent)]"
                      : "text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)]",
                  )}
                >
                  {mode}
                </button>
              ))}
            </div>
          </>
        }
      />

      {showWelcome && (
        <section className="flex flex-wrap items-center gap-3 border border-l-2 border-[var(--color-border)] border-l-[var(--color-accent)] bg-[var(--color-bg-surface)] px-4 py-3">
          <div className="min-w-0 flex-1">
            <div className="text-[15px] font-medium text-[var(--color-text-primary)]">
              Welcome{user?.name ? `, ${user.name.split(" ")[0]}` : ""}. Let&rsquo;s connect your first website.
            </div>
            <div className="text-[14px] text-[var(--color-text-secondary)]">
              Under &ldquo;Add something to monitor&rdquo; below, choose <strong>I have a website</strong> or{" "}
              <strong>I have an app</strong>, fill in what you have, and click Connect everything.
            </div>
          </div>
          <Button size="sm" variant="secondary" onClick={dismissWelcome}>
            Got it
          </Button>
        </section>
      )}

      <Readings
        items={[
          { label: "services", value: summary.total },
          { label: "healthy", value: summary.healthy, color: "var(--color-healthy)" },
          { label: "degraded", value: summary.warning, color: summary.warning > 0 ? "var(--color-warning)" : undefined },
          { label: "down", value: summary.critical, color: summary.critical > 0 ? "var(--color-critical)" : undefined },
          { label: "not connected", value: summary.notConnected },
        ]}
      />

      {/* ---- Tabs: the services, adding one, the projects (kept in the URL) ---- */}
      <div role="tablist" aria-label="Services sections" className="flex flex-wrap border-b border-[var(--color-border-strong)]">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              "-mb-px flex h-[44px] items-center border-b-2 px-4 text-[14.5px]",
              tab === t.id
                ? "border-[var(--color-accent)] text-[var(--color-accent)]"
                : "border-transparent text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "add" && (
        <div className="flex flex-col gap-6">
          <LiveMonitorsPanel
            services={services}
            onChanged={refresh}
            onCreated={(created) => {
              handleSelect(created.id);
              setTab("service");
            }}
          />
          <GettingStartedPanel services={services} links={links} pages={pages} />
        </div>
      )}

      {tab === "projects" && (
        <ProjectsPanel
          services={services}
          links={links}
          selectedId={selected?.id ?? null}
          onSelect={(id) => {
            handleSelect(id);
            setTab("service");
          }}
          onChanged={refresh}
          pages={pages}
          onPagesChanged={reloadPages}
        />
      )}

      {tab === "service" &&
        (services.length === 0 ? (
          <Block title="Services">
            <RegionState kind="empty">
              <p>
                No services yet. Use &ldquo;Add something to monitor&rdquo; above to connect a website, a database or
                server, or your own app.
              </p>
              <button type="button" onClick={() => setTab("add")} className="link-dotted text-[14px]">
                Add something to monitor
              </button>
            </RegionState>
          </Block>
        ) : (
          <div className="grid gap-6 xl:grid-cols-[400px_minmax(0,1fr)]">
            {/* ---- Master: the list, with its filters ---- */}
            <div className="flex min-w-0 flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2 text-[13.5px] text-[var(--color-text-muted)]">
                <span>Show</span>
                <select
                  value={connectFilter}
                  onChange={(e) => setConnectFilter(e.target.value as "all" | "connected" | "not")}
                  className="h-[36px] border bg-[var(--color-bg-deep)] px-2 text-[14px] text-[var(--color-text-primary)]"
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
                  className="h-[36px] border bg-[var(--color-bg-deep)] px-2 text-[14px] text-[var(--color-text-primary)]"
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
                <span>
                  {visible.length} of {services.length}
                </span>
              </div>
              {viewMode === "simple" ? (
                <SimpleServiceList services={visible} selectedId={selected?.id ?? null} onSelect={handleSelect} />
              ) : (
                <ServiceCardGrid services={visible} selectedId={selected?.id ?? null} onSelect={handleSelect} />
              )}
            </div>

            {/* ---- Detail: everything about the chosen service ---- */}
            <div className="flex min-w-0 flex-col gap-6">
              {viewMode === "simple" ? (
                <SimpleServiceDetail service={selected} onShowDetailed={() => setViewMode("detailed")} />
              ) : (
                /* No dependency focus map here: dependencies are still sample data. */
                selected && <ServiceDetailPanel service={selected} />
              )}
              {selected && <ServiceIncidentBanner key={`inc-${selected.id}`} service={selected} />}
              {selected && <ServiceHistoryChart key={`hist-${selected.id}`} service={selected} />}
              {selected && (
                <ConnectionsPanel key={`links-${selected.id}`} service={selected} services={services} onSelect={handleSelect} />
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
          </div>
        ))}
    </div>
  );
}
