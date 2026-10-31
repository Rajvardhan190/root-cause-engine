import { Info } from "lucide-react";
import type { ReactNode } from "react";

interface InfoTooltipProps {
  /** Plain-language explanation shown as a native browser tooltip on
   *  hover/focus, and exposed to screen readers via aria-label. */
  text: string;
  /** Optional label content to sit next to the icon. Omit to use
   *  InfoTooltip as a standalone icon — e.g. beside a heading element
   *  like PanelTitle, which can't be nested inside this component's
   *  wrapping span (an <h2> isn't valid inline content). */
  children?: ReactNode;
  className?: string;
}

/**
 * Wraps a label (a stat name, a column header, anything using jargon)
 * with a small info icon carrying a one-line plain-language explanation.
 * Uses the browser's native `title` tooltip rather than a floating-UI
 * dependency — no extra state, keyboard-focusable (Tab lands on the icon,
 * most browsers show the tooltip on focus too), and it never hides or
 * renames the real technical term, it just explains it in place.
 */
export function InfoTooltip({ text, children, className }: InfoTooltipProps) {
  return (
    <span className={className ? `inline-flex items-center gap-1 ${className}` : "inline-flex items-center gap-1"}>
      {children}
      <span
        title={text}
        aria-label={text}
        tabIndex={0}
        className="inline-flex cursor-help text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)] focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-1 focus-visible:outline-[var(--color-accent)]"
      >
        <Info size={14} strokeWidth={2} />
      </span>
    </span>
  );
}
