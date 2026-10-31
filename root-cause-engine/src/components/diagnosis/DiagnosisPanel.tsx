import { useCallback, useEffect, useState } from "react";
import { Copy, Search } from "lucide-react";
import { Panel, PanelBody, PanelHeader, PanelTitle } from "../ui/Panel";
import { StatusDot } from "../ui/StatusDot";
import {
  fetchIncidentDiagnosis,
  type Diagnosis,
  type DiagnosisCause,
  type DiagnosisSuggestion,
} from "../../services/diagnosisApi";
import { cn } from "../../utils/cn";

interface DiagnosisPanelProps {
  incidentId: string;
  /** While true the analysis refreshes by itself (an open incident keeps changing). */
  live?: boolean;
}

const CONFIDENCE_LABEL: Record<string, string> = { high: "High confidence", medium: "Medium confidence", low: "Low confidence" };

const CONFIDENCE_STYLE: Record<string, string> = {
  high: "border-[var(--color-healthy)] text-[var(--color-healthy-strong)]",
  medium: "border-[var(--color-warning)] text-[var(--color-warning-strong)]",
  low: "border-[var(--color-border-strong)] text-[var(--color-text-muted)]",
};

const TYPE_TITLE: Record<DiagnosisSuggestion["type"], string> = {
  quick: "Quick fix (temporary)",
  proper: "Proper fix (permanent)",
  check: "Things to check",
};

const TYPE_ORDER: DiagnosisSuggestion["type"][] = ["quick", "proper", "check"];

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString();
}

function CopyableCommand({ command }: { command: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    // Strip a leading "Linux: " / "Windows (...): " label so only the command is copied.
    const plain = command.replace(/^[^:]{1,60}:\s+/, "");
    try {
      await navigator.clipboard.writeText(plain);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard can be blocked; the text is selectable.
    }
  }

  return (
    <div className="flex items-start gap-2">
      <code className="min-w-0 flex-1 break-words rounded-xs bg-[var(--color-bg-raised)] px-2 py-1 font-mono text-[15.5px] text-[var(--color-text-secondary)]">
        {command}
      </code>
      <button
        type="button"
        onClick={() => void copy()}
        aria-label="Copy command"
        className="shrink-0 rounded-xs border border-[var(--color-border-strong)] px-2 py-1 text-[14px] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
      >
        <Copy size={14} strokeWidth={1.75} className="inline" /> {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

function SuggestionBlock({ suggestion, note }: { suggestion: DiagnosisSuggestion; note: string }) {
  const isFix = suggestion.type !== "check";
  return (
    <details className="rounded-sm border border-[var(--color-border)]" open={suggestion.type === "quick"}>
      <summary className="flex cursor-pointer flex-wrap items-center gap-2 px-3 py-2 text-[18px] text-[var(--color-text-primary)]">
        <span className="label-caps text-[var(--color-text-muted)]">{TYPE_TITLE[suggestion.type]}</span>
        <span className="font-medium">{suggestion.title}</span>
      </summary>
      <div className="flex flex-col gap-2 border-t border-[var(--color-border)] px-3 py-3">
        {isFix && (
          <p className="rounded-xs border border-dashed border-[var(--color-border-strong)] px-2 py-1 text-[14.5px] text-[var(--color-text-muted)]">
            {note}
          </p>
        )}
        <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-[17.5px] leading-relaxed text-[var(--color-text-secondary)]">
          {suggestion.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        {suggestion.commands.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <span className="label-caps text-[var(--color-text-muted)]">Example commands (adapt before using)</span>
            {suggestion.commands.map((c) => (
              <CopyableCommand key={c} command={c} />
            ))}
          </div>
        )}
        {suggestion.note && <p className="text-[16px] italic text-[var(--color-text-muted)]">{suggestion.note}</p>}
      </div>
    </details>
  );
}

function CauseBlock({ cause, note, primary }: { cause: DiagnosisCause; note: string; primary: boolean }) {
  const ordered = [...cause.suggestions].sort((a, b) => TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type));
  return (
    <div className={cn("flex flex-col gap-3 rounded-sm border p-4", primary ? "border-[var(--color-accent)]" : "border-[var(--color-border)]")}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[21px] font-medium text-[var(--color-text-primary)]">{cause.serviceName}</span>
        <span
          className={cn(
            "rounded-xs border px-1.5 py-0.5 font-mono text-[13.5px] uppercase tracking-wider",
            CONFIDENCE_STYLE[cause.confidence],
          )}
        >
          {CONFIDENCE_LABEL[cause.confidence]} · {cause.confidencePct}%
        </span>
      </div>

      <div>
        <h3 className="label-caps mb-1.5 text-[var(--color-text-muted)]">What we saw</h3>
        <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[17.5px] leading-relaxed text-[var(--color-text-secondary)]">
          {cause.reasoning.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="label-caps text-[var(--color-text-muted)]">What you can try</h3>
        {ordered.map((s) => (
          <SuggestionBlock key={`${s.type}-${s.title}`} suggestion={s} note={note} />
        ))}
      </div>
    </div>
  );
}

/**
 * The automatic root-cause analysis of one incident: the likely cause with a
 * confidence level, the evidence behind it, what else was affected, a timeline,
 * and suggested fixes. It is a best guess, labeled as such, and nothing in it
 * is ever run automatically.
 */
export function DiagnosisPanel({ incidentId, live = false }: DiagnosisPanelProps) {
  const [diagnosis, setDiagnosis] = useState<Diagnosis | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    fetchIncidentDiagnosis(incidentId)
      .then((d) => {
        setDiagnosis(d);
        setError(null);
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load the analysis."))
      .finally(() => setLoading(false));
  }, [incidentId]);

  useEffect(() => {
    load();
    if (!live) return;
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [load, live]);

  return (
    <Panel>
      <PanelHeader>
        <div className="flex items-center gap-2">
          <Search size={20} strokeWidth={1.75} className="text-[var(--color-accent-strong)]" />
          <PanelTitle>Root cause analysis</PanelTitle>
        </div>
        <span className="rounded-xs border border-dashed border-[var(--color-border-strong)] px-1.5 py-0.5 font-mono text-[13.5px] uppercase tracking-wider text-[var(--color-text-muted)]">
          Automatic · best guess
        </span>
      </PanelHeader>

      <PanelBody className="flex flex-col gap-4">
        {loading && !diagnosis && (
          <p className="font-mono text-[18px] text-[var(--color-text-muted)]">Analysing&hellip;</p>
        )}
        {error && !diagnosis && <p className="text-[17.5px] text-[var(--color-critical-strong)]">{error}</p>}

        {diagnosis && (
          <>
            <div className="flex flex-col gap-1.5">
              <h2 className="text-[26px] font-medium leading-tight text-[var(--color-text-primary)]">{diagnosis.headline}</h2>
              <p className="max-w-3xl text-[18.5px] leading-relaxed text-[var(--color-text-secondary)]">{diagnosis.summary}</p>
              {diagnosis.state === "limited" && (
                <p className="rounded-sm border border-[var(--color-warning)]/50 px-3 py-2 text-[16.5px] text-[var(--color-warning-strong)]">
                  This answer is limited: the chain around this part is incomplete, or something it depends on isn&rsquo;t
                  connected. Connecting the missing parts makes the next analysis more certain.
                </p>
              )}
            </div>

            {diagnosis.causes.map((cause, i) => (
              <CauseBlock key={cause.serviceId} cause={cause} note={diagnosis.suggestionNote} primary={i === 0} />
            ))}

            {diagnosis.affected.length > 0 && (
              <div>
                <h3 className="label-caps mb-1.5 text-[var(--color-text-muted)]">Also affected</h3>
                <ul className="flex flex-col divide-y divide-[var(--color-border)] rounded-sm border border-[var(--color-border)]">
                  {diagnosis.affected.map((a) => (
                    <li key={a.serviceId} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-2 text-[17.5px]">
                      <StatusDot status={a.recoveredAt ? "healthy" : "critical"} />
                      <span className="font-medium text-[var(--color-text-primary)]">{a.serviceName}</span>
                      <span className="text-[var(--color-text-secondary)]">{a.because}</span>
                      <span className="ml-auto font-mono text-[15px] text-[var(--color-text-muted)]">
                        failed {formatTime(a.failedAt)}
                        {a.recoveredAt ? ` · recovered ${formatTime(a.recoveredAt)}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {diagnosis.timeline.length > 0 && (
              <div>
                <h3 className="label-caps mb-1.5 text-[var(--color-text-muted)]">Timeline</h3>
                <ul className="flex flex-col gap-1 border-l border-[var(--color-border-strong)] pl-4">
                  {diagnosis.timeline.map((t, i) => (
                    <li key={`${t.at}-${i}`} className="text-[17.5px] text-[var(--color-text-secondary)]">
                      <span className="mr-2 font-mono text-[15.5px] text-[var(--color-text-muted)]">{formatTime(t.at)}</span>
                      {t.text}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <p className="border-t border-[var(--color-border)] pt-3 text-[15px] text-[var(--color-text-muted)]">
              {diagnosis.disclaimer}
            </p>
          </>
        )}
      </PanelBody>
    </Panel>
  );
}
