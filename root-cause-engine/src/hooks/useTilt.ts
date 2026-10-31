import { useReducedMotion, useMotionValue, useSpring } from "framer-motion";
import { useRef, type MouseEvent } from "react";

/**
 * Subtle cursor-reactive 3D tilt for a handful of hero surfaces (the Root
 * Cause prediction card, Overview stat tiles, the marketing product
 * preview) — never applied to dense list/grid items, where a dozen tilting
 * cards would read as noisy rather than premium. Capped at `maxDeg`
 * degrees, springs back to flat on mouse-leave, and no-ops entirely under
 * prefers-reduced-motion.
 */
export function useTilt(maxDeg = 5) {
  const ref = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const rotateX = useSpring(rawX, { stiffness: 260, damping: 24 });
  const rotateY = useSpring(rawY, { stiffness: 260, damping: 24 });

  function onMouseMove(e: MouseEvent<HTMLDivElement>) {
    if (prefersReducedMotion || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    rawY.set(px * maxDeg * 2);
    rawX.set(-py * maxDeg * 2);
  }

  function onMouseLeave() {
    rawX.set(0);
    rawY.set(0);
  }

  return { ref, rotateX, rotateY, onMouseMove, onMouseLeave };
}
