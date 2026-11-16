import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { fetchPlans, type Plan } from "../services/plansApi";
import { cn } from "../utils/cn";

/**
 * The plans as one table: a column per plan, its price set large, the action
 * under the price, then what it includes. Loaded from the backend
 * (`/api/plans`); nothing is paid here. New visitors start the 7-day trial,
 * signed-in customers upgrade inside the dashboard (Plans & billing).
 */
export function PricingTable() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    // oxlint-disable-next-line react/set-state-in-effect
    setLoading(true);
    setLoadError(false);
    fetchPlans()
      .then((data) => {
        if (!cancelled) setPlans(data);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  // The backend can still be starting when the website opens: try again by itself a few times.
  useEffect(() => {
    if (!loadError || attempt >= 5) return;
    const timer = window.setTimeout(() => setAttempt((a) => a + 1), 2000);
    return () => window.clearTimeout(timer);
  }, [loadError, attempt]);

  function buttonFor(plan: Plan): { label: string; to: string } {
    if (plan.id !== "free" && !plan.purchasable) {
      return { label: plan.cta, to: plan.ctaTo };
    }
    if (isAuthenticated) {
      return { label: plan.id === "free" ? "Go to your dashboard" : "Upgrade in your dashboard", to: "/plans" };
    }
    return { label: plan.id === "free" ? "Start for free" : "Start 7-day free trial", to: "/signup" };
  }

  if (loading && plans.length === 0) {
    return (
      <div className="grid grid-cols-1 border border-[var(--color-border)] lg:grid-cols-3" aria-busy="true">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-[420px] border-[var(--color-border)] bg-[var(--color-bg-surface)] lg:border-l lg:first:border-l-0" />
        ))}
        <p className="sr-only">Loading plans…</p>
      </div>
    );
  }

  if (loadError && plans.length === 0) {
    return (
      <div className="well flex flex-wrap items-center justify-between gap-4 p-6">
        <p className="text-[17px] text-[var(--color-text-secondary)]">Couldn&rsquo;t load the plans just now.</p>
        <button
          type="button"
          onClick={() => setAttempt((a) => a + 1)}
          className="h-[44px] border border-[var(--color-text-secondary)] px-4 text-[15px] hover:bg-[var(--color-bg-raised)]"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 border border-[var(--color-border-strong)] lg:grid-cols-3">
      {plans.map((plan) => {
        const cta = buttonFor(plan);
        return (
          <section
            key={plan.id}
            aria-label={plan.name}
            className={cn(
              "flex flex-col border-[var(--color-border-strong)] [&:not(:first-child)]:border-t lg:[&:not(:first-child)]:border-l lg:[&:not(:first-child)]:border-t-0",
              plan.featured && "bg-[var(--color-accent-muted)]",
            )}
          >
            <div className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] px-6 py-4">
              <span className="text-[20px] font-medium text-[var(--color-text-primary)] [font-stretch:112.5%]">{plan.name}</span>
              {plan.featured && (
                <span className="border border-[var(--color-accent)] px-2 py-0.5 text-[14px] text-[var(--color-accent)]">
                  Most popular
                </span>
              )}
            </div>
            <div className="flex flex-col gap-1 px-6 pt-6">
              <span className="text-[15px] text-[var(--color-text-muted)]"># {plan.tagline}</span>
              <div className="flex items-baseline gap-2">
                <span className="text-[60px] font-normal leading-none text-[var(--color-text-primary)] [font-stretch:112.5%]">
                  {plan.price}
                </span>
                {plan.period && <span className="text-[17px] text-[var(--color-text-muted)]">{plan.period}</span>}
              </div>
            </div>
            <div className="px-6 py-6">
              <button
                type="button"
                onClick={() => navigate(cta.to)}
                className={cn(
                  "h-[48px] w-full whitespace-nowrap px-3 text-[15px] font-medium",
                  plan.featured
                    ? "bg-[var(--color-accent)] text-[var(--color-accent-ink)] hover:bg-[var(--color-accent-strong)]"
                    : "border border-[var(--color-text-secondary)] text-[var(--color-text-primary)] hover:bg-[var(--color-bg-raised)]",
                )}
              >
                {cta.label}
              </button>
            </div>
            <ul className="flex flex-col border-t border-[var(--color-border)] px-6 py-5">
              {plan.features.map((feature) => (
                <li key={feature} className="flex items-start gap-3 py-1.5 text-[16px] text-[var(--color-text-secondary)]">
                  <Check size={18} strokeWidth={2} aria-hidden="true" className="mt-1 shrink-0 text-[var(--color-accent)]" />
                  {feature}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
