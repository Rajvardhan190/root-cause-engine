import { ArrowDown, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Panel, PanelHeader, PanelBody } from "../ui/Panel";
import { Button } from "../ui/Button";
import type { DetectedCorrelation } from "../../types/overview";

interface CorrelationPanelProps {
  correlation: DetectedCorrelation;
}

/**
 * Detected Correlation: a preview of what the eventual Root Cause Engine
 * will surface — a signal chain plus a candidate contributing factor.
 * This is explicitly labeled as a correlation preview, not a finished
 * analysis, so it doesn't overstate what the system currently does.
 */
export function CorrelationPanel({ correlation }: CorrelationPanelProps) {
  const navigate = useNavigate();

  return (
    <Panel rail="info">
      <PanelHeader>
        <h2 className="text-[19.5px] font-medium text-[var(--color-text-primary)]">
          Detected Correlation
        </h2>
        <span className="rounded-xs bg-[var(--color-bg-raised)] px-1.5 py-0.5 font-mono text-[16px] uppercase tracking-wider text-[var(--color-text-muted)]">
          Preview
        </span>
      </PanelHeader>
      <PanelBody className="flex flex-col gap-5 md:flex-row md:items-start">
        {/* Signal chain */}
        <div className="flex shrink-0 flex-col items-start gap-1">
          {correlation.chain.map((service, i) => (
            <div key={service} className="flex flex-col items-start">
              <span className="rounded-xs border border-[var(--color-border-strong)] bg-[var(--color-bg-raised)] px-2.5 py-1 font-mono text-[18px] text-[var(--color-text-primary)]">
                {service}
              </span>
              {i < correlation.chain.length - 1 && (
                <ArrowDown
                  size={20}
                  strokeWidth={1.75}
                  className="my-0.5 ml-3 text-[var(--color-text-muted)]"
                />
              )}
            </div>
          ))}
        </div>

        {/* Factor + evidence */}
        <div className="min-w-0 flex-1">
          <span className="font-mono text-[16px] uppercase tracking-wider text-[var(--color-text-muted)]">
            Possible contributing factor
          </span>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <p className="text-[20px] font-medium text-[var(--color-text-primary)]">
              {correlation.factor}
            </p>
            <span className="font-mono text-[17px] text-[var(--color-info-strong)]">
              Confidence {correlation.confidencePct}%
            </span>
          </div>

          <ul className="mt-3 flex flex-col gap-1">
            {correlation.evidence.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2 text-[19px] text-[var(--color-text-secondary)]"
              >
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[var(--color-text-muted)]" />
                {item}
              </li>
            ))}
          </ul>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-3">
            <p className="text-[17px] text-[var(--color-text-muted)]">
              Correlation detected — investigation recommended. This is a preview of
              signal correlation, not a finished root-cause analysis.
            </p>
            <Button size="sm" variant="secondary" onClick={() => navigate("/root-cause?incident=INC-4471")}>
              <Search size={20} strokeWidth={1.75} />
              Investigate
            </Button>
          </div>
        </div>
      </PanelBody>
    </Panel>
  );
}
