import { motion, useReducedMotion } from "framer-motion";
import { useMemo } from "react";
import type { KeyboardEvent } from "react";
import type { DependencyEdge } from "../../types/dependency";
import type { Service } from "../../types/service";
import { EASE_OUT } from "../../lib/motion";
import {
  computeLayeredLayout,
  getDependedOnByChain,
  getDependsOnChain,
  getImpactHopDistances,
} from "../../utils/dependencyGraph";

interface DependencyGraphProps {
  services: Service[];
  edges: DependencyEdge[];
  selectedId: string;
  onSelectService: (id: string) => void;
}

const COLOR: Record<Service["status"], string> = {
  healthy: "var(--color-healthy)",
  warning: "var(--color-warning)",
  critical: "var(--color-critical)",
  info: "var(--color-info)",
  unknown: "var(--color-unknown)",
};

const NODE_W = 138;
const NODE_H = 46;
const COL_GAP = 210;
const ROW_GAP = 76;
const PAD = 32;

/**
 * The whole service dependency graph in one view, laid out left-to-right
 * by call depth (entry points on the left, the datastores everything
 * eventually reaches on the right) — "Service A -> Service B -> Database"
 * as a picture, not a sentence.
 *
 * Picking a service (from here or the list beside it) isolates its full
 * causal chain: everything it depends on, all the way down, plus
 * everything that depends on it, all the way up — the exact shape of
 * "what else could this touch" a root-cause investigation needs — and
 * dims the rest of the graph so the chain reads clearly. If the focused
 * service is itself unhealthy, a signal visibly travels outward along the
 * "depended on by" edges, hop by hop, to demonstrate how its failure
 * would actually propagate to callers.
 */
export function DependencyGraph({ services, edges, selectedId, onSelectService }: DependencyGraphProps) {
  const prefersReducedMotion = useReducedMotion();
  const serviceById = useMemo(() => new Map(services.map((s) => [s.id, s])), [services]);

  const layout = useMemo(
    () => computeLayeredLayout(services.map((s) => s.id), edges),
    [services, edges],
  );

  const layerCount = useMemo(() => {
    let max = 0;
    for (const node of layout.values()) max = Math.max(max, node.layer);
    return max + 1;
  }, [layout]);

  const maxLayerSize = useMemo(() => {
    let max = 1;
    for (const node of layout.values()) max = Math.max(max, node.layerSize);
    return max;
  }, [layout]);

  const width = PAD * 2 + Math.max(layerCount - 1, 0) * COL_GAP + NODE_W;
  const height = PAD * 2 + Math.max(maxLayerSize - 1, 0) * ROW_GAP + NODE_H;

  function positionOf(id: string): { x: number; y: number } {
    const node = layout.get(id);
    if (!node) return { x: PAD, y: PAD };
    const x = PAD + node.layer * COL_GAP;
    const blockHeight = (node.layerSize - 1) * ROW_GAP;
    const start = height / 2 - blockHeight / 2 - NODE_H / 2;
    return { x, y: start + node.indexInLayer * ROW_GAP };
  }

  const selectedService = serviceById.get(selectedId);
  const dependsOnChain = useMemo(() => getDependsOnChain(selectedId, edges), [selectedId, edges]);
  const dependedOnByChain = useMemo(
    () => getDependedOnByChain(selectedId, edges),
    [selectedId, edges],
  );
  const inChain = useMemo(
    () => new Set([...dependsOnChain, ...dependedOnByChain]),
    [dependsOnChain, dependedOnByChain],
  );
  const chainSize = inChain.size - 1;

  const isFailing = selectedService && selectedService.status !== "healthy" && selectedService.status !== "unknown";
  const impactHops = useMemo(
    () => (isFailing ? getImpactHopDistances(selectedId, edges) : new Map<string, number>()),
    [isFailing, selectedId, edges],
  );

  function handleKeyDown(e: KeyboardEvent<SVGGElement>, id: string) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelectService(id);
    }
  }

  return (
    <div className="glass-panel overflow-x-auto rounded-md border border-[var(--color-border)] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
        <p className="data-mono text-[17px] text-[var(--color-text-secondary)]">
          {selectedService?.name ?? selectedId}
          <span className="text-[var(--color-text-muted)]"> — chain of {Math.max(chainSize, 0)} services</span>
        </p>
        {isFailing && (
          <p className="data-mono flex items-center gap-1.5 text-[16.5px] text-[var(--color-critical-strong)]">
            <span
              className="inline-block h-1.5 w-1.5 rounded-full"
              style={{ background: "var(--color-critical)", boxShadow: "0 0 6px var(--color-critical)" }}
            />
            Simulating impact propagation from {selectedService?.name}
          </p>
        )}
      </div>

      <svg
        width={width}
        height={height}
        className="mx-auto"
        style={{ minWidth: 560 }}
        role="group"
        aria-label={`Dependency topology, focused on ${selectedService?.name ?? selectedId}. Each service below is a focusable, clickable node.`}
      >
        {/* Edges: dim by default, lit up when part of the isolated chain. */}
        {edges.map((edge) => {
          const from = positionOf(edge.from);
          const to = positionOf(edge.to);
          const x1 = from.x + NODE_W;
          const y1 = from.y + NODE_H / 2;
          const x2 = to.x;
          const y2 = to.y + NODE_H / 2;
          const edgeInChain = inChain.has(edge.from) && inChain.has(edge.to);
          const targetUnhealthy = serviceById.get(edge.to)?.status !== "healthy";
          const atRisk = edge.critical && targetUnhealthy && edgeInChain;
          return (
            <line
              key={edge.id}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={atRisk ? "var(--color-critical)" : edgeInChain ? "var(--color-accent)" : "var(--color-border-strong)"}
              strokeWidth={edgeInChain ? (atRisk ? 2 : 1.4) : 1}
              opacity={edgeInChain ? (atRisk ? 0.85 : 0.55) : 0.16}
              className={
                prefersReducedMotion || !edgeInChain
                  ? undefined
                  : atRisk
                    ? "flow-line"
                    : "flow-line-slow"
              }
            />
          );
        })}

        {/* Propagation pulses: only while the focused service is unhealthy, traveling from it outward to each caller, staggered by hop. */}
        {!prefersReducedMotion &&
          isFailing &&
          edges
            .filter((edge) => impactHops.has(edge.from) && impactHops.has(edge.to) && edge.to !== edge.from)
            .filter((edge) => (impactHops.get(edge.from) ?? 0) === (impactHops.get(edge.to) ?? 0) + 1)
            .map((edge) => {
              const from = positionOf(edge.to);
              const to = positionOf(edge.from);
              const x1 = from.x + NODE_W;
              const y1 = from.y + NODE_H / 2;
              const x2 = to.x;
              const y2 = to.y + NODE_H / 2;
              const hop = impactHops.get(edge.to) ?? 0;
              return (
                <motion.circle
                  key={`pulse-${edge.id}`}
                  r={3}
                  fill="var(--color-critical)"
                  style={{ filter: "drop-shadow(0 0 5px var(--color-critical))" }}
                  initial={{ cx: x1, cy: y1, opacity: 0 }}
                  animate={{ cx: [x1, x2], cy: [y1, y2], opacity: [0, 1, 1, 0] }}
                  transition={{ duration: 1.1, repeat: Infinity, ease: "linear", delay: hop * 0.35 }}
                />
              );
            })}

        {services.map((service) => {
          const pos = positionOf(service.id);
          const node = layout.get(service.id);
          const selected = service.id === selectedId;
          const dimmed = !inChain.has(service.id);
          const color = COLOR[service.status];
          return (
            <motion.g
              key={service.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: dimmed ? 0.28 : 1 }}
              transition={{ duration: 0.35, ease: EASE_OUT, delay: prefersReducedMotion ? 0 : (node?.layer ?? 0) * 0.05 }}
              transform={`translate(${pos.x}, ${pos.y})`}
              onClick={() => onSelectService(service.id)}
              onKeyDown={(e) => handleKeyDown(e, service.id)}
              className="cursor-pointer outline-none"
              role="button"
              tabIndex={0}
              aria-label={`${service.name}, ${service.status}${selected ? ", focused" : ""}`}
              aria-pressed={selected}
            >
              {selected && (service.status === "critical" || service.status === "warning") && (
                <motion.rect
                  width={NODE_W}
                  height={NODE_H}
                  rx={6}
                  fill="none"
                  stroke={color}
                  strokeWidth={2}
                  initial={{ opacity: 0.6, scale: 1 }}
                  animate={
                    prefersReducedMotion
                      ? { opacity: 0.6 }
                      : { opacity: [0.6, 0, 0.6], scale: [1, 1.3, 1] }
                  }
                  transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut" }}
                  style={{ transformOrigin: `${NODE_W / 2}px ${NODE_H / 2}px` }}
                />
              )}
              <rect
                width={NODE_W}
                height={NODE_H}
                rx={6}
                fill="var(--color-bg-raised)"
                stroke={color}
                strokeWidth={selected ? 2 : 1}
                style={selected ? { filter: `drop-shadow(0 0 8px ${color})` } : undefined}
              />
              <circle cx={14} cy={NODE_H / 2} r={3.5} fill={color} />
              <text
                x={26}
                y={NODE_H / 2 - 5}
                fill="var(--color-text-primary)"
                fontFamily="var(--font-mono)"
                fontSize={11}
                fontWeight={600}
              >
                {service.name.length > 15 ? `${service.name.slice(0, 14)}…` : service.name}
              </text>
              <text
                x={26}
                y={NODE_H / 2 + 11}
                fill="var(--color-text-muted)"
                fontFamily="var(--font-mono)"
                fontSize={9}
                letterSpacing={0.5}
              >
                {service.category.toUpperCase()}
              </text>
            </motion.g>
          );
        })}
      </svg>
    </div>
  );
}
