import { useReducedMotion, useMotionValue, useSpring } from "framer-motion";
import { useRef, type MouseEvent } from "react";

/**
 * A gentle magnetic pull toward the cursor for a small number of standout
 * primary CTAs (the marketing hero's "Start Free Trial", Root Cause's
 * "Acknowledge"). Deliberately not wired into every button — this is a
 * once-or-twice-per-screen accent, not a global button behavior. No-ops
 * under prefers-reduced-motion.
 */
export function useMagnetic(strength = 0.3) {
  // Generic HTMLElement: this is usually attached to a wrapping <span> or
  // <div> around a Button rather than the button itself, since Button
  // already forwards its own whileHover/whileTap motion props.
  const ref = useRef<HTMLElement>(null);
  const prefersReducedMotion = useReducedMotion();
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 300, damping: 20, mass: 0.5 });
  const y = useSpring(rawY, { stiffness: 300, damping: 20, mass: 0.5 });

  function onMouseMove(e: MouseEvent<HTMLElement>) {
    if (prefersReducedMotion || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    rawX.set((e.clientX - rect.left - rect.width / 2) * strength);
    rawY.set((e.clientY - rect.top - rect.height / 2) * strength);
  }

  function onMouseLeave() {
    rawX.set(0);
    rawY.set(0);
  }

  return { ref, x, y, onMouseMove, onMouseLeave };
}
