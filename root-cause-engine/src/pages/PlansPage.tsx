import { useEffect, useState } from "react";
import { ScreenHeader } from "../app-shell/screen";
import { Check, Receipt } from "lucide-react";
import { Link } from "react-router-dom";
import { UpgradeButton, UpgradeMessage } from "../components/plan/UpgradeButton";
import { Panel, PanelBody, PanelHeader, PanelTitle } from "../components/ui/Panel";
import { daysLeft, usePlan } from "../context/PlanContext";
import { fetchPaymentHistory, type PaymentHistoryRow } from "../services/paymentsApi";
import { fetchPlans, type Plan } from "../services/plansApi";
import { cn } from "../utils/cn";

function rupees(paise: number): string {
  return `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;
}

/**
 * Plans & billing, inside the dashboard: what the account is on now, the
 * plans side by side with their amounts, an Upgrade / Renew button that opens
 * Razorpay right here, and the account's own payment history (receipts).
 */
export function PlansPage() {
  const { plan, upgradeMessage } = usePlan();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [history, setHistory] = useState<PaymentHistoryRow[] | null>(null);

  useEffect(() => {
    fetchPlans()
      .then(setPlans)
      .catch(() => setPlans([]));
  }, []);

  // Reload the receipts after a successful payment.
  useEffect(() => {
    fetchPaymentHistory()
      .then(setHistory)
      .catch(() => setHistory([]));
  }, [upgradeMessage]);

  const onPro = plan?.planId === "pro" || plan?.planId === "enterprise";

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader
        title="Plans & billing"
        technical="Subscription"
        line="What am I paying for? Your current plan, what each plan includes, upgrades and your receipts."
      />

      {plan && <CurrentPlan />}

      <div className="grid grid-cols-1 border border-[var(--color-border-strong)] lg:grid-cols-3">
        {plans.map((p) => {
          const isCurrent = plan !== null && p.id === plan.planId;
          return (
            <section
              key={p.id}
              aria-label={p.name}
              className={cn(
                "flex flex-col gap-4 border-[var(--color-border-strong)] p-6 [&:not(:first-child)]:border-t lg:[&:not(:first-child)]:border-l lg:[&:not(:first-child)]:border-t-0",
                p.featured && "bg-[var(--color-accent-muted)]",
                isCurrent && "outline outline-2 -outline-offset-2 outline-[var(--color-accent)]",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-[17px] font-medium text-[var(--color-text-primary)]">{p.name}</h2>
                  <p className="text-[14.5px] text-[var(--color-text-secondary)]">{p.tagline}</p>
                </div>
                {isCurrent && (
                  <span className="rounded-xs border border-[var(--color-healthy)] px-1.5 py-0.5 label-caps text-[12.5px] text-[var(--color-healthy-strong)]">
                    Current
                  </span>
                )}
              </div>
              <div className="flex items-baseline gap-1">
                <span className="reading text-[48px]">{p.price}</span>
                {p.period && <span className="text-[15px] text-[var(--color-text-muted)]">{p.period}</span>}
              </div>
              <PlanAction plan={p} isCurrent={isCurrent} onPro={onPro} />
              <ul className="flex flex-col gap-2 border-t border-[var(--color-border)] pt-3">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-[14.5px] text-[var(--color-text-secondary)]">
                    <Check size={17} className="mt-0.5 shrink-0 text-[var(--color-healthy-strong)]" />
                    {f}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <Panel>
        <PanelHeader>
          <PanelTitle className="flex items-center gap-2">
            <Receipt size={18} strokeWidth={1.75} /> Payment history
          </PanelTitle>
        </PanelHeader>
        <PanelBody>
          {history === null ? (
            <p className="font-mono text-[14.5px] text-[var(--color-text-muted)]">Loading&hellip;</p>
          ) : history.length === 0 ? (
            <p className="text-[14.5px] text-[var(--color-text-muted)]">No payments yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] border-collapse text-left text-[14.5px]">
                <thead>
                  <tr className="label-caps text-[13px] text-[var(--color-text-muted)]">
                    <th className="border-b border-[var(--color-border-strong)] px-3 py-2 font-medium">Date</th>
                    <th className="border-b border-[var(--color-border-strong)] px-3 py-2 font-medium">Plan</th>
                    <th className="border-b border-[var(--color-border-strong)] px-3 py-2 text-right font-medium">Amount</th>
                    <th className="border-b border-[var(--color-border-strong)] px-3 py-2 font-medium">Payment ID</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((h) => (
                    <tr key={h.paidAt + (h.paymentId ?? "")} className="text-[var(--color-text-secondary)]">
                      <td className="border-b border-[var(--color-border)] px-3 py-2.5">
                        {new Date(h.paidAt).toLocaleDateString()}
                      </td>
                      <td className="border-b border-[var(--color-border)] px-3 py-2.5 capitalize">{h.planId}</td>
                      <td className="border-b border-[var(--color-border)] px-3 py-2.5 text-right font-mono text-[var(--color-text-primary)]">
                        {h.currency === "INR" ? rupees(h.amountPaise) : `${(h.amountPaise / 100).toFixed(2)} ${h.currency}`}
                      </td>
                      <td className="border-b border-[var(--color-border)] px-3 py-2.5 font-mono text-[13.5px]">
                        {h.paymentId ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </PanelBody>
      </Panel>
    </div>
  );
}

/** The button under each plan, depending on what the account is on now. */
function PlanAction({ plan: p, isCurrent, onPro }: { plan: Plan; isCurrent: boolean; onPro: boolean }) {
  const { plan } = usePlan();
  const muted = "flex h-9 items-center justify-center rounded-sm border border-[var(--color-border-strong)] text-[14.5px] text-[var(--color-text-muted)]";

  if (p.id === "free") {
    return <div className={muted}>{isCurrent ? "Your current plan" : onPro ? "Included in Pro" : "Free forever after the trial"}</div>;
  }
  if (p.id === "pro") {
    if (plan?.complimentary) return <div className={muted}>Complimentary Pro</div>;
    if (plan?.planId === "enterprise") return <div className={muted}>Included in Enterprise</div>;
    return (
      <UpgradeButton
        size="md"
        className="w-full"
        label={plan?.planId === "pro" ? `Add a month · ${p.price}` : `Upgrade to Pro · ${p.price}${p.period ?? ""}`}
      />
    );
  }
  return (
    <Link to={p.ctaTo} className={cn(muted, "hover:border-[var(--color-accent)] hover:text-[var(--color-text-primary)]")}>
      {isCurrent ? "Your current plan" : p.cta}
    </Link>
  );
}

/** What the account is on right now, how long it lasts, and how much of it is used. */
function CurrentPlan() {
  const { plan } = usePlan();
  if (!plan) return null;
  const limited = plan.maxServices !== null;
  const pct = limited ? Math.min(100, (plan.usedServices / Math.max(1, plan.maxServices!)) * 100) : 0;

  let status: string;
  if (plan.planId === "trial") {
    const left = daysLeft(plan.trialEndsAt);
    status = `Pro trial · ${left} day${left === 1 ? "" : "s"} left (ends ${new Date(plan.trialEndsAt!).toLocaleDateString()}). After that you move to Free; nothing is deleted.`;
  } else if (plan.planId === "free") {
    status = "Free · website & API checks, alerts and incidents. Upgrade to unlock the whole dashboard.";
  } else if (plan.complimentary) {
    status = `${plan.planName} · complimentary, no payment needed.`;
  } else if (plan.paidUntil) {
    status = `${plan.planName} · paid until ${new Date(plan.paidUntil).toLocaleDateString()}. Paying again adds a month on top.`;
  } else {
    status = plan.planName;
  }

  return (
    <Panel>
      <PanelHeader>
        <PanelTitle>Your plan</PanelTitle>
        <span className="font-mono text-[14px] text-[var(--color-accent-strong)]">{plan.planName}</span>
      </PanelHeader>
      <PanelBody className="flex flex-col gap-3">
        <p className="text-[15px] text-[var(--color-text-secondary)]">{status}</p>
        <div className="flex max-w-md flex-col gap-1">
          <div className="flex justify-between text-[14.5px]">
            <span className="text-[var(--color-text-muted)]">Services</span>
            <span className="font-mono text-[var(--color-text-primary)]">
              {plan.usedServices}
              {limited ? ` of ${plan.maxServices}` : " · unlimited"}
            </span>
          </div>
          {limited && (
            <div className="h-1.5 overflow-hidden rounded-full bg-[var(--color-bg-raised)]">
              <div
                className="h-full rounded-full"
                style={{ width: `${pct}%`, background: pct >= 100 ? "var(--color-critical)" : "var(--color-accent)" }}
              />
            </div>
          )}
          <div className="flex justify-between text-[14.5px]">
            <span className="text-[var(--color-text-muted)]">Incident history</span>
            <span className="font-mono text-[var(--color-text-primary)]">
              {plan.incidentHistoryDays === null ? "all" : `${plan.incidentHistoryDays} days`}
            </span>
          </div>
        </div>
        <UpgradeMessage />
      </PanelBody>
    </Panel>
  );
}
