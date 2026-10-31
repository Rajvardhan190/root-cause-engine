import { StatusDot } from "../ui/StatusDot";
import type { Service, ServiceLink } from "../../types/service";
import { SERVICE_ROLE_LABEL, type ServiceRole } from "../../types/service";
import { formatLatency, serviceStatusLabel } from "../../utils/services";
import { cn } from "../../utils/cn";

interface ChainDiagramProps {
  /** The parts of one project. */
  parts: Service[];
  /** All links; only those between these parts are drawn. */
  links: ServiceLink[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  /** Parts the analysis names as the likely cause; they get a tag and a highlighted border. */
  causeIds?: string[];
}

/** Where each kind of part sits (percent of the drawing). The front part is on the left,
 *  the things it relies on flow to the right, and the server sits under the backend. */
const POSITION: Record<ServiceRole, { x: number; y: number }> = {
  frontend: { x: 14, y: 30 },
  app: { x: 14, y: 30 },
  backend: { x: 50, y: 30 },
  database: { x: 86, y: 30 },
  server: { x: 50, y: 82 },
};

// Half the size of a part box, in percent of the drawing (used to stop lines at the box edges).
const HALF_W = 13;
const HALF_H = 16;

const STATUS_COLOR: Record<string, string> = {
  healthy: "var(--color-healthy)",
  warning: "var(--color-warning)",
  critical: "var(--color-critical)",
  unknown: "var(--color-border-strong)",
  info: "var(--color-border-strong)",
};

/**
 * The chain drawn as boxes: who depends on whom, colored by live status, so
 * when something fails you can see where. A dot marks the end of each line
 * that is the thing being depended on, and a line turns red when that
 * dependency is down.
 */
export function ChainDiagram({ parts, links, selectedId, onSelect, causeIds = [] }: ChainDiagramProps) {
  const placed = parts.filter((p) => p.role && POSITION[p.role]);
  const byId = new Map(placed.map((p) => [p.id, p]));
  const drawn = links.filter((l) => byId.has(l.from) && byId.has(l.to));

  if (placed.length === 0) {
    return null;
  }

  return (
    <div className="overflow-x-auto">
      <div className="relative mx-auto h-[190px] min-w-[560px] max-w-3xl">
        {/* Lines (behind the boxes). */}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
          {drawn.map((l) => {
            const from = byId.get(l.from)!;
            const to = byId.get(l.to)!;
            const a = POSITION[from.role!];
            const b = POSITION[to.role!];
            const color = to.monitored && to.status === "critical" ? "var(--color-critical)" : "var(--color-border-strong)";
            return (
              <line
                key={`${l.from}>${l.to}`}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke={color}
                strokeWidth={2}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
        </svg>

        {/* A dot just before the box that is depended on. */}
        {drawn.map((l) => {
          const a = POSITION[byId.get(l.from)!.role!];
          const b = POSITION[byId.get(l.to)!.role!];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const t =
            Math.abs(dx) >= Math.abs(dy)
              ? (Math.abs(dx) - HALF_W - 1.5) / Math.abs(dx)
              : (Math.abs(dy) - HALF_H - 2) / Math.abs(dy);
          const x = a.x + dx * t;
          const y = a.y + dy * t;
          const critical = byId.get(l.to)!.monitored && byId.get(l.to)!.status === "critical";
          return (
            <span
              key={`dot-${l.from}>${l.to}`}
              className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{
                left: `${x}%`,
                top: `${y}%`,
                backgroundColor: critical ? "var(--color-critical)" : "var(--color-text-muted)",
              }}
            />
          );
        })}

        {/* The parts. */}
        {placed.map((p) => {
          const pos = POSITION[p.role!];
          const color = STATUS_COLOR[p.monitored ? p.status : "unknown"] ?? STATUS_COLOR.unknown;
          const selected = p.id === selectedId;
          const isCause = causeIds.includes(p.id);
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelect?.(p.id)}
              className={cn(
                "absolute flex w-[26%] min-w-[130px] -translate-x-1/2 -translate-y-1/2 flex-col items-start gap-0.5 rounded-sm border bg-[var(--color-bg-surface)] px-2.5 py-1.5 text-left transition-colors",
                selected ? "ring-1 ring-[var(--color-accent)]" : "hover:border-[var(--color-text-muted)]",
                isCause && "ring-2 ring-[var(--color-critical)]",
              )}
              style={{ left: `${pos.x}%`, top: `${pos.y}%`, borderColor: color }}
            >
              {isCause && (
                <span className="absolute -top-2.5 left-2 rounded-xs bg-[var(--color-critical)] px-1.5 py-0.5 font-mono text-[11.5px] uppercase tracking-wider text-white">
                  Likely cause
                </span>
              )}
              <span className="label-caps text-[var(--color-text-muted)]">{SERVICE_ROLE_LABEL[p.role!]}</span>
              <span className="flex items-center gap-1.5 text-[16.5px] font-medium text-[var(--color-text-primary)]">
                <StatusDot status={p.monitored ? p.status : "unknown"} pulse={p.monitored && p.status === "critical"} />
                {serviceStatusLabel(p)}
              </span>
              {p.monitored && p.healthCheckUrl && (
                <span className="data-mono text-[13.5px] text-[var(--color-text-muted)]">{formatLatency(p.latencyMs)}</span>
              )}
            </button>
          );
        })}
      </div>
      <p className="mt-1 text-center text-[13.5px] text-[var(--color-text-muted)]">
        Lines run from a part to the thing it depends on (marked with a dot). A red line means that dependency is down.
      </p>
    </div>
  );
}
