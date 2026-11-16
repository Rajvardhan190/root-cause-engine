import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, ExternalLink, Search } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { EASE_OUT } from "../../lib/motion";
import { cn } from "../../utils/cn";
import { Panel, PanelBody } from "../ui/Panel";
import { StatusBadge } from "../ui/StatusBadge";
import { Button } from "../ui/Button";
import { IncidentStageRail } from "./IncidentStageRail";
import type { Incident } from "../../types/overview";

interface IncidentListPanelProps {
  incidents: Incident[];
  /** Shown when the list is empty (defaults to the "no match" message). */
  emptyText?: string;
}

/**
 * Dense incident list: severity, title, live progression stage, affected
 * service, workflow status, and time all visible without opening a row.
 * Clicking a row expands it in place — a spring-height reveal, not a flat
 * toggle — surfacing the full stage rail, description, and both
 * investigation entry points (the full detail route and the Root Cause
 * workspace) without leaving the list. The full detail route
 * (`/incidents/:id`) stays one click away inside that expansion for
 * anyone who wants the dedicated page.
 */
export function IncidentListPanel({ incidents, emptyText }: IncidentListPanelProps) {
  const navigate = useNavigate();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (incidents.length === 0) {
    return (
      <Panel className="flex min-h-[200px] items-center justify-center">
        <p className="max-w-xl px-4 text-center text-[16px] text-[var(--color-text-muted)]">
          {emptyText ?? "No incidents match the current filters."}
        </p>
      </Panel>
    );
  }

  return (
    <Panel>
      {/* Column headers only make sense once the row is an actual grid (sm+);
          below that each incident renders as a stacked card instead. */}
      <div className="hidden grid-cols-[auto_1fr_auto_auto_auto_auto_auto] items-center gap-x-4 px-4 py-1.5 label-caps text-[var(--color-text-muted)] sm:grid">
        <span>Severity</span>
        <span>Incident</span>
        <span>Progression</span>
        <span>Service</span>
        <span>Status</span>
        <span className="text-right">Started</span>
        <span />
      </div>
      <PanelBody className="p-0">
        <div className="flex flex-col">
          {incidents.map((incident) => {
            const isOpen = expandedId === incident.id;
            // A live (unresolved) critical incident is the one case that
            // earns extra visual weight beyond the badge, per the brief's
            // "incidents should feel important" — a soft ambient glow and
            // a slightly heavier title, not just a red dot in a list.
            const isCriticalActive = incident.severity === "critical" && incident.workflowStatus !== "Resolved";

            return (
              <div
                key={incident.id}
                className="status-rail border-t border-[var(--color-border)] first:border-t-0"
                style={{ ["--rail-color" as string]: `var(--color-${incident.severity})` }}
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : incident.id)}
                  aria-expanded={isOpen}
                  className={cn(
                    "flex w-full flex-col gap-2 px-4 py-3 text-left transition-colors hover:bg-[var(--color-bg-raised)] sm:grid sm:grid-cols-[auto_1fr_auto_auto_auto_auto_auto] sm:items-center sm:gap-x-4 sm:gap-y-0 sm:py-2.5",
                    isCriticalActive && "glow-active",
                  )}
                  style={
                    isCriticalActive
                      ? ({ ["--glow-color" as string]: "var(--color-critical)" } as never)
                      : undefined
                  }
                >
                  {/* `sm:contents` unwraps this group at sm+ so its children become
                      direct grid items again, matching the header's columns
                      exactly; below sm it's a plain flex row (badge + title). */}
                  <div className="flex items-center gap-2 sm:contents">
                    <StatusBadge status={incident.severity} pulse={isCriticalActive} />
                    <span className="min-w-0 flex-1 sm:flex-none">
                      <span
                        className={cn(
                          "block truncate font-medium text-[var(--color-text-primary)]",
                          isCriticalActive ? "text-[17px]" : "text-[16px]",
                        )}
                      >
                        {incident.title}
                      </span>
                      <span className="data-mono text-[14.5px] text-[var(--color-text-muted)]">
                        {incident.id}
                        {incident.source === "sample" && (
                          <span className="ml-2 rounded-xs border border-dashed border-[var(--color-border-strong)] px-1 label-caps">
                            Sample
                          </span>
                        )}
                      </span>
                    </span>
                  </div>

                  <div className="hidden sm:block">
                    <IncidentStageRail incident={incident} variant="compact" className="w-[104px]" />
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pl-[26px] sm:contents sm:pl-0">
                    <span className="truncate data-mono text-[15.5px] text-[var(--color-text-secondary)]">
                      {incident.serviceName}
                    </span>
                    <span className="data-mono text-[15px] text-[var(--color-text-secondary)]">
                      {incident.workflowStatus}
                    </span>
                    <span className="whitespace-nowrap data-mono text-[15px] text-[var(--color-text-muted)] sm:justify-self-end">
                      {incident.startedAt}
                    </span>
                  </div>

                  <ChevronDown
                    size={21}
                    strokeWidth={1.75}
                    className={cn(
                      "hidden shrink-0 text-[var(--color-text-muted)] transition-transform duration-200 sm:block",
                      isOpen && "rotate-180",
                    )}
                  />
                </button>

                {/* Mobile-only: the grid column above is hidden below sm, so the
                    progression rail gets its own line under the title instead. */}
                <div className="px-4 pb-2 pl-[26px] sm:hidden">
                  <IncidentStageRail incident={incident} variant="compact" />
                </div>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      key="expand"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25, ease: EASE_OUT }}
                      style={{ overflow: "hidden" }}
                    >
                      <div className="flex flex-col gap-3 border-t border-[var(--color-border)] bg-[var(--color-bg-raised)] px-4 py-3.5 sm:pl-[26px]">
                        <IncidentStageRail incident={incident} variant="full" />
                        <p className="max-w-2xl text-[16px] leading-relaxed text-[var(--color-text-secondary)]">
                          {incident.description}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => navigate(`/incidents/${incident.id}`)}
                          >
                            <ExternalLink size={20} strokeWidth={1.75} />
                            Open full details
                          </Button>
                          {/* Always offered, per the brief — RootCausePage itself
                              handles the "not_started" case gracefully when no
                              investigation exists yet for this incident. */}
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => navigate(`/root-cause?incident=${incident.id}`)}
                          >
                            <Search size={20} strokeWidth={1.75} />
                            Investigate root cause
                          </Button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </PanelBody>
    </Panel>
  );
}
