import { cn } from "../../utils/cn";

interface LogoProps {
  size?: number;
  /** Renders the "Root-Cause Engine" wordmark next to the mark. */
  withWordmark?: boolean;
  className?: string;
}

/**
 * The one visual mark for the product — a jagged line reading like a
 * metric spiking and recovering. Shared between the app sidebar and the
 * marketing site so the same identity carries across both.
 */
export function Logo({ size = 16, withWordmark = false, className }: LogoProps) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2", className)}>
      <svg width={size} height={size} viewBox="0 0 32 32" className="shrink-0" aria-hidden="true">
        <path
          d="M6 22 L12 22 L14 14 L18 24 L20 10 L23 22 L26 22"
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {withWordmark && (
        <span className="truncate font-display text-[22.5px] font-bold uppercase tracking-tight text-[var(--color-accent)]">
          Root-Cause Engine
        </span>
      )}
    </span>
  );
}
