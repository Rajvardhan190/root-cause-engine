import type { ReactNode } from "react";
import { INCIDENTS_FIXTURE } from "../../data/incidents-mock";
import { INVESTIGATIONS_FIXTURE } from "../../data/rootcause-mock";
import { SIGNALS_FIXTURE } from "../../data/signals-mock";
import { StatusBadge } from "../ui/StatusBadge";

// A static, illustrative snapshot of a real investigation for the
// marketing hero (NOT a live page), so it reads fixture data directly
// rather than going through the hooks/services layer. It tells the same
// INC-4471 story every other page in the product tells, so what a visitor
// sees here is what they get after signing in.
const incident = INCIDENTS_FIXTURE.find((i) => i.id === "INC-4471")!;
const investigation = INVESTIGATIONS_FIXTURE.find((i) => i.incidentId === "INC-4471")!;
const topFactor = investigation.contributingFactors[0];
const signals = SIGNALS_FIXTURE.filter((s) => investigation.relatedSignalIds.includes(s.id)).slice(0, 3);
// The same three signals, oldest first: the order things failed in.
const failureOrder = [...signals].sort((a, b) => a.timestamp.localeCompare(b.timestamp));

/** One block of the session: a `# comment` line, then its output. */
function Block({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[15px] text-[var(--color-text-muted)]"># {label}</span>
      {children}
    </div>
  );
}

/**
 * The hero's product preview, set as a shell session in a well: the
 * incident, its signals, the chain they trace (drawn in + - |, symptom at
 * the top and the part that failed first at the bottom), the confidence
 * reading at size, and the root cause on the green wash.
 */
export function ProductPreview() {
  // The chain, symptom first: each step hangs off the one above it.
  const chain = [...failureOrder].reverse();
  return (
    <figure className="well w-full overflow-hidden">
      <div className="flex items-center justify-between gap-3 border-b border-[var(--color-border-strong)] px-4 py-2.5 text-[15.5px]">
        <span className="text-[var(--color-text-secondary)]">Root Cause Investigation</span>
        <span className="text-[var(--color-accent)]">{incident.id}</span>
      </div>

      <div className="flex flex-col gap-5 p-4 sm:p-5">
        <Block label="Incident">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[18px] font-medium text-[var(--color-text-primary)]">{incident.title}</span>
            <StatusBadge status={incident.severity} />
          </div>
          <p className="text-[15.5px] leading-snug text-[var(--color-text-muted)]">{incident.description}</p>
        </Block>

        <Block label="Signals">
          <pre className="overflow-x-auto font-mono text-[15px] leading-[1.7] text-[var(--color-text-muted)]">
            {chain.map((signal, i) => {
              const pad = "      ".repeat(Math.max(i - 1, 0));
              const first = i === chain.length - 1;
              return (
                <span key={signal.id}>
                  {i > 0 && `${pad}  |
${pad}  +-- `}
                  <span className={first ? "text-[var(--color-accent)]" : "text-[var(--color-text-primary)]"}>
                    {signal.source}
                  </span>
                  {`  ${signal.timestamp}${first ? "  <- failed first" : ""}
`}
                  {`${i > 0 ? pad + "      " : "  "}${signal.description}
`}
                </span>
              );
            })}
          </pre>
        </Block>

        <Block label="Correlation">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <span className="reading text-[52px] text-[var(--color-text-primary)]">
              {topFactor.confidencePct}
              <span className="text-[26px] text-[var(--color-text-muted)]">%</span>
            </span>
            <span className="text-[15.5px] text-[var(--color-text-secondary)]">
              confidence: signals across 3 services converge on one cause
            </span>
          </div>
        </Block>

        <Block label="Root Cause">
          <p className="diff-add px-3 py-2 text-[16.5px] font-medium">{topFactor.description}</p>
        </Block>
      </div>
    </figure>
  );
}
