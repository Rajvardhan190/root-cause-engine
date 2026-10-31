import { motion } from "framer-motion";
import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { StaggerGroup, StaggerItem } from "../motion/Reveal";
import { AnimatedNumber } from "../ui/AnimatedNumber";
import { Panel, PanelBody, PanelHeader, PanelTitle } from "../ui/Panel";
import { cn } from "../../utils/cn";
import type { ContributingFactor } from "../../types/investigation";
import type { Service } from "../../types/service";

interface ContributingFactorsPanelProps {
  factors: ContributingFactor[];
  serviceById: Map<string, Service>;
  /** A service just picked in the propagation map above — scrolls to and
   *  highlights whichever factor(s) implicate it, answering "why is this
   *  node part of the chain" on click rather than making the reader
   *  re-scan every factor's evidence list themselves. */
  highlightedServiceId?: string | null;
}

/**
 * Ranked list of candidate contributing factors — the shape a real
 * correlation engine's output would take (a claim, a confidence score,
 * supporting evidence, related services). Sorted by confidence so the
 * most likely explanation leads.
 */
export function ContributingFactorsPanel({
  factors,
  serviceById,
  highlightedServiceId,
}: ContributingFactorsPanelProps) {
  const navigate = useNavigate();
  const highlightRefs = useRef(new Map<string, HTMLDivElement>());

  useEffect(() => {
    if (!highlightedServiceId) return;
    const match = factors.find((f) => f.relatedServiceIds.includes(highlightedServiceId));
    if (match) {
      highlightRefs.current.get(match.id)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [highlightedServiceId, factors]);

  if (factors.length === 0) {
    return (
      <Panel className="flex min-h-[160px] items-center justify-center">
        <p className="text-[19px] text-[var(--color-text-muted)]">
          No contributing factors identified yet.
        </p>
      </Panel>
    );
  }

  const sorted = [...factors].sort((a, b) => b.confidencePct - a.confidencePct);

  return (
    <Panel className="flex flex-col">
      <PanelHeader>
        <PanelTitle>Contributing Factors</PanelTitle>
        <span className="rounded-full bg-[var(--color-bg-raised)] px-2 py-0.5 label-caps text-[var(--color-text-muted)]">
          Preview
        </span>
      </PanelHeader>
      <PanelBody className="p-0">
        <StaggerGroup className="flex flex-col gap-4 p-4">
          {sorted.map((factor, index) => (
            <StaggerItem
              key={factor.id}
              ref={(el) => {
                if (el) highlightRefs.current.set(factor.id, el);
                else highlightRefs.current.delete(factor.id);
              }}
              className={cn(
                "flex flex-col gap-2 rounded-sm border-b border-[var(--color-border)] pb-4 transition-colors last:border-b-0 last:pb-0",
                highlightedServiceId &&
                  factor.relatedServiceIds.includes(highlightedServiceId) &&
                  "-mx-2 border-b-transparent bg-[var(--color-accent-muted)] px-2 py-2",
              )}
            >
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="font-mono text-[16.5px] text-[var(--color-text-muted)]">#{index + 1}</span>
                <p className="text-[20px] font-medium text-[var(--color-text-primary)]">
                  {factor.description}
                </p>
                <span className="font-mono font-tabular text-[17px] text-[var(--color-info-strong)]">
                  Confidence <AnimatedNumber value={factor.confidencePct} />%
                </span>
              </div>

              <ul className="flex flex-col gap-1">
                {factor.evidence.map((item, evidenceIndex) => (
                  <motion.li
                    key={item}
                    initial={{ opacity: 0, x: -4 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3, delay: 0.15 + evidenceIndex * 0.06 }}
                    className="flex items-start gap-2 text-[19px] text-[var(--color-text-secondary)]"
                  >
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[var(--color-text-muted)]" />
                    {item}
                  </motion.li>
                ))}
              </ul>

              {factor.relatedServiceIds.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {factor.relatedServiceIds.map((id) => {
                    const service = serviceById.get(id);
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => navigate(`/services?service=${id}`)}
                        className="rounded-xs border border-[var(--color-border-strong)] bg-[var(--color-bg-raised)] px-2 py-1 font-mono text-[16.5px] text-[var(--color-text-secondary)] transition-colors hover:border-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]"
                      >
                        {service?.name ?? id}
                      </button>
                    );
                  })}
                </div>
              )}
            </StaggerItem>
          ))}
        </StaggerGroup>
      </PanelBody>
    </Panel>
  );
}
