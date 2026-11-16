import { forwardRef } from "react";
import type { CSSProperties, ReactNode } from "react";

// Console has no scroll reveals (design.md, Motion: still). These wrappers
// keep their names and props so every page keeps its markup, but they now
// render their content in place at once: nothing waits for a scroll, and
// nothing is ever left invisible.

interface RevealProps {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  /** Kept for compatibility; there is no delay any more. */
  delay?: number;
}

/** A plain block (formerly faded in on scroll). */
export function Reveal({ children, className, style }: RevealProps) {
  return (
    <div className={className} style={style}>
      {children}
    </div>
  );
}

interface StaggerGroupProps {
  children: ReactNode;
  className?: string;
}

/** A plain container for `StaggerItem` children (formerly staggered in). */
export function StaggerGroup({ children, className }: StaggerGroupProps) {
  return <div className={className}>{children}</div>;
}

interface StaggerItemProps {
  children: ReactNode;
  className?: string;
}

/** One item inside a `StaggerGroup`. Forwards its ref to the element. */
export const StaggerItem = forwardRef<HTMLDivElement, StaggerItemProps>(function StaggerItem(
  { children, className },
  ref,
) {
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
});
