import { PlayCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { DEMO_EMAIL } from "../../lib/api";
import { SIGNUPS_OPEN } from "../../lib/features";
import { Button } from "../ui/Button";

/** True while the visitor is looking at the demo company. */
export function useIsDemo(): boolean {
  const { user } = useAuth();
  return user?.email?.toLowerCase() === DEMO_EMAIL;
}

/**
 * Says clearly, above every page, that this is the demo company: the data is
 * made up but live, nothing can be changed, and how to start for real.
 */
export function DemoBanner() {
  const isDemo = useIsDemo();
  const { logout } = useAuth();
  const navigate = useNavigate();
  if (!isDemo) return null;

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-[var(--color-warning)]/40 bg-[var(--color-warning-muted)] px-4 py-2">
      <PlayCircle size={18} strokeWidth={1.75} className="shrink-0 text-[var(--color-warning-strong)]" />
      <p className="min-w-0 grow basis-[calc(100%-2rem)] text-[15.5px] sm:basis-0 text-[var(--color-text-secondary)]">
        <strong className="text-[var(--color-text-primary)]">Live demo:</strong> you&rsquo;re looking at Acme Shop, a
        made-up online store.{" "}
        <span className="hidden sm:inline">
          Its data updates every 30 seconds and its database has a short outage every 30 minutes, so there&rsquo;s
          always something to investigate.{" "}
        </span>
        Changes are switched off.
      </p>
      <Button
        type="button"
        size="sm"
        variant="primary"
        onClick={() => {
          logout();
          setTimeout(() => navigate(SIGNUPS_OPEN ? "/signup" : "/"), 0);
        }}
      >
        {SIGNUPS_OPEN ? "Start your free trial" : "Leave the demo"}
      </Button>
    </div>
  );
}
