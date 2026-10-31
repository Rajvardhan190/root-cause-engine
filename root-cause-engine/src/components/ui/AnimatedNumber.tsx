import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import { useEffect } from "react";
import { SPRING_SOFT } from "../../lib/motion";

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  className?: string;
  suffix?: string;
  prefix?: string;
}

function formatNumber(value: number, decimals: number): string {
  return value.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

/**
 * Spring-driven count-up/count-down for headline stats (System Health %,
 * root-cause confidence, service counts, entropy score, throughput). Values
 * transition instead of snapping between renders — this alone is most of
 * what makes the dashboard read as live telemetry rather than a static
 * screenshot. Callers should add `font-tabular` alongside their own
 * className so digit width doesn't jitter mid-animation.
 *
 * Renders the plain final value with no animation for
 * prefers-reduced-motion, per the app-wide MotionConfig contract.
 */
export function AnimatedNumber({ value, decimals = 0, className, suffix = "", prefix = "" }: AnimatedNumberProps) {
  const prefersReducedMotion = useReducedMotion();
  const motionValue = useMotionValue(value);
  const spring = useSpring(motionValue, SPRING_SOFT);
  const display = useTransform(spring, (latest) => `${prefix}${formatNumber(latest, decimals)}${suffix}`);

  useEffect(() => {
    motionValue.set(value);
  }, [value, motionValue]);

  if (prefersReducedMotion) {
    return (
      <span className={className}>
        {prefix}
        {formatNumber(value, decimals)}
        {suffix}
      </span>
    );
  }

  return <motion.span className={className}>{display}</motion.span>;
}
