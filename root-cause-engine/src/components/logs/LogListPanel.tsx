import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { Panel, PanelBody } from "../ui/Panel";
import { Button } from "../ui/Button";
import { StatusBadge } from "../ui/StatusBadge";
import type { LogEntry } from "../../types/log";
import { LOG_LEVEL_LABEL, LOG_LEVEL_STATUS } from "../../types/log";
import { EASE_OUT } from "../../lib/motion";
import { cn } from "../../utils/cn";

interface LogListPanelProps {
  logs: LogEntry[];
}

const MAX_VISIBLE = 300;

// Shared column template between the header and every row, so timestamp /
// level / service / request id / message line up like a real terminal.
const GRID_COLS = "grid-cols-[86px_92px_168px_92px_minmax(0,1fr)]";

// How many of the newest visible rows get an index-scaled entrance delay —
// capped so a 300-line page doesn't take seconds to finish cascading in.
const STAGGER_CAP = 28;
const STAGGER_STEP = 0.014;

/** Per-level row treatment: how hard a line should visually push back at the reader. */
const ROW_WEIGHT: Record<LogEntry["level"], { bg?: string; glow?: string; dim?: boolean }> = {
  critical: { bg: "bg-[var(--color-critical-muted)]/40", glow: "var(--color-critical)" },
  error: { bg: "bg-[var(--color-critical-muted)]/20", glow: "var(--color-critical)" },
  warn: { bg: "bg-[var(--color-warning-muted)]/10" },
  info: {},
  debug: { dim: true },
};

/**
 * Dense, monospace log viewer. Deliberately capped at MAX_VISIBLE rows —
 * a real log backend would paginate or virtualize; this fixture-backed
 * page just truncates with a note, which is honest about the limitation
 * rather than silently rendering everything.
 *
 * Rows carry real severity weight (left-edge glow + tinted background for
 * error/critical, dimmed for debug) instead of relying on the level badge
 * alone, animate in with a short cascading stagger, and reflow smoothly
 * (via `layout`) as filters narrow the set. error/critical rows also
 * expand inline to surface the request id and jump straight into the
 * service / traces / metrics views for that line's service — the log
 * line's own natural next step, rather than a fabricated stack trace this
 * data model doesn't carry.
 */
export function LogListPanel({ logs }: LogListPanelProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const navigate = useNavigate();

  if (logs.length === 0) {
    return (
      <Panel className="flex min-h-[200px] items-center justify-center">
        <p className="text-[16px] text-[var(--color-text-muted)]">
          No log lines match the current filters.
        </p>
      </Panel>
    );
  }

  const visible = logs.slice(0, MAX_VISIBLE);
  const mostRecentAlarmId = visible.find((l) => l.level === "critical" || l.level === "error")?.id;

  function goToService(service: string) {
    navigate(`/services?service=${service}`);
  }

  return (
    <Panel>
      <PanelBody className="p-0">
        <div className="overflow-x-auto">
          <div className="min-w-[680px]">
            <div
              className={cn(
                "grid items-center gap-x-3 border-b border-[var(--color-border)] px-4 py-1.5",
                GRID_COLS,
              )}
            >
              {["Time", "Level", "Service", "Request", "Message"].map((label) => (
                <span key={label} className="label-caps text-[14px] text-[var(--color-text-muted)]">
                  {label}
                </span>
              ))}
            </div>

            <AnimatePresence initial={true}>
              {visible.map((log, index) => {
                const expandable = log.level === "error" || log.level === "critical";
                const expanded = expandedId === log.id;
                const weight = ROW_WEIGHT[log.level];
                const delay = Math.min(index, STAGGER_CAP) * STAGGER_STEP;

                return (
                  <motion.div
                    key={log.id}
                    layout="position"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.28, ease: EASE_OUT, delay }}
                    className={cn(
                      "border-t border-[var(--color-border)] first:border-t-0",
                      weight.bg,
                      expanded && "bg-[var(--color-critical-muted)]/30",
                    )}
                    style={
                      weight.glow
                        ? { boxShadow: `inset 3px 0 10px -6px ${weight.glow}, inset 2px 0 0 0 ${weight.glow}` }
                        : undefined
                    }
                  >
                    {/*
                      Deliberately NOT a clickable row (role="button" on this
                      div previously nested around the real service-link
                      <button> below, which axe correctly flags as
                      "nested-interactive" — two independent interactive
                      elements, one inside the other, is ambiguous for
                      assistive tech). Expansion is triggered from the
                      message cell's own button instead, so there's exactly
                      one interactive element per logical action.
                    */}
                    <div
                      className={cn(
                        "grid items-baseline gap-x-3 px-4 py-2 data-mono text-[15.5px]",
                        GRID_COLS,
                        !expanded && "hover:bg-[var(--color-bg-raised)]",
                        weight.dim && "opacity-70",
                      )}
                    >
                      <span className="truncate text-[var(--color-text-muted)]">{log.timestamp}</span>
                      <span className="truncate">
                        <StatusBadge
                          status={LOG_LEVEL_STATUS[log.level]}
                          label={LOG_LEVEL_LABEL[log.level]}
                          pulse={log.id === mostRecentAlarmId}
                        />
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          goToService(log.service);
                        }}
                        title={`View ${log.service} in Services`}
                        className="group flex min-w-0 items-center gap-1 truncate text-left text-[var(--color-text-secondary)] hover:text-[var(--color-accent)] focus:outline-none focus-visible:text-[var(--color-accent)]"
                      >
                        <span className="truncate">{log.service}</span>
                        <ArrowUpRight
                          size={15}
                          strokeWidth={2}
                          className="shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
                        />
                      </button>
                      <span className="truncate text-[14.5px] text-[var(--color-text-muted)]">
                        {log.requestId ?? "—"}
                      </span>
                      {expandable ? (
                        <button
                          type="button"
                          onClick={() => setExpandedId(expanded ? null : log.id)}
                          title={log.message}
                          aria-expanded={expanded}
                          className="min-w-0 truncate text-left text-[var(--color-text-primary)] hover:text-[var(--color-text-primary)] focus:outline-none focus-visible:text-[var(--color-accent)]"
                        >
                          {log.message}
                        </button>
                      ) : (
                        <span
                          className="min-w-0 truncate text-[var(--color-text-primary)]"
                          title={log.message}
                        >
                          {log.message}
                        </span>
                      )}
                    </div>

                    <AnimatePresence initial={false}>
                      {expanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.18 }}
                          className="overflow-hidden border-t border-[var(--color-critical)]/30"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                            <div className="flex flex-col gap-1">
                              <span className="label-caps text-[var(--color-text-muted)]">Request ID</span>
                              <span className="data-mono text-[15.5px] text-[var(--color-text-primary)]">
                                {log.requestId ?? "—"}
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  goToService(log.service);
                                }}
                              >
                                View Service
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  navigate(`/traces?service=${log.service}`);
                                }}
                              >
                                View Traces
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  navigate(`/metrics?service=${log.service}`);
                                }}
                              >
                                View Metrics
                              </Button>
                              <Button size="sm" variant="primary" onClick={(e) => e.stopPropagation()}>
                                Create Ticket
                              </Button>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </div>
        {logs.length > MAX_VISIBLE && (
          <p className="border-t border-[var(--color-border)] px-4 py-2.5 text-center data-mono text-[14.5px] text-[var(--color-text-muted)]">
            Showing the {MAX_VISIBLE.toLocaleString("en-US")} most recent of{" "}
            {logs.length.toLocaleString("en-US")} matching lines. Narrow your filters to see more.
          </p>
        )}
      </PanelBody>
    </Panel>
  );
}
