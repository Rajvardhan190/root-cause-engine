import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { PageHero } from "../../components/marketing/PageHero";
import { DemoButton } from "../../components/demo/DemoButton";
import { Button } from "../../components/ui/Button";
import { useAuth } from "../../context/AuthContext";
import { SIGNUPS_OPEN } from "../../lib/features";
import { fetchPlans, type Plan } from "../../services/plansApi";
import { cn } from "../../utils/cn";

/**
 * Public pricing page: the plans and their amounts, loaded from the backend
 * (`/api/plans`). Nothing is paid here: new visitors start the 7-day free
 * trial, and signed-in customers upgrade inside the dashboard (Plans &
 * billing), where their current plan and payments are.
 *
 * The cards animate in once the plans have arrived. (They used to wait for a
 * "scrolled into view" animation that could fire before the plans loaded,
 * which left the page blank until a refresh.)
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
        description={
          SIGNUPS_OPEN
            ? "Every new account gets 7 days of Pro for free, no card needed. After that, website and API checks stay free forever."
            : "This is a portfolio project, so nothing is for sale here. These plans show how the product would be priced."
        }
      />

      <section className="py-16 sm:py-20">
        {loading && plans.length === 0 && (
          <p className="text-center text-[19px] text-[var(--color-text-muted)]">Loading plans…</p>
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
          <div className="mx-auto grid max-w-5xl grid-cols-1 gap-6 px-5 sm:px-6 lg:grid-cols-3">
            {plans.map((plan, i) => {
              const cta = buttonFor(plan);
              return (
                <motion.div
                  key={plan.id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: i * 0.08 }}
                  whileHover={{ y: -3 }}
                  className={cn(
                    "flex h-full flex-col gap-5 rounded-md border p-6",
                    plan.featured
                      ? "border-[var(--color-accent)] bg-[var(--color-accent-muted)]"
                      : "border-[var(--color-border)] bg-[var(--color-bg-surface)]",
                  )}
                >
                  <div>
                    {plan.featured && (
                      <span className="mb-2 inline-block rounded-xs bg-[var(--color-accent)] px-1.5 py-0.5 font-mono text-[15px] uppercase tracking-wide text-[#06101f]">
                        Most popular
                      </span>
                    )}
                    <div className="text-[22.5px] font-medium text-[var(--color-text-primary)]">{plan.name}</div>
                    <div className="text-[19px] text-[var(--color-text-secondary)]">{plan.tagline}</div>
                  </div>

                  <div className="flex items-baseline gap-1">
                    <span className="text-[45px] font-semibold text-[var(--color-text-primary)]">{plan.price}</span>
                    {plan.period && <span className="text-[19px] text-[var(--color-text-muted)]">{plan.period}</span>}
                  </div>

                  {SIGNUPS_OPEN && (
                    <Button
                      variant={plan.featured ? "primary" : "secondary"}
                      className="h-9 w-full text-[19.5px]"
                      onClick={() => navigate(cta.to)}
                    >
                      {cta.label}
                    </Button>
                  )}

                  <ul className="flex flex-col gap-2.5 border-t border-[var(--color-border)] pt-4">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2 text-[19px] text-[var(--color-text-secondary)]">
                        <Check size={21} strokeWidth={2} className="mt-0.5 shrink-0 text-[var(--color-healthy-strong)]" />
                        {feature}
                      </li>
                    ))}
                  </ul>
                </motion.div>
              );
            })}
          </div>
        )}

        <p className="mx-auto mt-8 max-w-5xl px-5 text-center text-[17px] text-[var(--color-text-muted)] sm:px-6">
          {SIGNUPS_OPEN ? (
            "Prices in Indian rupees. Pay securely with Razorpay from your dashboard; card details never reach our servers."
          ) : (
            <DemoButton variant="primary" className="h-10 px-4 text-[19px]" />
          )}
        </p>
      </section>
    </div>
  );
}
