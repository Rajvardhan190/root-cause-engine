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
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-l-2 border-[var(--color-border)] border-l-[var(--color-secondary)] bg-[var(--color-bg-surface)] px-4 py-2">
      <Sparkles size={17} strokeWidth={1.75} className="shrink-0 text-[var(--color-secondary)]" />
      <p className="min-w-0 flex-1 text-[15.5px] text-[var(--color-text-secondary)]">
        <strong className="text-[var(--color-text-primary)]">Acme Shop is sample data</strong> so every section shows
        how it works, live. Your own websites and apps appear next to it.{" "}
        <Link to="/settings" className="text-[var(--color-accent)] underline decoration-[var(--color-border-strong)] underline-offset-4 hover:decoration-[var(--color-accent)]">
          Remove it in Settings
        </Link>{" "}
        whenever you like.
      </p>
      <button
        type="button"
        onClick={close}
        aria-label="Hide this message"
        className="flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-md text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-bg-raised)] hover:text-[var(--color-text-primary)]"
      >
        <X size={17} />
      </button>
    </div>
  );
}
