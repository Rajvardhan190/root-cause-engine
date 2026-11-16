import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import type { Status } from "../../types/status";
import { InfoTooltip } from "../ui/InfoTooltip";
import { StatusBadge } from "../ui/StatusBadge";
import { SERVICE_CATEGORY_LABEL } from "../../types/service";
import type { Service } from "../../types/service";
import { formatLatency, serviceStatusLabel, throughputLabel } from "../../utils/services";
import { cn } from "../../utils/cn";
import { TAP_SCALE_CARD } from "../../lib/motion";
import { StaggerGroup, StaggerItem } from "../motion/Reveal";

interface ServiceCardGridProps {
  services: Service[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

type StatusFilter = "all" | Extract<Status, "healthy" | "warning" | "critical">;

const STATUS_FILTERS: { key: StatusFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "critical", label: "Down" },
  { key: "warning", label: "Degraded" },
  { key: "healthy", label: "Healthy" },
];

/** Worst-first ordering so failing services surface at the top of the grid
 *  instead of being buried alphabetically — the same triage priority an
 *  on-call engineer would apply by eye. */
const SEVERITY_RANK: Record<Status, number> = {
  critical: 0,
  warning: 1,
  unknown: 2,
  info: 2,
  healthy: 3,
};

/**
 * Real response-time trend from the service's last checks (oldest first).
 * Failed checks are drawn as red dots at the baseline. Services that aren't
 * monitored have no history, so this says so instead of drawing fake data.
 */
function Sparkline({ service }: { service: Service }) {
  const trend = service.trend ?? [];
  if (trend.length < 2) {
    return <span className="label-caps text-[var(--color-text-muted)]">Collecting…</span>;
  }

  const maxLatency = Math.max(1, ...trend.map((p) => p.latencyMs));
  const x = (i: number) => (i / (trend.length - 1)) * 80;
  const y = (p: { latencyMs: number; up: boolean }) => (p.up ? 22 - (p.latencyMs / maxLatency) * 20 : 22);
  const upPoints = trend.map((p, i) => ({ p, i })).filter(({ p }) => p.up);

  return (
    <svg viewBox="0 0 80 24" className="h-6 w-20 shrink-0" aria-label="Recent response times">
      {upPoints.length > 1 && (
        <polyline
          points={upPoints.map(({ p, i }) => `${x(i)},${y(p)}`).join(" ")}
          fill="none"
          stroke={`var(--color-${service.status})`}
          strokeWidth={1.5}
        />
      )}
      {trend.map((p, i) =>
        p.up ? null : <circle key={i} cx={x(i)} cy={22} r={1.8} fill="var(--color-critical)" />,
      )}
    </svg>
  );
}

/**
 * Service inventory grid — matches the Stitch export's
 * `inventory_system_services` card layout: status-tinted cards with two
 * metric bars and a throughput trend, filterable by name/category.
 * Latency and error rate stand in for the CPU/memory bars the mockup
 * shows, since those are the load signals this product actually tracks.
 */
export function ServiceCardGrid({ services, selectedId, onSelect }: ServiceCardGridProps) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const counts = useMemo(() => {
    const tally: Record<StatusFilter, number> = { all: services.length, healthy: 0, warning: 0, critical: 0 };
    for (const service of services) {
      if (service.status === "healthy" || service.status === "warning" || service.status === "critical") {
        tally[service.status] += 1;
      }
    }
    return tally;
  }, [services]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return services
      .filter((service) => statusFilter === "all" || service.status === statusFilter)
      .filter(
        (service) =>
          !q ||
          service.name.toLowerCase().includes(q) ||
          SERVICE_CATEGORY_LABEL[service.category].toLowerCase().includes(q),
      )
      .sort((a, b) => SEVERITY_RANK[a.status] - SEVERITY_RANK[b.status] || a.name.localeCompare(b.name));
  }, [services, query, statusFilter]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex w-full max-w-sm items-center gap-2 rounded-md border border-[var(--color-text-disabled)] bg-[var(--color-bg-deep)] focus-within:outline focus-within:outline-2 focus-within:outline-[var(--color-accent)] px-2.5 py-1.5">
          <Search size={20} strokeWidth={1.75} className="shrink-0 text-[var(--color-text-muted)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter services or category..."
            className="w-full bg-transparent text-[16px] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] focus:outline-none"
          />
        </label>

        <div className="flex items-center gap-1">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setStatusFilter(f.key)}
              aria-pressed={statusFilter === f.key}
              className={cn(
                "rounded-xs border px-2 py-1 font-medium text-[14.5px] transition-colors",
                statusFilter === f.key
                  ? "border-[var(--color-accent)] bg-[var(--color-accent-muted)] text-[var(--color-accent-strong)]"
                  : "border-[var(--color-border-strong)] text-[var(--color-text-muted)] hover:border-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)]",
              )}
            >
              {f.label} <span className="opacity-70">{counts[f.key]}</span>
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="px-2 py-6 text-center text-[16px] text-[var(--color-text-muted)]">
          No services match &ldquo;{query}&rdquo;
        </p>
      ) : (
        <StaggerGroup className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((service) => {
            const isSelected = service.id === selectedId;
            // A service with nothing connected has no data to show.
            const notConnected = !service.monitored;
            const latencyPct = Math.min(100, (service.latencyMs / 500) * 100);
            const errorPct = Math.min(100, (service.errorRatePct / 5) * 100);

            return (
              <StaggerItem key={service.id}>
                <motion.button
                  type="button"
                  onClick={() => onSelect(service.id)}
                  whileHover={{ y: -3 }}
                  whileTap={TAP_SCALE_CARD}
                  animate={{ scale: isSelected ? 1.015 : 1 }}
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  aria-current={isSelected}
                  className={cn(
                    "status-rail glass-panel panel-interactive relative flex w-full flex-col gap-3 rounded-md border p-4 text-left transition-colors",
                    notConnected ? "opacity-80" : "",
                    isSelected
                      ? "border-[var(--color-accent)]"
                      : "border-[var(--color-border)] hover:border-[var(--color-border-strong)]",
                  )}
                  style={{ ["--rail-color" as string]: `var(--color-${service.status})` }}
                >
                  {/* Shared-layout focus indicator: this element carries the
                      same layoutId across every card, so when selection
                      moves from one card to another framer-motion animates
                      it (a spring, not a fade) from its old position to its
                      new one — a real "attention" indicator traveling to
                      the newly centered service rather than each card just
                      independently toggling a static highlight. */}
                  {isSelected && (
                    <motion.span
                      layoutId="service-card-focus-ring"
                      className="glow-active pointer-events-none absolute inset-0 rounded-md"
                      style={{ ["--glow-color" as string]: "var(--color-border-strong)" }}
                      transition={{ type: "spring", stiffness: 380, damping: 34 }}
                    />
                  )}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-[17px] font-semibold text-[var(--color-text-primary)]">
                        {service.name}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1">
                        <span className="inline-flex items-center rounded-xs border border-[var(--color-border-strong)] px-1.5 py-0.5 label-caps text-[var(--color-text-muted)]">
                          {SERVICE_CATEGORY_LABEL[service.category]}
                        </span>
                        {service.paused && (
                          <span className="inline-flex items-center rounded-xs border border-[var(--color-warning)] px-1.5 py-0.5 label-caps text-[var(--color-warning-strong)]">
                            Paused
                          </span>
                        )}
                      </div>
                    </div>
                    <StatusBadge
                      status={service.monitored ? service.status : "unknown"}
                      label={serviceStatusLabel(service)}
                      pulse={service.monitored && service.status === "critical"}
                    />
                  </div>

                  {notConnected ? (
                    <p className="text-[14.5px] text-[var(--color-text-muted)]">
                      Nothing connected yet. Open it to connect a website, server or app.
                    </p>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 gap-3">
                        <MetricBar
                          label="Latency"
                          help="How long it takes this service to respond, on average. Lower is better."
                          value={formatLatency(service.latencyMs)}
                          pct={latencyPct}
                          color="var(--color-accent)"
                        />
                        <MetricBar
                          label="Error rate"
                          help="The share of requests that failed. Lower is better."
                          value={`${service.errorRatePct.toFixed(2)}%`}
                          pct={errorPct}
                          color="var(--color-secondary)"
                        />
                      </div>

                      <div className="flex items-end justify-between gap-2 border-t border-[var(--color-border)] pt-2.5">
                        <div>
                          <div className="label-caps text-[var(--color-text-muted)]">Throughput</div>
                          <div className="data-mono text-[18px] text-[var(--color-text-primary)]">
                            {throughputLabel(service)}
                          </div>
                        </div>
                        <Sparkline service={service} />
                      </div>
                    </>
                  )}
                </motion.button>
              </StaggerItem>
            );
          })}
        </StaggerGroup>
      )}
    </div>
  );
}

function MetricBar({
  label,
  help,
  value,
  pct,
  color,
}: {
  label: string;
  help?: string;
  value: string;
  pct: number;
  color: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <span className="label-caps text-[var(--color-text-muted)]">
          {help ? <InfoTooltip text={help}>{label}</InfoTooltip> : label}
        </span>
        <span className="data-mono text-[14.5px] text-[var(--color-text-secondary)]">{value}</span>
      </div>
      <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--color-bg-raised)]">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}
