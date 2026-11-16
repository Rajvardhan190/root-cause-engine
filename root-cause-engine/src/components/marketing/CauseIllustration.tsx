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

// How long each frame stays on screen before the next one.
const DWELL_MS = [1700, 1900, 1900, 1900];

function Box({ label, state, highlight }: { label: string; state: State; highlight: boolean }) {
  return (
    <div
      className={cn(
        "flex w-28 flex-col items-center gap-1 rounded-md border bg-[var(--color-bg-deep)] px-2 py-3 text-center transition-colors duration-200 sm:w-40",
        highlight && "outline outline-2 outline-offset-2 outline-[var(--color-accent)]",
      )}
      style={{ borderColor: state === "ok" ? "var(--color-healthy)" : "var(--color-critical)" }}
    >
      <span className="label-caps text-[var(--color-text-muted)]">{label}</span>
      <span
        className="text-[16px] font-medium"
        style={{ color: state === "ok" ? "var(--color-healthy-strong)" : "var(--color-critical-strong)" }}
      >
        {state === "ok" ? "Healthy" : "Down"}
      </span>
    </div>
  );
}

function Arrow() {
  return (
    <span aria-hidden="true" className="px-1 text-[19px] text-[var(--color-text-muted)] sm:px-2">
      →
    </span>
  );
}

/**
 * A small illustration of how a failure is traced to its cause: three parts
 * fail one after another, and because each depends on the next, the one that
 * failed first is named. It plays once and stops on the conclusion (a button
 * plays it again). It is clearly labeled as an illustration with example
 * times; it is not live data.
 */
export function CauseIllustration() {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  const last = STEPS.length - 1;

  useEffect(() => {
    if (reduce || index >= last) return;
    const timer = setTimeout(() => setIndex((i) => i + 1), DWELL_MS[index]);
    return () => clearTimeout(timer);
  }, [index, reduce, last]);

  // With reduced motion, show the finished story instead of animating.
  const step = reduce ? STEPS[last] : STEPS[index];

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-surface)] p-5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[17px] font-medium text-[var(--color-text-secondary)]">How the cause is found</span>
        <span className="rounded-sm border border-dashed border-[var(--color-border-strong)] px-2 py-0.5 text-[14.5px] text-[var(--color-text-muted)]">
          Illustration, example times
        </span>
      </div>

      <div className="flex items-center justify-center" aria-hidden="true">
        <Box label="Website" state={step.website} highlight={false} />
        <Arrow />
        <Box label="Backend" state={step.backend} highlight={false} />
        <Arrow />
        <Box label="Database" state={step.database} highlight={Boolean(step.conclusion)} />
      </div>
      <p className="text-center text-[15.5px] text-[var(--color-text-muted)]">
        An arrow means &ldquo;depends on&rdquo;. The website depends on the backend, which depends on the database.
      </p>

      <div className="flex min-h-[72px] items-start gap-3 rounded-md bg-[var(--color-bg-deep)] px-4 py-3" aria-live="polite">
        <span className="shrink-0 font-mono text-[17px] text-[var(--color-secondary)]">{step.time}</span>
        <span
          className={cn(
            "min-w-0 flex-1 text-[19px]",
            step.conclusion ? "font-medium text-[var(--color-text-primary)]" : "text-[var(--color-text-secondary)]",
          )}
        >
          {step.text}
        </span>
        {!reduce && index >= last && (
          <button
            type="button"
            onClick={() => setIndex(0)}
            className="shrink-0 whitespace-nowrap rounded-md border border-[var(--color-border-strong)] px-2.5 py-1 text-[15px] font-medium text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-bg-surface)]"
          >
            Play again
          </button>
        )}
      </div>
    </div>
  );
}
