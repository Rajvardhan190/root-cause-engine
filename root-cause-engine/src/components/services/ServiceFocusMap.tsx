import { ArrowDownToLine, ArrowUpFromLine } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import type { Variants } from "framer-motion";
import { InfoTooltip } from "../ui/InfoTooltip";
import { Panel, PanelHeader, PanelTitle } from "../ui/Panel";
import { StatusDot } from "../ui/StatusDot";
import { useDependencies } from "../../hooks/useDependencies";
import type { DependencyEdge } from "../../types/dependency";
import type { Service } from "../../types/service";
import { EASE_OUT } from "../../lib/motion";
import { formatErrorRate, formatLatency, formatThroughput } from "../../utils/services";
import { cn } from "../../utils/cn";

interface ServiceFocusMapProps {
  service: Service;
  serviceById: Map<string, Service>;
  onSelectService: (id: string) => void;
}

const COLOR: Record<Service["status"], string> = {
  healthy: "var(--color-healthy)",
  warning: "var(--color-warning)",
  critical: "var(--color-critical)",
  info: "var(--color-info)",
  unknown: "var(--color-unknown)",
};

const listVariants: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.05, delayChildren: 0.05 } },
};

const chipVariants: Variants = {
  hidden: { opacity: 0, x: -8 },
  visible: { opacity: 1, x: 0, transition: { duration: 0.3, ease: EASE_OUT } },
};

function DependencyChip({
  edge,
  otherId,
  serviceById,
  onSelectService,
}: {
  edge: DependencyEdge;
  otherId: string;
  serviceById: Map<string, Service>;
  onSelectService: (id: string) => void;
}) {
  const other = serviceById.get(otherId);
  const atRisk = edge.critical && !!other && other.status !== "healthy";

  return (
    <motion.button
      type="button"
      variants={chipVariants}
      onClick={() => onSelectService(otherId)}
      whileHover={{ x: 2 }}
      whileTap={{ scale: 0.97 }}
      transition={{ type: "spring", stiffness: 400, damping: 30 }}
      className={cn(
        "flex w-full items-center gap-2 rounded-sm border px-2.5 py-1.5 text-left transition-colors",
        atRisk
          ? "border-[var(--color-critical)]/50 bg-[var(--color-critical-muted)]"
          : "border-[var(--color-border)] bg-[var(--color-bg-raised)] hover:border-[var(--color-border-strong)]",
      )}
    >
      <StatusDot status={other?.status ?? "unknown"} pulse={atRisk} />
      <span className="min-w-0 flex-1 truncate text-[18px] text-[var(--color-text-secondary)]">
        {other?.name ?? otherId}
      </span>
      {edge.critical && (
        <span className="shrink-0 font-mono text-[13.5px] uppercase tracking-wide text-[var(--color-text-muted)]">
          critical
        </span>
      )}
    </motion.button>
  );
}

function FlowLine({ atRisk }: { atRisk: boolean }) {
  const prefersReducedMotion = useReducedMotion();
  const color = atRisk ? "var(--color-critical)" : "var(--color-accent)";
  return (
    <div className="flex h-full min-w-8 flex-1 items-center px-1">
      <svg width="100%" height="4" preserveAspectRatio="none" className="block overflow-visible">
        <line
          x1="0"
          y1="2"
          x2="100%"
          y2="2"
          stroke={color}
          strokeWidth={1.5}
          opacity={0.65}
          className={prefersReducedMotion ? undefined : atRisk ? "flow-line" : "flow-line-slow"}
        />
      </svg>
    </div>
  );
}

/**
 * Puts the selected service at the literal center of the page — the
 * brief's "the service should become the center of the visualization."
 * Real upstream/downstream dependency edges (from the same
 * `useDependencies` hook the Dependencies page uses) flow into a central
 * node for the selected service, colored and glowing by its live status,
 * with clicking any edge re-centering the map on that service.
 */
export function ServiceFocusMap({ service, serviceById, onSelectService }: ServiceFocusMapProps) {
  const prefersReducedMotion = useReducedMotion();
  const { upstream, downstream, loading } = useDependencies(service.id);
  const color = COLOR[service.status];

  const inboundAtRisk = downstream.some((edge) => {
    const caller = serviceById.get(edge.from);
    return edge.critical && !!caller && caller.status !== "healthy";
  });
  const outboundAtRisk = upstream.some((edge) => {
    const dep = serviceById.get(edge.to);
    return edge.critical && !!dep && dep.status !== "healthy";
  });

  return (
    <Panel key={service.id} rail={service.status} className="flex flex-col overflow-hidden">
      <PanelHeader>
        <div className="flex items-center gap-2">
          <PanelTitle>Focus map</PanelTitle>
          <InfoTooltip text="Shows which services call this one, and which ones it depends on, so you can see how a problem might spread." />
          <span className="font-mono text-[16px] text-[var(--color-text-muted)]">
            live traffic through {service.name}
          </span>
        </div>
        <span className="font-mono text-[16.5px] text-[var(--color-text-muted)]">
          {downstream.length} in &middot; {upstream.length} out
        </span>
      </PanelHeader>

      <motion.div
        variants={listVariants}
        initial="hidden"
        animate="visible"
        className="flex items-stretch gap-2 overflow-x-auto p-3"
      >
        <div className="flex w-44 shrink-0 flex-col gap-1.5">
          <div className="flex items-center gap-1.5 label-caps text-[var(--color-text-muted)]">
            <ArrowDownToLine size={16} strokeWidth={2} />
            <InfoTooltip text="Services that call this one. If one of them is having trouble, it could be why this service is seeing unusual traffic.">
              Depended on by
            </InfoTooltip>
          </div>
          {loading ? (
            <p className="font-mono text-[16.5px] text-[var(--color-text-muted)]">Loading&hellip;</p>
          ) : downstream.length === 0 ? (
            <p className="text-[17px] text-[var(--color-text-muted)]">No known callers.</p>
          ) : (
            downstream.map((edge) => (
              <DependencyChip
                key={edge.id}
                edge={edge}
                otherId={edge.from}
                serviceById={serviceById}
                onSelectService={onSelectService}
              />
            ))
          )}
        </div>

        <FlowLine atRisk={inboundAtRisk} />

        <div className="relative flex w-40 shrink-0 flex-col items-center justify-center gap-1.5 rounded-md border-2 px-3 py-4 text-center glass-panel">
          {service.status === "critical" && (
            <motion.span
              className="pointer-events-none absolute inset-0 rounded-md"
              style={{ border: `2px solid ${color}` }}
              initial={{ opacity: 0.6, scale: 1 }}
              animate={
                prefersReducedMotion ? { opacity: 0.6, scale: 1 } : { opacity: [0.6, 0, 0.6], scale: [1, 1.18, 1] }
              }
              transition={{ duration: 2, repeat: Infinity, ease: "easeOut" }}
            />
          )}
          <div
            className="pointer-events-none absolute inset-0 rounded-md"
            style={{ border: `2px solid ${color}`, filter: `drop-shadow(0 0 10px ${color})` }}
          />
          <span className="relative label-caps text-[var(--color-text-muted)]">Center</span>
          <span className="relative truncate text-[20px] font-semibold text-[var(--color-text-primary)]">
            {service.name}
          </span>
          <div className="relative flex flex-col gap-0.5 font-mono text-[16px] text-[var(--color-text-secondary)]">
            <span>{formatLatency(service.latencyMs)}</span>
            <span>{formatErrorRate(service.errorRatePct)}</span>
            <span>{formatThroughput(service.requestsPerSec)}</span>
          </div>
        </div>

        <FlowLine atRisk={outboundAtRisk} />

        <div className="flex w-44 shrink-0 flex-col gap-1.5">
          <div className="flex items-center gap-1.5 label-caps text-[var(--color-text-muted)]">
            <ArrowUpFromLine size={16} strokeWidth={2} />
            <InfoTooltip text="Services this one relies on to do its job. If one of these is down, it could be the real cause of this service's trouble.">
              Depends on
            </InfoTooltip>
          </div>
          {loading ? (
            <p className="font-mono text-[16.5px] text-[var(--color-text-muted)]">Loading&hellip;</p>
          ) : upstream.length === 0 ? (
            <p className="text-[17px] text-[var(--color-text-muted)]">No outgoing dependencies.</p>
          ) : (
            upstream.map((edge) => (
              <DependencyChip
                key={edge.id}
                edge={edge}
                otherId={edge.to}
                serviceById={serviceById}
                onSelectService={onSelectService}
              />
            ))
          )}
        </div>
      </motion.div>
    </Panel>
  );
}
