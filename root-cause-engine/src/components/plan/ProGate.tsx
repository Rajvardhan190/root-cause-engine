import type { ReactNode } from "react";
import { Check, Lock } from "lucide-react";
import { Link } from "react-router-dom";
import { usePlan } from "../../context/PlanContext";
import { Panel } from "../ui/Panel";
import { UpgradeButton, UpgradeMessage } from "./UpgradeButton";

/** What each Pro page does, in one sentence, for its upgrade screen. */
export const PRO_FEATURES = {
  dependencies: {
    name: "Dependencies",
    what: "See how your website, backend and database depend on each other, and which one broke first.",
  },
  logs: { name: "Logs", what: "Read your app's logs next to its health, filtered down to errors and warnings." },
  metrics: { name: "Metrics", what: "Watch the CPU, memory and disk of your servers and laptops live." },
  traces: { name: "Traces", what: "Follow one request through every part of your app and see where it got slow." },
  rootCause: {
    name: "Root Cause",
    what: "A guided investigation that points at the most likely cause of an outage, with the evidence.",
  },
} as const;

export type ProFeature = keyof typeof PRO_FEATURES;

/**
 * Shows a Pro page, or, on the Free plan, a short "this is part of Pro"
 * screen with an Upgrade button instead of an error. Waits for the plan
 * first so a Free account never sees the page flash up.
 */
export function ProGate({ feature, children }: { feature: ProFeature; children: ReactNode }) {
  const { plan, loading } = usePlan();
  if (loading) return null;
  if (!plan || plan.fullAccess) return <>{children}</>;
  return <LockedFeature feature={feature} />;
}

/** A one-line stand-in for a Pro panel inside a page that Free accounts can use. */
export function ProNote({ text }: { text: string }) {
  return (
    <Panel className="flex flex-wrap items-center gap-3 px-4 py-3">
      <Lock size={18} strokeWidth={1.75} className="shrink-0 text-[var(--color-accent-strong)]" />
      <p className="min-w-0 flex-1 text-[14.5px] text-[var(--color-text-secondary)]">{text}</p>
      <UpgradeButton label="Upgrade to Pro" />
      <UpgradeMessage />
    </Panel>
  );
}

function LockedFeature({ feature }: { feature: ProFeature }) {
  const info = PRO_FEATURES[feature];
  return (
    <div className="flex justify-center px-4 py-10">
      <Panel className="flex w-full max-w-xl flex-col items-center gap-4 px-6 py-8 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full border border-[var(--color-accent)] bg-[var(--color-accent-muted)] text-[var(--color-accent-strong)]">
          <Lock size={26} strokeWidth={1.75} />
        </span>
        <div className="flex flex-col gap-1.5">
          <h1 className="text-[20px] font-semibold text-[var(--color-text-primary)]">{info.name} is part of Pro</h1>
          <p className="text-[15px] text-[var(--color-text-secondary)]">{info.what}</p>
        </div>

        <div className="w-full rounded-sm border border-[var(--color-border)] bg-[var(--color-bg-raised)] px-4 py-3 text-left">
          <p className="label-caps text-[13px] text-[var(--color-text-muted)]">Still included on your Free plan</p>
          <ul className="mt-1.5 flex flex-col gap-1 text-[14.5px] text-[var(--color-text-secondary)]">
            {["Up to 3 website or API checks", "Alerts by email, Discord or Telegram", "Incidents from the last 7 days"].map(
              (item) => (
                <li key={item} className="flex items-center gap-2">
                  <Check size={16} className="shrink-0 text-[var(--color-healthy-strong)]" />
                  {item}
                </li>
              ),
            )}
          </ul>
        </div>

        <p className="text-[14px] text-[var(--color-text-muted)]">
          Anything you set up during your trial is kept, and comes back as soon as you upgrade.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <UpgradeButton size="md" />
          <Link to="/plans" className="text-[14.5px] text-[var(--color-accent-strong)] hover:underline">
            Compare plans
          </Link>
        </div>
        <UpgradeMessage />
      </Panel>
    </div>
  );
}
