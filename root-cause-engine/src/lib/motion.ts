import type { Transition, Variants } from "framer-motion";

/**
 * Shared Framer Motion primitives — kept in one place so every entrance/
 * hover/tap animation in the app uses the same easing and timing instead of
 * each component inventing its own. Durations are deliberately short
 * (0.2–0.45s): this is a fast, technical product, not a slow marketing
 * showcase, so motion should read as "responsive," not "cinematic."
 *
 * Reduced-motion handling lives at the root (`<MotionConfig
 * reducedMotion="user">` in `App.tsx`), so every animation defined here is
 * automatically disabled for users who prefer it — nothing below needs its
 * own reduced-motion branch.
 */

/** Standard ease-out curve used for every entrance animation. */
export const EASE_OUT: Transition["ease"] = [0.16, 1, 0.3, 1];

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease: EASE_OUT },
  },
};

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.4, ease: EASE_OUT },
  },
};

/** Container that staggers its direct `fadeUp`/`fadeIn` children in on scroll or mount. */
export const staggerContainer: Variants = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.07, delayChildren: 0.03 },
  },
};

/** Default viewport config for scroll-triggered reveals: fire once, slightly before full entry. */
export const VIEWPORT_ONCE = { once: true, margin: "-60px" } as const;

/** Subtle press feedback for interactive controls — no hover-scale, matching this product's flat, restrained visual language. */
export const TAP_SCALE = { scale: 0.97 };

/** Slightly stronger press for larger tap targets (cards). */
export const TAP_SCALE_CARD = { scale: 0.985 };

export const PAGE_TRANSITION: Transition = { duration: 0.22, ease: EASE_OUT };

/** Snappier spring used for overlays (command palette, notifications) that
 *  should feel like they arrive with a touch of physical weight rather than
 *  a plain fade — reserved for chrome, not data panels. */
export const SPRING_SNAPPY: Transition = { type: "spring", stiffness: 420, damping: 32, mass: 0.7 };

/** Softer spring for count-up numbers and larger surfaces. */
export const SPRING_SOFT: Transition = { type: "spring", stiffness: 90, damping: 20, mass: 1 };
