import { motion, useReducedMotion } from "framer-motion";
import { STAGE_COLOR_VARS, STAGE_LABELS, getIncidentStage, type StageIndex } from "./incidentStage";
import type { Incident } from "../../types/overview";
import { cn } from "../../utils/cn";

interface IncidentStageRailProps {
  incident: Incident;
  /** "compact" for dense list rows (bars only); "full" adds labels + a status line, for the detail view and expanded rows. */
  variant?: "compact" | "full";
  className?: string;
}

/**
 * Horizontal 5-stage progression rail. The current/peak stage glows and
 * pulses while the incident is still open — a live failure genuinely
 * reads as urgent — and settles to a calm, desaturated green once
 * `workflowStatus` is "Resolved", so the same rail also communicates
 * recovery instead of just freezing on the worst moment forever.
 */
export function IncidentStageRail({ incident, variant = "full", className }: IncidentStageRailProps) {
  const prefersReducedMotion = useReducedMotion();
  const stage = getIncidentStage(incident);

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="flex items-center gap-[3px]">
        {STAGE_LABELS.map((label, i) => {
          const reached = i <= stage.index;
          const isPeak = i === stage.index;
          const barColor = reached
            ? stage.resolved
              ? "var(--color-healthy)"
              : STAGE_COLOR_VARS[i as StageIndex]
            : "var(--color-border-strong)";
          return (
            <div key={label} className="relative flex-1">
              <div
                className="h-[3px] rounded-full transition-[background,opacity] duration-300"
                style={{ background: barColor, opacity: reached ? (stage.resolved ? 0.55 : 1) : 0.45 }}
              />
              {isPeak && !stage.resolved && (
                <motion.span
                  aria-hidden
                  className="absolute -top-[3px] left-1/2 h-[9px] w-[9px] -translate-x-1/2 rounded-full"
                  style={{ background: stage.color, boxShadow: `0 0 8px ${stage.color}` }}
                  animate={
                    prefersReducedMotion
                      ? undefined
                      : { scale: [1, 1.45, 1], opacity: [1, 0.55, 1] }
                  }
                  transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
                />
              )}
              {variant === "full" && (
                <span
                  className="label-caps mt-1.5 block text-center"
                  style={{
                    fontSize: 9,
                    lineHeight: "12px",
                    color: reached
                      ? stage.resolved
                        ? "var(--color-healthy-strong)"
                        : STAGE_COLOR_VARS[i as StageIndex]
                      : "var(--color-text-muted)",
                  }}
                >
                  {label}
                </span>
              )}
            </div>
          );
        })}
      </div>
      {variant === "full" && (
        <p className="data-mono text-[16.5px] text-[var(--color-text-muted)]">
          {stage.resolved ? (
            <span className="text-[var(--color-healthy-strong)]">
              Recovered to Normal — peaked at {stage.label}
            </span>
          ) : (
            <>
              Currently at <span style={{ color: stage.color }}>{stage.label}</span> · {incident.workflowStatus}
            </>
          )}
        </p>
      )}
    </div>
  );
}
