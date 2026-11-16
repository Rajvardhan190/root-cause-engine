import { Sparkles } from "lucide-react";
import { usePlan } from "../../context/PlanContext";
import { Button } from "../ui/Button";

/**
 * Upgrade to Pro without leaving the dashboard: opens Razorpay right here and
 * unlocks everything as soon as the payment is verified by the server.
 */
export function UpgradeButton({
  label = "Upgrade to Pro · ₹499/month",
  size = "sm",
  variant = "primary",
  className,
}: {
  label?: string;
  size?: "sm" | "md";
  variant?: "primary" | "secondary";
  className?: string;
}) {
  const { upgrade, upgrading } = usePlan();
  return (
    <Button type="button" size={size} variant={variant} disabled={upgrading} onClick={() => void upgrade()} className={className}>
      <Sparkles size={16} strokeWidth={1.75} />
      {upgrading ? "Opening payment…" : label}
    </Button>
  );
}

/** The outcome of the last upgrade, shown next to the button that started it. */
export function UpgradeMessage() {
  const { upgradeMessage } = usePlan();
  if (!upgradeMessage) return null;
  return (
    <p
      role="status"
      className={
        upgradeMessage.kind === "success"
          ? "text-[14.5px] text-[var(--color-healthy-strong)]"
          : "text-[14.5px] text-[var(--color-critical-strong)]"
      }
    >
      {upgradeMessage.text}
    </p>
  );
}
