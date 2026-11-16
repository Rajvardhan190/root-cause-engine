import { useState } from "react";
import { Clock, Sparkles, X } from "lucide-react";
import { daysLeft, usePlan } from "../../context/PlanContext";
import { UpgradeButton, UpgradeMessage } from "./UpgradeButton";

const DISMISS_KEY = "rootcause-engine.plan-banner-dismissed";
const RENEW_WARNING_DAYS = 5;

function wasDismissed(kind: string): boolean {
  try {
    return sessionStorage.getItem(DISMISS_KEY) === kind;
  } catch {
    return false;
  }
}

/**
 * One quiet line above every dashboard page:
 *  - during the Pro trial: how many days are left;
 *  - on Free: what's included, and the upgrade;
 *  - on paid Pro, in its last 5 days: a reminder to renew (there's no
 *    automatic renewal yet).
 * It can be closed for the rest of the session; nothing else nags.
 */
export function PlanBanner() {
  const { plan } = usePlan();
  const [dismissed, setDismissed] = useState<string | null>(null);
  if (!plan) return null;

  let kind: string | null = null;
  let text = "";
  let button = "Upgrade to Pro · ₹499/month";
  if (plan.planId === "trial") {
    const left = daysLeft(plan.trialEndsAt);
    kind = "trial";
    text =
      left <= 1
        ? "Your Pro trial ends today. After that you keep website & API checks for free."
        : `Pro trial: ${left} days left. After that you keep website & API checks for free.`;
  } else if (plan.planId === "free") {
    kind = "free";
    text = "You're on the Free plan: website & API checks. Upgrade to unlock apps, computers, logs and root cause.";
  } else if (plan.planId === "pro" && plan.paidUntil && !plan.complimentary) {
    const left = daysLeft(plan.paidUntil);
    if (left <= RENEW_WARNING_DAYS) {
      kind = "renew";
      text = `Your Pro plan ends on ${new Date(plan.paidUntil).toLocaleDateString()}. Renew to keep everything unlocked; the new month is added on top.`;
      button = "Renew Pro · ₹499";
    }
  }
  if (!kind || dismissed === kind || wasDismissed(kind)) return null;

  function close() {
    setDismissed(kind);
    try {
      sessionStorage.setItem(DISMISS_KEY, kind!);
    } catch {
      // Private mode: it just comes back on the next page load.
    }
  }

  const Icon = kind === "free" ? Sparkles : Clock;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-l-2 border-[var(--color-border)] border-l-[var(--color-accent)] bg-[var(--color-bg-surface)] px-4 py-2">
      <Icon size={18} strokeWidth={1.75} className="shrink-0 text-[var(--color-accent)]" />
      <p className="min-w-0 flex-1 text-[15.5px] text-[var(--color-text-secondary)]">{text}</p>
      <UpgradeMessage />
      <UpgradeButton label={button} />
      <button
        type="button"
        onClick={close}
        aria-label="Hide this message"
        className="flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-md text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-bg-raised)] hover:text-[var(--color-text-primary)]"
      >
        <X size={17} />
      </button>
    </div>
  );
}
