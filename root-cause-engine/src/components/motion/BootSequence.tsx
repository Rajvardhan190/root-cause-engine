import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";
import { ShaderBackground } from "../effects/ShaderBackground";

const BOOT_LINES = [
  "INITIALIZING ROOT-CAUSE ENGINE",
  "CONNECTING TELEMETRY STREAMS",
  "MAPPING SERVICE DEPENDENCIES",
  "CORRELATION ENGINE ONLINE",
];

const SESSION_KEY = "rce.boot-seen";
const LINE_INTERVAL_MS = 300;
const HOLD_MS = 500;

function hasSeenBoot(): boolean {
  try {
    return window.sessionStorage.getItem(SESSION_KEY) === "1";
  } catch {
    // sessionStorage unavailable (privacy mode, etc.) — show it every load
    // rather than fail; it's a two-second cosmetic sequence either way.
    return false;
  }
}

function markBootSeen(): void {
  try {
    window.sessionStorage.setItem(SESSION_KEY, "1");
  } catch {
    // Nothing to fall back to — see hasSeenBoot above.
  }
}

/**
 * A short, skippable "system coming online" intro shown once per browser
 * session (not once per route — sessionStorage-gated, so navigating
 * around the app never re-triggers it, only a fresh tab does). Purely
 * decorative: the real app mounts and loads underneath it regardless, so
 * this never delays or blocks actual functionality — it's a two-second
 * curtain, not a loading gate.
 *
 * Entirely skipped (renders nothing, marks itself seen) under
 * prefers-reduced-motion, and dismissible early with any click or keypress
 * so it never becomes an obstacle for a returning or impatient user.
 */
export function BootSequence() {
  const prefersReducedMotion = useReducedMotion();
  const [visible, setVisible] = useState(() => !hasSeenBoot() && !prefersReducedMotion);
  const [lineIndex, setLineIndex] = useState(0);

  useEffect(() => {
    if (visible) markBootSeen();
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    if (lineIndex >= BOOT_LINES.length) {
      const t = window.setTimeout(() => setVisible(false), HOLD_MS);
      return () => window.clearTimeout(t);
    }
    const t = window.setTimeout(() => setLineIndex((i) => i + 1), LINE_INTERVAL_MS);
    return () => window.clearTimeout(t);
  }, [visible, lineIndex]);

  useEffect(() => {
    if (!visible) return;
    function dismiss() {
      setVisible(false);
    }
    window.addEventListener("keydown", dismiss);
    return () => window.removeEventListener("keydown", dismiss);
  }, [visible]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="fixed inset-0 z-[100] flex cursor-pointer flex-col items-center justify-center gap-6 overflow-hidden bg-[var(--color-bg-base)]"
          onClick={() => setVisible(false)}
          aria-hidden="true"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="pointer-events-none absolute inset-0 opacity-35">
            <ShaderBackground />
          </div>

          <div className="relative flex flex-col items-center gap-7 px-6 text-center">
            <motion.div
              initial={{ opacity: 0, filter: "blur(4px)" }}
              animate={{ opacity: 1, filter: "blur(0px)" }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className="font-display text-[24px] font-bold uppercase tracking-[0.25em] text-[var(--color-accent)] drop-shadow-[0_0_20px_var(--color-accent)]"
            >
              Root-Cause Engine
            </motion.div>

            <div className="flex h-[92px] w-[300px] flex-col items-start gap-1.5 font-mono text-[16.5px] text-[var(--color-text-muted)] sm:w-[360px]">
              {BOOT_LINES.slice(0, lineIndex).map((line) => (
                <div key={line} className="flex items-center gap-2">
                  <span className="text-[var(--color-healthy)]">&#10003;</span>
                  <span>{line}</span>
                </div>
              ))}
              {lineIndex < BOOT_LINES.length && (
                <span
                  className="inline-block h-3 w-1.5 bg-[var(--color-accent)]"
                  style={{ animation: "boot-cursor-blink 1s step-end infinite" }}
                />
              )}
            </div>
          </div>

          <span className="absolute bottom-7 font-mono text-[15px] uppercase tracking-wider text-[var(--color-text-disabled)]">
            Click or press any key to skip
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
