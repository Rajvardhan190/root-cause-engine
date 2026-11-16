import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import type { ReactNode } from "react";
import { EASE_OUT } from "../../lib/motion";
import { Panel } from "./Panel";
import { cn } from "../../utils/cn";

interface DisclosureProps {
  title: string;
  /** Short description shown next to the title when collapsed. */
  description?: string;
  icon?: ReactNode;
  /** Rendered as a small trailing badge (e.g. a count) next to the title. */
  meta?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}

/**
 * Collapsed-by-default expandable section — the mechanism behind
 * "progressive disclosure" on the Root Cause result screen. Nothing here
 * is unavailable, it's just not shown until asked for: the panel body
 * only mounts once first expanded, and animates open/closed (height +
 * opacity) instead of the previous instant show/hide, so revealing a
 * section — especially several in a row, as on the Root Cause result
 * screen — reads as a deliberate reveal rather than a layout jump.
 */
export function Disclosure({ title, description, icon, meta, defaultOpen = false, children }: DisclosureProps) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();

  function toggle() {
    setOpen((prev) => !prev);
  }

  return (
    <Panel className="flex flex-col overflow-hidden">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--color-bg-raised)]"
      >
        {icon && <span className="shrink-0 text-[var(--color-text-muted)]">{icon}</span>}
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] font-medium text-[var(--color-text-primary)]">{title}</span>
          {description && !open && (
            <span className="block truncate text-[15.5px] text-[var(--color-text-secondary)]">
              {description}
            </span>
          )}
        </span>
        {meta}
        <ChevronDown
          size={22}
          strokeWidth={1.75}
          className={cn(
            "shrink-0 text-[var(--color-text-muted)] transition-transform duration-150",
            open && "rotate-180",
          )}
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="content"
            id={panelId}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: EASE_OUT }}
            style={{ overflow: "hidden" }}
          >
            <div className="border-t border-[var(--color-border)] p-4">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </Panel>
  );
}
