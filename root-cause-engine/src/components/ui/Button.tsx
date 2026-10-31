import { motion } from "framer-motion";
import type { ButtonHTMLAttributes } from "react";
import { TAP_SCALE } from "../../lib/motion";
import { cn } from "../../utils/cn";

type Variant = "primary" | "secondary" | "ghost";
type Size = "sm" | "md";

// A handful of DOM event props (drag/animation lifecycle) are typed
// incompatibly between React and Framer Motion's `motion.button` — omit
// them here since Button never uses them, rather than widening the props
// framer-motion accepts.
type NativeButtonProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "onDrag" | "onDragStart" | "onDragEnd" | "onAnimationStart" | "onAnimationEnd"
>;

interface ButtonProps extends NativeButtonProps {
  variant?: Variant;
  size?: Size;
}

// Obsidian Command component spec (DESIGN.md → Components → Buttons):
//   Primary: solid #00F0FF with black text. Hover applies a 1.05 scale
//            transform and a cyan outer glow.
//   Ghost:   transparent, 1px primary-color border; fills 10% primary on
//            hover.
// "Secondary" isn't a Stitch-defined variant — it extends the same
// glass/raised language used for cards elsewhere in the export.
const VARIANT_STYLES: Record<Variant, string> = {
  primary: "bg-[var(--color-accent)] text-black border border-transparent",
  secondary:
    "bg-[var(--color-bg-raised)] text-[var(--color-text-primary)] border border-[var(--color-border-strong)] hover:border-[var(--color-text-muted)]",
  ghost:
    "bg-transparent text-[var(--color-accent)] border border-[var(--color-accent)]/40 hover:bg-[var(--color-accent)]/10 hover:border-[var(--color-accent)]",
};

const SIZE_STYLES: Record<Size, string> = {
  sm: "h-7 px-2.5 text-[19px]",
  md: "h-8 px-3 text-[19.5px]",
};

/**
 * Primary CTA gets Stitch's signature move: a 1.05 hover scale plus a cyan
 * glow, backed off automatically for `prefers-reduced-motion` via
 * MotionConfig at the app root. Secondary/ghost stay flatter — the glow
 * is reserved for the one truly primary action per view, per DESIGN.md's
 * "Active Glow ... problem areas" elevation rule.
 */
export function Button({
  variant = "secondary",
  size = "md",
  className,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <motion.button
      whileHover={disabled || variant !== "primary" ? undefined : { scale: 1.05 }}
      whileTap={disabled ? undefined : TAP_SCALE}
      transition={{ duration: 0.15 }}
      disabled={disabled}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-sm font-medium transition-colors",
        "disabled:cursor-not-allowed disabled:opacity-40",
        variant === "primary" && "glow-hover",
        VARIANT_STYLES[variant],
        SIZE_STYLES[size],
        className,
      )}
      style={variant === "primary" ? ({ "--glow-color": "rgb(0 240 255 / 45%)" } as never) : undefined}
      {...props}
    />
  );
}
