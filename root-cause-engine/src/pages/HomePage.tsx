import {
  Activity,
  AlertTriangle,
  Cpu,
  Gauge,
  GitBranch,
  MemoryStick,
  Radio,
  ScrollText,
  Search,
  Siren,
  Waypoints,
} from "lucide-react";
import { ActionCard } from "../components/home/ActionCard";
import { SystemAwakening } from "../components/home/SystemAwakening";
import { StaggerGroup, StaggerItem } from "../components/motion/Reveal";
import { Panel, PanelTitle } from "../components/ui/Panel";
import { StatusDot } from "../components/ui/StatusDot";
import { useAllDependencies } from "../hooks/useAllDependencies";
import { useIncidents } from "../hooks/useIncidents";
import { useMetrics } from "../hooks/useMetrics";
import { useServices } from "../hooks/useServices";
import { useSignals } from "../hooks/useSignals";

const VITAL_ICON = { cpu: Cpu, memory: MemoryStick, network: Radio } as const;
const VITAL_COLOR: Record<"healthy" | "warning" | "critical" | "info" | "unknown", string> = {
  healthy: "var(--color-healthy)",
  warning: "var(--color-warning)",
  critical: "var(--color-critical)",
  info: "var(--color-info)",
  unknown: "var(--color-unknown)",
};

/**
 * Overview — the product's front door. The hero is "System Awakening"
 * (`components/home/SystemAwakening.tsx`): a cinematic, scroll-driven
 * canvas visualization of this app's real service network, replacing the
 * previous Stitch-matched stat-row + 3D core hero. System Health / Active
 * Incidents / Data Throughput are still shown — as live HUD readouts
 * inside that experience rather than Panel cards — and the guided "what
 * would you like to do?" action grid stays below the fold as quick links,
 * unchanged in behavior.
 */
export function HomePage() {
  const { services } = useServices();
  const { incidents } = useIncidents();
  const { edges } = useAllDependencies();
  const { signals } = useSignals(9);
  const { system } = useMetrics(null);
  const activeProblems = incidents.filter((i) => i.workflowStatus !== "Resolved").length;

  return (
    <div className="relative flex flex-col">
      {services.length > 0 && (
        <SystemAwakening services={services} edges={edges} incidents={incidents} system={system} />
      )}

      <div className="relative flex flex-col gap-6 p-4 sm:p-6">
        {/* ---- At a glance — Step 1 of the guided story ("is my system
             okay?"). The cinematic hero above already answers this, but
             only as you scroll through it; this is the same real data
             (active problems, service count, basic CPU/memory/network
             status) stated plainly and immediately, in one row, with
             nothing else competing for attention. Each cell is a real
             number from this app's own data — the CPU/memory/network
             readings are the same `system` series Metrics uses in full
             detail, just shown here as a single current value + status
             rather than a chart, so a first-time user gets the headline
             without the trend line. Click through to Metrics for that. --- */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          <Panel className="flex flex-col gap-1 px-3.5 py-3">
            <span className="label-caps flex items-center gap-1.5 text-[15px] text-[var(--color-text-muted)]">
              <AlertTriangle size={16} strokeWidth={1.75} />
              Active Problems
            </span>
            <span
              className="data-mono text-[28.5px] font-semibold leading-none"
              style={{ color: activeProblems > 0 ? "var(--color-critical)" : "var(--color-text-primary)" }}
            >
              {activeProblems}
            </span>
          </Panel>
          <Panel className="flex flex-col gap-1 px-3.5 py-3">
            <span className="label-caps flex items-center gap-1.5 text-[15px] text-[var(--color-text-muted)]">
              <Gauge size={16} strokeWidth={1.75} />
              Services
            </span>
            <span className="data-mono text-[28.5px] font-semibold leading-none text-[var(--color-text-primary)]">
              {services.length}
            </span>
          </Panel>
          {system &&
            (["cpu", "memory", "network"] as const).map((key) => {
              const metric = system[key];
              const Icon = VITAL_ICON[key];
              return (
                <Panel key={key} className="flex flex-col gap-1 px-3.5 py-3">
                  <span className="label-caps flex items-center gap-1.5 text-[15px] text-[var(--color-text-muted)]">
                    <Icon size={16} strokeWidth={1.75} />
                    {metric.label}
                  </span>
                  <span
                    className="data-mono text-[28.5px] font-semibold leading-none"
                    style={{ color: VITAL_COLOR[metric.status] }}
                  >
                    {Math.round(metric.current * 10) / 10}
                    {metric.unit}
                  </span>
                </Panel>
              );
            })}
        </div>

        {/* ---- Recent activity — kept as a real, functional section
             directly below the hero rather than folded into it, so the
             live signal feed stays a first-class, always-scrollable list
             rather than a transient HUD callout. ------------------------ */}
        <Panel className="glass-panel flex max-h-[420px] flex-col">
          <PanelTitle className="border-b border-[var(--color-border)] px-4 py-3">
            Recent Activity
          </PanelTitle>
          <div
            className="flex-1 divide-y divide-[var(--color-border)] overflow-y-auto focus-visible:outline-1 focus-visible:outline-[var(--color-accent)] focus-visible:-outline-offset-2"
            tabIndex={0}
            role="region"
            aria-label="Recent activity"
          >
            {signals.map((signal) => (
              <div key={signal.id} className="flex items-start gap-3 px-4 py-3">
                <StatusDot status={signal.severity} pulse={signal.severity === "critical"} className="mt-1.5" />
                <div className="min-w-0">
                  <div className="data-mono text-[16.5px] text-[var(--color-text-muted)]">
                    {signal.timestamp} · {signal.source}
                  </div>
                  <div className="mt-0.5 truncate text-[19px] text-[var(--color-text-primary)]">
                    {signal.description}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Panel>

        {/* ---- Quick actions (this app's guided navigation) ------------ */}
        <div className="mt-4 flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <PanelTitle>Quick Actions</PanelTitle>
            <div className="divider-fade flex-1" />
          </div>

          <StaggerGroup className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <StaggerItem className="sm:col-span-2 lg:col-span-3">
              <ActionCard
                featured
                icon={Search}
                title="Investigate an Incident"
                description="A guided, step-by-step walkthrough that finds and explains the likely root cause of an incident."
                to="/root-cause"
              />
            </StaggerItem>
            <StaggerItem>
              <ActionCard
                icon={Gauge}
                title="Check Service Health"
                description="See the status, uptime, and latency of every service at a glance."
                to="/services"
              />
            </StaggerItem>
            <StaggerItem>
              <ActionCard
                icon={Siren}
                title="View Incidents"
                description="Browse every past and active incident, with filters to find what you need."
                to="/incidents"
              />
            </StaggerItem>
            <StaggerItem>
              <ActionCard
                icon={Activity}
                title="Explore Metrics"
                description="System resource usage and per-service latency, error rate, and throughput trends."
                to="/metrics"
              />
            </StaggerItem>
            <StaggerItem>
              <ActionCard
                icon={ScrollText}
                title="Explore Logs"
                description="Search the raw structured log stream across every service."
                to="/logs"
              />
            </StaggerItem>
            <StaggerItem>
              <ActionCard
                icon={GitBranch}
                title="Explore Traces"
                description="Follow a request across services as a span-by-span waterfall."
                to="/traces"
              />
            </StaggerItem>
            <StaggerItem>
              <ActionCard
                icon={Waypoints}
                title="Explore Dependencies"
                description="See what each service depends on, and what depends on it."
                to="/dependencies"
              />
            </StaggerItem>
          </StaggerGroup>
        </div>
      </div>
    </div>
  );
}
