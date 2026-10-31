import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { SPRING_SNAPPY } from "../../lib/motion";
import { StatusDot } from "../ui/StatusDot";
import type { Signal } from "../../types/overview";

interface NotificationsPopoverProps {
  open: boolean;
  onClose: () => void;
  signals: Signal[];
  anchorRef: React.RefObject<HTMLButtonElement | null>;
}

/**
 * Recent warning/critical signals, in a small dropdown anchored to the
 * Topbar's bell button. Clicking one jumps to the service it came from.
 * This is what the notifications button actually does now — it used to
 * be a decorative button with no behavior.
 */
export function NotificationsPopover({ open, onClose, signals, anchorRef }: NotificationsPopoverProps) {
  const navigate = useNavigate();
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(e: PointerEvent) {
      const target = e.target as Node;
      if (popoverRef.current?.contains(target) || anchorRef.current?.contains(target)) return;
      onClose();
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose, anchorRef]);

  const notable = signals.filter((s) => s.severity === "critical" || s.severity === "warning");

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={popoverRef}
          role="menu"
          aria-label="Recent notifications"
          className="absolute right-4 top-[calc(var(--spacing-topbar)+4px)] z-40 w-80 overflow-hidden rounded-md border border-[var(--color-border-strong)] bg-[var(--color-bg-surface)] shadow-2xl"
          initial={{ opacity: 0, scale: 0.94, y: -8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: -6 }}
          transition={SPRING_SNAPPY}
          style={{ transformOrigin: "top right" }}
        >
          <div className="border-b border-[var(--color-border)] px-3 py-2">
            <span className="font-mono text-[16px] uppercase tracking-wider text-[var(--color-text-muted)]">
              Recent Signals
            </span>
          </div>
          {notable.length === 0 ? (
            <p className="px-3 py-4 text-[19px] text-[var(--color-text-muted)]">
              No warnings or critical signals right now.
            </p>
          ) : (
            <ul className="max-h-80 overflow-y-auto">
              {notable.map((signal) => (
                <li key={signal.id}>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      navigate(`/services?service=${signal.source}`);
                      onClose();
                    }}
                    className="flex w-full items-start gap-2.5 border-t border-[var(--color-border)] px-3 py-2.5 text-left transition-colors first:border-t-0 hover:bg-[var(--color-bg-raised)]"
                  >
                    <StatusDot status={signal.severity} className="mt-1.5" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span className="font-mono text-[16.5px] text-[var(--color-text-muted)]">
                          {signal.timestamp}
                        </span>
                        <span className="font-mono text-[16.5px] text-[var(--color-text-primary)]">
                          {signal.source}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[18px] text-[var(--color-text-secondary)]">
                        {signal.description}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
