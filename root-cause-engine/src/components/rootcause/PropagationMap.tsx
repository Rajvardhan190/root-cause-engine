import { motion, useReducedMotion } from "framer-motion";
import type { Service } from "../../types/service";
import { EASE_OUT } from "../../lib/motion";

interface PropagationMapProps {
  serviceIds: string[];
  serviceById: Map<string, Service>;
  /** The service where the incident actually manifested — drawn with the failure ring. */
  originServiceId?: string;
  /** Clicking a node reveals the evidence tied to it, per the brief's "click a node in the causal graph to see why" interaction. */
  onSelectService?: (id: string) => void;
  highlightedServiceId?: string | null;
}

const COLOR: Record<Service["status"], string> = {
  healthy: "var(--color-healthy)",
  warning: "var(--color-warning)",
  critical: "var(--color-critical)",
  info: "var(--color-info)",
  unknown: "var(--color-unknown)",
};

const NODE = 56;
const GAP = 90;

/**
 * Failure propagation chain — the Stitch investigation screens'
 * "Trace Topology" / "Propagation Map": a left-to-right chain of the
 * services a failure passed through, with the originating node singled
 * out by a pulsing critical ring.
 *
 * The chain reveals in causal order (origin first, each hop outward after)
 * instead of appearing all at once, and the connecting lines carry a
 * traveling dash so the map reads as a signal actively propagating through
 * the system, not a static after-the-fact diagram.
 */
export function PropagationMap({
  serviceIds,
  serviceById,
  originServiceId,
  onSelectService,
  highlightedServiceId,
}: PropagationMapProps) {
  const prefersReducedMotion = useReducedMotion();
  if (serviceIds.length === 0) return null;

  // Extra horizontal padding: node labels are wider than NODE itself and
  // are center-anchored, so the first/last label would otherwise overflow
  // past the svg's own edge and get clipped by the scroll container.
  const PAD = 40;
  const width = Math.max(serviceIds.length * GAP - (GAP - NODE), NODE) + PAD * 2;
  const height = NODE + 40;
  const y = 10;

  return (
    <div className="overflow-x-auto">
      <svg width={width} height={height} className="mx-auto">
        {serviceIds.slice(0, -1).map((id, i) => {
          const fromCritical = serviceById.get(id)?.status === "critical";
          return (
            <line
              key={id}
              x1={PAD + i * GAP + NODE}
              y1={y + NODE / 2}
              x2={PAD + (i + 1) * GAP}
              y2={y + NODE / 2}
              stroke="var(--color-secondary)"
              strokeWidth={1.5}
              opacity={0.5}
              className={prefersReducedMotion ? undefined : fromCritical ? "flow-line" : "flow-line-slow"}
            />
          );
        })}
        {serviceIds.map((id, i) => {
          const service = serviceById.get(id);
          const isOrigin = id === originServiceId;
          const isHighlighted = id === highlightedServiceId;
          const color = COLOR[service?.status ?? "unknown"];
          return (
            // Static positioning lives on a plain <g> and the entrance
            // animation on a nested <motion.g> — putting both the raw SVG
            // `transform` attribute and framer-motion's own animated `x` on
            // the same element let framer-motion's transform management
            // clobber the grid position, collapsing every node onto the
            // same spot with overlapping labels.
            <g
              key={id}
              transform={`translate(${PAD + i * GAP}, ${y})`}
              onClick={onSelectService ? () => onSelectService(id) : undefined}
              onKeyDown={
                onSelectService
                  ? (e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectService(id);
                      }
                    }
                  : undefined
              }
              className={onSelectService ? "cursor-pointer outline-none" : undefined}
              role={onSelectService ? "button" : undefined}
              tabIndex={onSelectService ? 0 : undefined}
              aria-label={onSelectService ? `${service?.name ?? id}, view evidence` : undefined}
            >
              <motion.g
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4, ease: EASE_OUT, delay: i * 0.12 }}
              >
                {isHighlighted && (
                  <rect
                    x={-4}
                    y={-4}
                    width={NODE + 8}
                    height={NODE + 8}
                    rx={10}
                    fill="none"
                    stroke="var(--color-accent)"
                    strokeWidth={1.5}
                    strokeDasharray="3 3"
                  />
                )}
                {isOrigin && (
                  <motion.rect
                    width={NODE}
                    height={NODE}
                    rx={8}
                    fill="none"
                    stroke={color}
                    strokeWidth={2}
                    initial={{ opacity: 0.6 }}
                    animate={
                      prefersReducedMotion
                        ? { opacity: 0.6 }
                        : { opacity: [0.6, 0, 0.6], scale: [1, 1.35, 1] }
                    }
                    transition={{ duration: 2, repeat: Infinity, ease: "easeOut" }}
                    style={{ transformOrigin: `${NODE / 2}px ${NODE / 2}px` }}
                  />
                )}
                <rect
                  width={NODE}
                  height={NODE}
                  rx={8}
                  fill="var(--color-bg-raised)"
                  stroke={color}
                  strokeWidth={isOrigin ? 2.5 : 1.5}
                  style={isOrigin ? { filter: `drop-shadow(0 0 10px ${color})` } : undefined}
                />
                <circle cx={NODE / 2} cy={NODE / 2} r={4} fill={color} />
                <text
                  x={NODE / 2}
                  y={NODE + 16}
                  textAnchor="middle"
                  fill="var(--color-text-secondary)"
                  fontFamily="var(--font-mono)"
                  fontSize={9.5}
                >
                  {(service?.name ?? id).length > 11 ? `${(service?.name ?? id).slice(0, 10)}…` : (service?.name ?? id)}
                </text>
              </motion.g>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
