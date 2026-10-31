import { useEffect, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { Link } from "react-router-dom";
import { fetchSampleData } from "../../services/accountApi";
import { useIsDemo } from "./DemoBanner";

const DISMISS_KEY = "rootcause-engine.sample-banner-dismissed";

/**
 * One line explaining that "Acme Shop" in this account is sample data (so
 * every section has something to show), and where to remove it. Closable
 * for the session; not shown in the live demo, which has its own banner.
 */
export function SampleDataBanner() {
  const isDemo = useIsDemo();
  const [on, setOn] = useState(false);
  const [hidden, setHidden] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (isDemo || hidden) return;
    fetchSampleData()
      .then((s) => setOn(s.on))
      .catch(() => setOn(false));
  }, [isDemo, hidden]);

  if (isDemo || hidden || !on) return null;

  function close() {
    setHidden(true);
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // Private mode: it comes back on the next load.
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-[var(--color-border)] bg-[var(--color-bg-raised)] px-4 py-2">
      <Sparkles size={17} strokeWidth={1.75} className="shrink-0 text-[var(--color-accent-strong)]" />
      <p className="min-w-0 flex-1 text-[15.5px] text-[var(--color-text-secondary)]">
        <strong className="text-[var(--color-text-primary)]">Acme Shop is sample data</strong> so every section shows
        how it works, live. Your own websites and apps appear next to it.{" "}
        <Link to="/settings" className="text-[var(--color-accent-strong)] hover:underline">
          Remove it in Settings
        </Link>{" "}
        whenever you like.
      </p>
      <button
        type="button"
        onClick={close}
        aria-label="Hide this message"
        className="rounded-sm p-1 text-[var(--color-text-muted)] hover:bg-[var(--color-bg-surface)] hover:text-[var(--color-text-primary)]"
      >
        <X size={17} />
      </button>
    </div>
  );
}
