import { motion } from "framer-motion";
import { forwardRef } from "react";
import type { CSSProperties, ReactNode } from "react";
import { EASE_OUT, VIEWPORT_ONCE, fadeUp, staggerContainer } from "../../lib/motion";

interface RevealProps {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  /** Extra delay (seconds) — e.g. to offset a Reveal that sits right after a StaggerGroup. */
  delay?: number;
}

/**
 * Fades + slides a block up into place the first time it scrolls into
 * view. Used for standalone sections (a closing CTA, a page's status
 * strip) that don't need child-by-child staggering — see `StaggerGroup`/
 * `StaggerItem` for grids and lists.
 */
export function Reveal({ children, className, style, delay = 0 }: RevealProps) {
  return (
    <motion.div
      className={className}
      style={style}
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={VIEWPORT_ONCE}
      transition={{ duration: 0.45, ease: EASE_OUT, delay }}
    >
      {children}
    </motion.div>
  );
}

interface StaggerGroupProps {
  children: ReactNode;
  className?: string;
}

/**
 * Container for `StaggerItem` children (e.g. a card grid). Reveals them
 * with a short stagger the first time the group scrolls into view.
 */
export function StaggerGroup({ children, className }: StaggerGroupProps) {
  return (
    <motion.div
      className={className}
      variants={staggerContainer}
      initial="hidden"
      whileInView="visible"
      viewport={VIEWPORT_ONCE}
    >
      {children}
    </motion.div>
  );
}

interface StaggerItemProps {
  children: ReactNode;
  className?: string;
}

/**
 * One item inside a `StaggerGroup` — must be a direct child to inherit the
 * stagger timing. Forwards its ref (e.g. for scrollIntoView from an
 * external interaction) straight through to the underlying element.
 */
export const StaggerItem = forwardRef<HTMLDivElement, StaggerItemProps>(function StaggerItem(
  { children, className },
  ref,
) {
  return (
    <motion.div ref={ref} className={className} variants={fadeUp}>
      {children}
    </motion.div>
  );
});
