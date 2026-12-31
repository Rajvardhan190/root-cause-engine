import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { cn } from "../../utils/cn";

type State = "ok" | "down";

interface Step {
  time: string;
  text: string;
  website: State;
  backend: State;
  database: State;
  /** The final frame highlights the conclusion. */
  conclusion?: boolean;
}

const STEPS: Step[] = [
  { time: "14:29", text: "Everything is running normally.", website: "ok", backend: "ok", database: "ok" },
  { time: "14:30", text: "The database stops answering.", website: "ok", backend: "ok", database: "down" },
  {
    time: "14:31",
    text: "The backend starts failing. It depends on the database.",
    website: "ok",
    backend: "down",
    database: "down",
  },
  {
    time: "14:32",
    text: "The website goes down. It depends on the backend.",
    website: "down",
    backend: "down",
    database: "down",
  },
  {
    time: "Result",
    text: "Likely cause: the database. It failed first, and everything above it depends on it.",
    website: "down",
    backend: "down",
    database: "down",
    conclusion: true,
  },
];

// How long each frame stays on screen (the conclusion stays longest).
const DWELL_MS = [1700, 1900, 1900, 1900, 4500];

function Box({ label, state, highlight }: { label: string; state: State; highlight: boolean }) {
  return (
    <div
      className={cn(
        "flex w-40 flex-col items-center gap-1 rounded-sm border bg-[var(--color-bg-surface)] px-2 py-3 text-center transition-colors duration-500",
        highlight && "ring-2 ring-[var(--color-accent)]",
      )}
      style={{ borderColor: state === "ok" ? "var(--color-healthy)" : "var(--color-critical)" }}
    >
      <span className="label-caps text-[var(--color-text-muted)]">{label}</span>
      <span
        className="font-mono text-[16px]"
        style={{ color: state === "ok" ? "var(--color-healthy-strong)" : "var(--color-critical-strong)" }}
      >
        {state === "ok" ? "Healthy" : "Down"}
      </span>
    </div>
  );
}

function Arrow() {
  return (
    <span aria-hidden="true" className="inline-block rotate-90 py-1 font-mono text-[19px] text-[var(--color-text-muted)] sm:rotate-0 sm:px-2 sm:py-0">
      →
    </span>
  );
}

/**
 * A small animated illustration of how a failure is traced to its cause: three
 * parts fail one after another, and because each depends on the next, the
 * one that failed first is named. It is clearly labeled as an illustration
 * with example times; it is not live data.
 */
export function CauseIllustration() {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (reduce) return;
    const timer = setTimeout(() => setIndex((i) => (i + 1) % STEPS.length), DWELL_MS[index]);
    return () => clearTimeout(timer);
  }, [index, reduce]);

  // With reduced motion, show the finished story instead of animating.
  const step = reduce ? STEPS[STEPS.length - 1] : STEPS[index];

  return (
    <div className="flex flex-col gap-4 rounded-md border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-5">
      <div className="flex items-center justify-between gap-3">
        <span className="label-caps text-[var(--color-text-secondary)]">How the cause is found</span>
        <span className="rounded-xs border border-dashed border-[var(--color-border-strong)] px-1.5 py-0.5 font-mono text-[14.5px] uppercase tracking-wider text-[var(--color-text-muted)]">
          Illustration · example times
        </span>
      </div>

      <div className="flex flex-col items-center justify-center sm:flex-row" aria-hidden="true">
        <Box label="Website" state={step.website} highlight={false} />
        <Arrow />
        <Box label="Backend" state={step.backend} highlight={false} />
        <Arrow />
        <Box label="Database" state={step.database} highlight={Boolean(step.conclusion)} />
      </div>
      <p className="text-center text-[15.5px] text-[var(--color-text-muted)]">
        An arrow means &ldquo;depends on&rdquo;. The website depends on the backend, which depends on the database.
      </p>

      <div className="min-h-[72px] rounded-sm bg-[var(--color-bg-raised)] px-4 py-3" aria-live="polite">
        <span className="mr-2 font-mono text-[17px] text-[var(--color-text-muted)]">{step.time}</span>
        <span
          className={cn(
            "text-[19px]",
            step.conclusion
              ? "font-medium text-[var(--color-text-primary)]"
              : "text-[var(--color-text-secondary)]",
          )}
        >
          {step.text}
        </span>
      </div>
    </div>
  );
}
