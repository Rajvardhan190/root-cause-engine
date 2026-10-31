import { motion, useReducedMotion } from "framer-motion";
import { useMemo } from "react";
import { AnimatedNumber } from "../ui/AnimatedNumber";
import type { ContributingFactor } from "../../types/investigation";
import type { Signal } from "../../types/overview";

interface FailureTimelineProps {
  signals: Signal[];
  incidentStartedAt: string;
  topFactor?: ContributingFactor;
}

/**
 * Reconstructs the failure chronologically — the brief's "10:42:01 System
 * healthy -> 10:42:13 CPU begins increasing -> ... -> Root cause
 * identified" beat — from the investigation's own real signal feed and
 * incident start time, not fabricated timestamps. `relatedSignals` arrives
 * newest-first (matching every other feed in the app); this is the one
 * place that specifically needs oldest-first, since the whole point is
 * watching the failure unfold in the order it happened.
 */
export function FailureTimeline({ signals, incidentStartedAt, topFactor }: FailureTimelineProps) {
  const prefersReducedMotion = useReducedMotion();
  const chronological = useMemo(() => [...signals].sort((a, b) => a.timestamp.localeCompare(b.timestamp)), [signals]);

  if (chronological.length === 0 && !topFactor) return null;

  return (
    <div className="relative flex flex-col gap-0 pl-6">
      <div className="pointer-events-none absolute bottom-2 left-[7px] top-2 w-px bg-[var(--color-border-strong)]" />

      <TimelineRow
        index={0}
        prefersReducedMotion={prefersReducedMotion}
        dotColor="var(--color-text-muted)"
        time={incidentStartedAt}
        label="INCIDENT OPENED"
        description="System monitoring flags the first out-of-threshold signal below and opens an incident."
      />

      {chronological.map((signal, i) => (
        <TimelineRow
          key={signal.id}
          index={i + 1}
          prefersReducedMotion={prefersReducedMotion}
          dotColor={`var(--color-${signal.severity})`}
          time={signal.timestamp}
          label={signal.type.replace(/_/g, " ")}
          description={`${signal.source} — ${signal.description}`}
          pulse={signal.severity === "critical"}
        />
      ))}

      {topFactor && (
        <TimelineRow
          index={chronological.length + 1}
          prefersReducedMotion={prefersReducedMotion}
          dotColor="var(--color-accent)"
          time="NOW"
          label="ROOT CAUSE IDENTIFIED"
          description={topFactor.description}
          trailing={
            <span className="data-mono font-tabular text-[19.5px] font-bold text-[var(--color-accent)]">
              <AnimatedNumber value={topFactor.confidencePct} />%
            </span>
          }
          final
          glow
        />
      )}
    </div>
  );
}

function TimelineRow({
  index,
  prefersReducedMotion,
  dotColor,
  time,
  label,
  description,
  trailing,
  pulse = false,
  final: isFinal = false,
  glow = false,
}: {
  index: number;
  prefersReducedMotion: boolean | null;
  dotColor: string;
  time: string;
  label: string;
  description: string;
  trailing?: React.ReactNode;
  pulse?: boolean;
  final?: boolean;
  glow?: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -6 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.35, delay: prefersReducedMotion ? 0 : index * 0.08 }}
      className={`relative flex items-start gap-3 py-2.5 ${isFinal ? "" : "border-b border-[var(--color-border)]"}`}
    >
      <span
        className="absolute -left-6 top-3.5 h-2.5 w-2.5 shrink-0 rounded-full"
        style={{
          background: dotColor,
          boxShadow: glow ? `0 0 10px ${dotColor}` : pulse ? `0 0 6px ${dotColor}` : undefined,
        }}
      >
        {pulse && !prefersReducedMotion && (
          <span
            className="absolute inset-0 animate-ping rounded-full"
            style={{ background: dotColor, opacity: 0.6 }}
          />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="data-mono text-[16.5px] text-[var(--color-text-muted)]">{time}</span>
          <span
            className={`label-caps ${isFinal ? "text-[var(--color-accent)]" : "text-[var(--color-text-secondary)]"}`}
            style={{ fontSize: 10.5 }}
          >
            {label}
          </span>
        </div>
        <p
          className={`mt-0.5 text-[19px] leading-relaxed ${isFinal ? "text-[var(--color-text-primary)] font-medium" : "text-[var(--color-text-secondary)]"}`}
        >
          {description}
        </p>
      </div>
      {trailing}
    </motion.div>
  );
}
