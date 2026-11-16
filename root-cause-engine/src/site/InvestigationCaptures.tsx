import { INCIDENTS_FIXTURE } from "../data/incidents-mock";
import { INVESTIGATIONS_FIXTURE } from "../data/rootcause-mock";
import { SIGNALS_FIXTURE } from "../data/signals-mock";
import { StatusBadge } from "../components/ui/StatusBadge";
import { StatusDot } from "../components/ui/StatusDot";

// The product at work, built from the same INC-4471 sample story the app
// itself tells (fixture data: this is a preview, not a live page).
const incident = INCIDENTS_FIXTURE.find((i) => i.id === "INC-4471")!;
const investigation = INVESTIGATIONS_FIXTURE.find((i) => i.incidentId === "INC-4471")!;
const topFactor = investigation.contributingFactors[0];
const signals = SIGNALS_FIXTURE.filter((s) => investigation.relatedSignalIds.includes(s.id)).slice(0, 3);
// Oldest first: the order things failed in.
const failureOrder = [...signals].sort((a, b) => a.timestamp.localeCompare(b.timestamp));

/** One capture in the scrolling column: a numbered step and the screen it shows. */
function Capture({ step, label, children }: { step: string; label: string; children: React.ReactNode }) {
  return (
    <figure className="well flex min-h-[340px] flex-col">
      <figcaption className="flex items-center justify-between border-b border-[var(--color-border-strong)] px-5 py-3 text-[15px]">
        <span className="text-[var(--color-text-secondary)]">
          <span className="text-[var(--color-accent)]">{step}</span> {label}
        </span>
        <span className="text-[var(--color-text-muted)]">{incident.id}</span>
      </figcaption>
      <div className="flex flex-1 flex-col justify-center gap-4 p-6 sm:p-8">{children}</div>
    </figure>
  );
}

/**
 * Four captures of one investigation, symptom to cause: the incident opens,
 * the signals line up, the chain is traced, and the cause is named with how
 * sure it is.
 */
export function InvestigationCaptures() {
  const chain = [...failureOrder].reverse();
  return (
    <div className="flex min-w-0 flex-col gap-8">
      <Capture step="01" label="Incident">
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={incident.severity} />
          <span className="text-[15px] text-[var(--color-text-muted)]">started {incident.startedAt}</span>
        </div>
        <p className="text-[30px] font-medium leading-[1.15] text-[var(--color-text-primary)] [font-stretch:112.5%]">
          {incident.title}
        </p>
        <p className="max-w-[52ch] text-[17px] leading-relaxed text-[var(--color-text-secondary)]">{incident.description}</p>
      </Capture>

      <Capture step="02" label="Signals">
        <ul className="flex flex-col">
          {signals.map((signal) => (
            <li
              key={signal.id}
              className="grid grid-cols-[auto_auto_minmax(0,1fr)] items-baseline gap-x-4 border-b border-[var(--color-border)] py-3 last:border-b-0"
            >
              <StatusDot status={signal.severity} className="self-center" />
              <span className="text-[16px] text-[var(--color-accent)]">{signal.timestamp}</span>
              <span className="min-w-0">
                <span className="block text-[16px] text-[var(--color-text-primary)]">{signal.source}</span>
                <span className="block text-[15px] text-[var(--color-text-muted)]">{signal.description}</span>
              </span>
            </li>
          ))}
        </ul>
      </Capture>

      <Capture step="03" label="Chain">
        <pre className="overflow-x-auto text-[15px] leading-[1.8] text-[var(--color-text-muted)]">
          {chain.map((signal, i) => {
            const pad = "      ".repeat(Math.max(i - 1, 0));
            const first = i === chain.length - 1;
            return (
              <span key={signal.id}>
                {i > 0 && `${pad}  |\n${pad}  +-- `}
                <span className={first ? "text-[var(--color-accent)]" : "text-[var(--color-text-primary)]"}>
                  {signal.source}
                </span>
                {`  ${signal.timestamp}${first ? "  <- failed first" : ""}\n`}
              </span>
            );
          })}
        </pre>
        <p className="text-[15px] text-[var(--color-text-muted)]"># signals across 3 services converge on one cause</p>
      </Capture>

      <Capture step="04" label="Root Cause">
        <div className="flex items-baseline gap-3">
          <span className="reading text-[96px]">{topFactor.confidencePct}</span>
          <span className="text-[30px] text-[var(--color-text-muted)]">%</span>
        </div>
        <p className="text-[15px] text-[var(--color-text-muted)]"># confidence</p>
        <p className="diff-add px-4 py-3 text-[18px] font-medium">{topFactor.description}</p>
      </Capture>
    </div>
  );
}
