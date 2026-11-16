import { motion } from "framer-motion";
import type { ButtonHTMLAttributes } from "react";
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

// Terminal controls (design.md): primary is a square block of the phosphor
// green with dark ink; secondary is a 1px pale-ink border; ghost is the
// quiet third, a hairline border. State switches in one step, nothing scales.
const VARIANT_STYLES: Record<Variant, string> = {
  primary:
    "bg-[var(--color-accent)] text-[var(--color-accent-ink)] border border-[var(--color-accent)] hover:bg-[var(--color-accent-strong)] hover:border-[var(--color-accent-strong)]",
  secondary:
    "bg-transparent text-[var(--color-text-primary)] border border-[var(--color-text-secondary)] hover:bg-[var(--color-bg-raised)]",
  ghost:
    "bg-transparent text-[var(--color-text-primary)] border border-[var(--color-border-strong)] hover:bg-[var(--color-bg-surface)]",
};

const SIZE_STYLES: Record<Size, string> = {
  sm: "h-7 px-2.5 text-[19px]",
  md: "h-8 px-3 text-[19.5px]",
};

/** The shared button. Still under the pointer: only its colour answers. */
export function Button({
  variant = "secondary",
  size = "md",
  className,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <motion.button
      disabled={disabled}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-medium",
        "transition-[background-color,border-color,color] duration-100 [transition-timing-function:steps(1)]",
        "disabled:cursor-not-allowed disabled:opacity-40",
        VARIANT_STYLES[variant],
        SIZE_STYLES[size],
        className,
      )}
      {...props}
    />
  );
}
