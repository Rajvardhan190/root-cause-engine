import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { PageHero } from "../../components/marketing/PageHero";
import { Button } from "../../components/ui/Button";
import { useAuth } from "../../context/AuthContext";
import { fetchPlans, type Plan } from "../../services/plansApi";
import { cn } from "../../utils/cn";

/**
 * Public pricing page: the plans and their amounts, loaded from the backend
 * (`/api/plans`). Nothing is paid here: new visitors start the 7-day free
 * trial, and signed-in customers upgrade inside the dashboard (Plans &
 * billing), where their current plan and payments are.
 *
 * The plans render as soon as they arrive (no entrance animation, so the
 * page can never be left blank waiting for one).
 */
export function PricingPage() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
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

  return (
    <div>
      <PageHero
        eyebrow="Pricing"
        title="Simple pricing that scales with your team"
        description="Every new account gets 7 days of Pro for free, no card needed. After that, website and API checks stay free forever."
      />

      <section className="py-16 sm:py-20">
        {loading && plans.length === 0 && (
          <p className="mx-auto w-full max-w-6xl px-5 text-[19px] text-[var(--color-text-muted)] sm:px-6">Loading plans…</p>
        )}
        {loadError && !loading && plans.length === 0 && (
          <div className="flex flex-col items-center gap-3 text-center">
            <p className="text-[19px] text-[var(--color-text-muted)]">Couldn&rsquo;t load the plans just now.</p>
            <Button variant="secondary" size="sm" onClick={() => setAttempt((a) => a + 1)}>
              Try again
            </Button>
          </div>
        )}

        {plans.length > 0 && (
          <div className="mx-auto w-full max-w-6xl px-5 sm:px-6">
            <div className="panels grid-cols-1 lg:grid-cols-3">
              {plans.map((plan) => {
                const cta = buttonFor(plan);
                return (
                  <div
                    key={plan.id}
                    className={cn(
                      "relative flex h-full flex-col gap-6 p-7",
                      plan.featured && "bg-[var(--color-bg-raised)]",
                    )}
                  >
                    {plan.featured && (
                      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[3px] bg-[var(--color-accent)]" />
                    )}
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[24px] font-medium text-[var(--color-text-primary)]">{plan.name}</span>
                        {plan.featured && (
                          <span className="rounded-sm border border-[var(--color-border)] bg-[var(--color-accent-muted)] px-2 py-0.5 text-[15px] font-medium text-[var(--color-accent-strong)]">
                            Most popular
                          </span>
                        )}
                      </div>
                      <span className="text-[19px] text-[var(--color-text-secondary)]">{plan.tagline}</span>
                    </div>

                    <div className="flex items-baseline gap-2 border-y border-[var(--color-border)] py-5">
                      <span className="text-[56px] font-medium leading-none tracking-[-0.03em] text-[var(--color-text-primary)]">
                        {plan.price}
                      </span>
                      {plan.period && <span className="text-[19px] text-[var(--color-text-muted)]">{plan.period}</span>}
                    </div>

                    <Button
                      variant={plan.featured ? "primary" : "secondary"}
                      className="w-full"
                      onClick={() => navigate(cta.to)}
                    >
                      {cta.label}
                    </Button>

                    <ul className="flex flex-col gap-2.5">
                      {plan.features.map((feature) => (
                        <li key={feature} className="flex items-start gap-2.5 text-[19px] text-[var(--color-text-secondary)]">
                          <Check size={20} strokeWidth={2} aria-hidden="true" className="mt-1 shrink-0 text-[var(--color-healthy)]" />
                          {feature}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <p className="mx-auto mt-6 w-full max-w-6xl px-5 text-[17px] text-[var(--color-text-muted)] sm:px-6">
          Prices in Indian rupees. Pay securely with Razorpay from your dashboard; card details never reach our servers.
        </p>
      </section>
    </div>
  );
}
