import { ArrowDown, CheckCircle2 } from "lucide-react";
import { motion } from "framer-motion";
import { INCIDENTS_FIXTURE } from "../../data/incidents-mock";
import { INVESTIGATIONS_FIXTURE } from "../../data/rootcause-mock";
import { SIGNALS_FIXTURE } from "../../data/signals-mock";
import { useTilt } from "../../hooks/useTilt";
import { Panel } from "../ui/Panel";
import { StatusBadge } from "../ui/StatusBadge";
import { StatusDot } from "../ui/StatusDot";

// A static, illustrative snapshot of a real investigation for the
// marketing hero — NOT a live page, so (unlike every real app page) it
// reads fixture data directly rather than going through the
// hooks/services layer. It intentionally reuses the exact same
// components (Panel, StatusBadge, StatusDot) and the exact same INC-4471
// story every other page in the product tells, so what a visitor sees
// here is what they'll actually get after signing in — not a mockup of a
// different, prettier product.
const incident = INCIDENTS_FIXTURE.find((i) => i.id === "INC-4471")!;
const investigation = INVESTIGATIONS_FIXTURE.find((i) => i.incidentId === "INC-4471")!;
const topFactor = investigation.contributingFactors[0];
const signals = SIGNALS_FIXTURE.filter((s) => investigation.relatedSignalIds.includes(s.id)).slice(0, 3);

function PreviewStep({
  index,
  label,
  delay,
  children,
}: {
  index: number;
  label: string;
  delay: string;
  children: React.ReactNode;
}) {
  return (
    <div className="animate-fade-up" style={{ animationDelay: delay }}>
      <div className="mb-1.5 flex items-center gap-2">
        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--color-bg-raised)] font-mono text-[13.5px] text-[var(--color-text-muted)]">
          {index}
        </span>
        <span className="font-mono text-[15px] uppercase tracking-wider text-[var(--color-text-muted)]">
          {label}
        </span>
      </div>
      {children}
    </div>
  );
}

function Connector() {
  return (
    <div className="flex justify-start pl-2">
      <ArrowDown size={20} strokeWidth={1.75} className="my-1 text-[var(--color-text-disabled)]" />
    </div>
  );
}

/**
 * The hero's "beautiful product preview": a condensed, real Root Cause
 * Engine investigation — Incident → Signals → Correlation → Root Cause —
 * rendered with the app's real UI primitives and real fixture data rather
 * than a generic illustration.
 */
export function ProductPreview() {
  const { ref: tiltRef, rotateX, rotateY, onMouseMove, onMouseLeave } = useTilt(2.5);

  return (
    <motion.div
      ref={tiltRef}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
      style={{ rotateX, rotateY, transformPerspective: 1400 }}
    >
      <Panel className="w-full overflow-hidden shadow-2xl shadow-black/40">
        <div className="flex items-center gap-1.5 border-b border-[var(--color-border)] bg-[var(--color-bg-raised)] px-4 py-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--color-critical)]/60" />
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--color-warning)]/60" />
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--color-healthy)]/60" />
          <span className="ml-2 font-mono text-[16.5px] text-[var(--color-text-muted)]">
            Root Cause Investigation — {incident.id}
          </span>
        </div>

        <div className="flex flex-col gap-3 p-4 sm:p-5">
        <PreviewStep index={1} label="Incident" delay="0ms">
          <div className="status-rail rounded-sm bg-[var(--color-bg-raised)] p-3" style={{ ["--rail-color" as string]: "var(--color-critical)" }}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[19.5px] font-medium text-[var(--color-text-primary)]">
                {incident.title}
              </span>
              <StatusBadge status={incident.severity} />
            </div>
            <p className="mt-1 text-[17px] text-[var(--color-text-secondary)]">{incident.description}</p>
          </div>
        </PreviewStep>

        <Connector />

        <PreviewStep index={2} label="Signals" delay="120ms">
          <div className="flex flex-col gap-1 rounded-sm border border-[var(--color-border)] bg-[var(--color-bg-raised)] p-2">
            {signals.map((signal) => (
              <div key={signal.id} className="flex items-center gap-2 px-1.5 py-1">
                <StatusDot status={signal.severity} />
                <span className="font-mono text-[16px] text-[var(--color-text-muted)]">
                  {signal.timestamp}
                </span>
                <span className="truncate text-[17px] text-[var(--color-text-secondary)]">
                  {signal.description}
                </span>
              </div>
            ))}
          </div>
        </PreviewStep>

        <Connector />

        <PreviewStep index={3} label="Correlation" delay="240ms">
          <div className="flex items-center gap-2 rounded-sm border border-[var(--color-info)]/30 bg-[var(--color-info-muted)] px-3 py-2">
            <span className="font-mono text-[16.5px] text-[var(--color-info-strong)]">
              {topFactor.confidencePct}% confidence
            </span>
            <span className="text-[17px] text-[var(--color-text-secondary)]">
              signals across 3 services converge on one cause
            </span>
          </div>
        </PreviewStep>

        <Connector />

        <PreviewStep index={4} label="Root Cause" delay="360ms">
          <div className="status-rail rounded-sm bg-[var(--color-healthy-muted)] p-3" style={{ ["--rail-color" as string]: "var(--color-healthy)" }}>
            <div className="flex items-start gap-2">
              <CheckCircle2 size={22} strokeWidth={1.75} className="mt-0.5 shrink-0 text-[var(--color-healthy-strong)]" />
              <span className="text-[19.5px] font-medium text-[var(--color-text-primary)]">
                {topFactor.description}
              </span>
            </div>
          </div>
        </PreviewStep>
        </div>
      </Panel>
    </motion.div>
  );
}
