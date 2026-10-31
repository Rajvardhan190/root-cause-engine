import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useAuth } from "./AuthContext";
import { fetchPlan, type PlanUsage } from "../services/accountApi";
import { payForPlan } from "../services/paymentsApi";

/**
 * The signed-in account's plan, shared by the whole dashboard: the sidebar
 * locks, the Pro page gates, the plan banner and every Upgrade button.
 *
 *  - Pro trial (first 7 days): everything works, the banner counts down.
 *  - Free: website & API checks only; Pro pages show an upgrade screen.
 *  - Pro / Enterprise: everything.
 *
 * The server enforces the same rules; this only decides what to show.
 */
interface PlanContextValue {
  plan: PlanUsage | null;
  /** True until the first answer (pages wait, so nothing flashes). */
  loading: boolean;
  refresh: () => void;
  /** Opens Razorpay for Pro right here, then reloads the plan. */
  upgrade: () => Promise<void>;
  upgrading: boolean;
  /** The result of the last upgrade attempt, for the button that started it. */
  upgradeMessage: { kind: "success" | "error"; text: string } | null;
  clearUpgradeMessage: () => void;
}

const PlanContext = createContext<PlanContextValue | null>(null);

const REFRESH_MS = 5 * 60 * 1000;

export function PlanProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [plan, setPlan] = useState<PlanUsage | null>(null);
  const [loading, setLoading] = useState(true);
  const [upgrading, setUpgrading] = useState(false);
  const [upgradeMessage, setUpgradeMessage] = useState<PlanContextValue["upgradeMessage"]>(null);

  const refresh = useCallback(() => {
    fetchPlan()
      .then(setPlan)
      .catch(() => {
        // Without it the dashboard still works; the server keeps enforcing the plan.
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    refresh();
    // A trial or a paid month can end while the dashboard is open.
    const timer = window.setInterval(refresh, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const upgrade = useCallback(async () => {
    setUpgrading(true);
    setUpgradeMessage(null);
    try {
      const result = await payForPlan("pro", { name: user?.name, email: user?.email });
      if (result.status === "paid") {
        setUpgradeMessage({ kind: "success", text: "Payment successful. You're on Pro now: everything is unlocked." });
        refresh();
      }
    } catch (err) {
      setUpgradeMessage({
        kind: "error",
        text: err instanceof Error ? err.message : "Something went wrong with the payment.",
      });
    } finally {
      setUpgrading(false);
    }
  }, [user, refresh]);

  const value = useMemo<PlanContextValue>(
    () => ({
      plan,
      loading,
      refresh,
      upgrade,
      upgrading,
      upgradeMessage,
      clearUpgradeMessage: () => setUpgradeMessage(null),
    }),
    [plan, loading, refresh, upgrade, upgrading, upgradeMessage],
  );

  return <PlanContext.Provider value={value}>{children}</PlanContext.Provider>;
}

export function usePlan(): PlanContextValue {
  const ctx = useContext(PlanContext);
  if (!ctx) throw new Error("usePlan must be used inside PlanProvider");
  return ctx;
}

/** Whole days left until an ISO date (at least 0). */
export function daysLeft(iso: string | null): number {
  if (!iso) return 0;
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000));
}
