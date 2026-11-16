import { CheckCircle2 } from "lucide-react";
import type { ReactNode } from "react";
import { INCIDENTS_FIXTURE } from "../../data/incidents-mock";
import { INVESTIGATIONS_FIXTURE } from "../../data/rootcause-mock";
import { SIGNALS_FIXTURE } from "../../data/signals-mock";
import { StatusBadge } from "../ui/StatusBadge";
import { StatusDot } from "../ui/StatusDot";

// A static, illustrative snapshot of a real investigation for the
// marketing hero (NOT a live page), so it reads fixture data directly
// rather than going through the hooks/services layer. It reuses the same
// primitives (StatusBadge, StatusDot) and the same INC-4471 story every
// other page in the product tells, so what a visitor sees here is what
// they get after signing in.
const incident = INCIDENTS_FIXTURE.find((i) => i.id === "INC-4471")!;
const investigation = INVESTIGATIONS_FIXTURE.find((i) => i.incidentId === "INC-4471")!;
const topFactor = investigation.contributingFactors[0];
const signals = SIGNALS_FIXTURE.filter((s) => investigation.relatedSignalIds.includes(s.id)).slice(0, 3);

/** One entry on the investigation trail: a node on the spine, a label, the record. */
function TrailStep({
  index,
  label,
  last = false,
  children,
}: {
  index: number;
  label: string;
  last?: boolean;
  children: ReactNode;
}) {
  return (
    <li className="relative grid grid-cols-[28px_1fr] gap-x-3">
      {!last && (
        <span aria-hidden="true" className="absolute bottom-0 left-[13px] top-7 w-px bg-[var(--color-border-strong)]" />
      )}
      <span className="relative z-[1] flex h-7 w-7 items-center justify-center rounded-full border border-[var(--color-border-strong)] bg-[var(--color-bg-surface)] text-[14px] font-medium text-[var(--color-text-secondary)]">
        {index}
      </span>
      <div className={last ? "min-w-0" : "min-w-0 pb-4"}>
        <span className="block text-[15px] font-medium leading-7 text-[var(--color-text-muted)]">{label}</span>
        {children}
      </div>
    </li>
  );
}

/**
 * The hero's product preview: one investigation (incident, signals,
 * correlation, root cause) set as a trail on a spine, with the confidence
 * reading set large in the measured face.
 */
export function ProductPreview() {
  return (
    <figure className="w-full overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-surface)]">
      <div className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] bg-[var(--color-bg-deep)] px-4 py-2.5">
        <span className="text-[16.5px] font-medium text-[var(--color-text-secondary)]">Root Cause Investigation</span>
        <span className="font-mono text-[15px] text-[var(--color-secondary)]">{incident.id}</span>
      </div>

      <ol className="flex flex-col p-4 sm:p-5">
        <TrailStep index={1} label="Incident">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[19.5px] font-medium text-[var(--color-text-primary)]">{incident.title}</span>
            <StatusBadge status={incident.severity} />
          </div>
          <p className="mt-1 text-[16.5px] leading-snug text-[var(--color-text-muted)]">{incident.description}</p>
        </TrailStep>

        <TrailStep index={2} label="Signals">
          <ul className="flex flex-col divide-y divide-[var(--color-border)] rounded-md border border-[var(--color-border)] bg-[var(--color-bg-deep)]">
            {signals.map((signal) => (
              <li key={signal.id} className="flex items-center gap-2.5 px-3 py-1.5">
                <StatusDot status={signal.severity} />
                <span className="shrink-0 font-mono text-[15px] text-[var(--color-secondary)]">{signal.timestamp}</span>
                <span className="truncate text-[16px] text-[var(--color-text-secondary)]">{signal.description}</span>
              </li>
            ))}
          </ul>
        </TrailStep>

        <TrailStep index={3} label="Correlation">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <span className="reading text-[56px]">
              {topFactor.confidencePct}
              <span className="text-[28px] text-[var(--color-text-muted)]">%</span>
            </span>
            <span className="text-[16.5px] text-[var(--color-text-secondary)]">
              <span className="text-[var(--color-secondary)]">confidence</span>: signals across 3 services converge on
              one cause
            </span>
          </div>
        </TrailStep>

        <TrailStep index={4} label="Root Cause" last>
          <div className="flex items-start gap-2 rounded-md border border-[var(--color-border)] bg-[var(--color-healthy-muted)] px-3 py-2">
            <CheckCircle2 size={20} strokeWidth={1.75} aria-hidden="true" className="mt-1 shrink-0 text-[var(--color-healthy)]" />
            <span className="text-[18px] font-medium text-[var(--color-text-primary)]">{topFactor.description}</span>
          </div>
        </TrailStep>
      </ol>
    </figure>
  );
}
