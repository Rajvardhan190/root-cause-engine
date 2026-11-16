import { useState } from "react";
import { PlayCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { Button } from "../ui/Button";

/**
 * "Explore the live demo": signs in to the read-only demo company (Acme
 * Shop) and opens its dashboard, so anyone can see every section with real,
 * moving data without creating an account.
 */
export function DemoButton({
  label = "Explore the live demo",
  variant = "secondary",
  className,
}: {
  label?: string;
  variant?: "primary" | "secondary" | "ghost";
  className?: string;
}) {
  const { enterDemo } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function go() {
    setBusy(true);
    setError(null);
    try {
      await enterDemo();
      navigate("/overview");
    } catch (err) {
      setError(err instanceof Error ? err.message : "The live demo isn't available right now.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className={className?.includes("w-full") ? "flex w-full flex-col gap-1" : "inline-flex flex-col gap-1"}>
      <Button type="button" size="md" variant={variant} className={className} disabled={busy} onClick={() => void go()}>
        <PlayCircle size={18} strokeWidth={1.75} />
        {busy ? "Opening the demo…" : label}
      </Button>
      {error && <span className="text-[15px] text-[var(--color-critical-strong)]">{error}</span>}
    </span>
  );
}
