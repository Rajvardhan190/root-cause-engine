import { Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { RouteTitle } from "../components/layout/RouteTitle";
import { PageTransition } from "../components/motion/PageTransition";
import { Logo } from "../components/ui/Logo";
import { useAuth } from "../context/AuthContext";
import { cn } from "../utils/cn";

const LINKS = [
  { label: "Product", to: "/product" },
  { label: "Solutions", to: "/solutions" },
  { label: "Docs", to: "/docs" },
  { label: "Resources", to: "/resources" },
  { label: "Pricing", to: "/pricing" },
];

const FOOTER_LINKS = [
  { label: "Overview", to: "/product" },
  { label: "Pricing", to: "/pricing" },
  { label: "Book a Demo", to: "/demo" },
  { label: "By team", to: "/solutions" },
  { label: "Docs", to: "/docs" },
  { label: "FAQ", to: "/resources" },
  { label: "Privacy", to: "/privacy" },
  { label: "Terms", to: "/terms" },
  { label: "Log in", to: "/login" },
  { label: "Start Free Trial", to: "/signup" },
];

/**
 * The masthead: the wordmark large and centred over a rule, the pages as a
 * row of tabs beneath it, the account action at the right edge of that row.
 */
function Masthead() {
  const [open, setOpen] = useState(false);
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    setOpen(false);
  }, [pathname]);

  const action = isAuthenticated
    ? { label: "Go to app", to: "/overview" }
    : { label: "Log in", to: "/login" };

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--color-border-strong)] bg-[var(--color-bg-base)]">
      <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-4 px-5 py-3 sm:px-8 lg:justify-center lg:py-4">
        <NavLink to="/" aria-label="Root-Cause Engine home" className="min-w-0">
          <Logo size={26} withWordmark className="[&>span:last-child]:text-[19px] sm:[&>span:last-child]:text-[26px] lg:[&>span:last-child]:text-[34px]" />
        </NavLink>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex h-[44px] w-[44px] shrink-0 items-center justify-center border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-raised)] lg:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
        >
          {open ? <X size={20} strokeWidth={1.75} /> : <Menu size={20} strokeWidth={1.75} />}
        </button>
      </div>

      {/* Tabs under the rule (desktop). */}
      <div className="hidden border-t border-[var(--color-border)] lg:block">
        <div className="mx-auto flex w-full max-w-[1440px] items-stretch justify-between px-8">
          <span aria-hidden="true" className="w-[160px]" />
          <nav aria-label="Site" className="flex items-stretch">
            {LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  cn(
                    "flex h-[48px] items-center border-l border-[var(--color-border)] px-6 text-[15px] last:border-r",
                    isActive
                      ? "bg-[var(--color-accent-muted)] text-[var(--color-accent)]"
                      : "text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-raised)] hover:text-[var(--color-text-primary)]",
                  )
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
          <div className="flex w-[160px] items-center justify-end">
            <button
              type="button"
              onClick={() => navigate(action.to)}
              className="h-[36px] whitespace-nowrap bg-[var(--color-accent)] px-4 text-[15px] font-medium text-[var(--color-accent-ink)] hover:bg-[var(--color-accent-strong)]"
            >
              {action.label}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile menu. */}
      {open && (
        <nav aria-label="Site" className="flex flex-col border-t border-[var(--color-border)] lg:hidden">
          {LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                cn(
                  "border-b border-[var(--color-border)] px-5 py-3 text-[16px]",
                  isActive ? "bg-[var(--color-accent-muted)] text-[var(--color-accent)]" : "text-[var(--color-text-secondary)]",
                )
              }
            >
              {link.label}
            </NavLink>
          ))}
          <button
            type="button"
            onClick={() => navigate(action.to)}
            className="m-5 h-[48px] bg-[var(--color-accent)] text-[16px] font-medium text-[var(--color-accent-ink)]"
          >
            {action.label}
          </button>
        </nav>
      )}
    </header>
  );
}

/** The letter close: a sign-off and a date, the links as one line beneath. */
function LetterClose() {
  const year = new Date().getFullYear();
  return (
    <footer className="border-t border-[var(--color-border-strong)] bg-[var(--color-bg-surface)]">
      <div className="mx-auto grid w-full max-w-[1440px] gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="flex flex-col gap-4">
          <p className="max-w-[44ch] text-[20px] leading-relaxed text-[var(--color-text-primary)]">
            Connect your website, backend, server and database, and see which part failed first.
          </p>
          <p className="text-[16px] text-[var(--color-text-muted)]">
            <span className="text-[var(--color-accent)]">Root-Cause Engine</span>, {year}
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap content-start gap-x-6 gap-y-3 text-[15px]">
          {FOOTER_LINKS.map((link) => (
            <NavLink key={link.to + link.label} to={link.to} className="link-dotted whitespace-nowrap">
              {link.label}
            </NavLink>
          ))}
        </nav>
        <p className="border-t border-[var(--color-border)] pt-5 text-[14px] leading-relaxed text-[var(--color-text-muted)] lg:col-span-2">
          © {year} Root-Cause Engine. A portfolio project, still being built. Features marked &ldquo;coming soon&rdquo;
          and the preview screens use sample data.
        </p>
      </div>
    </footer>
  );
}

/** The public site: masthead, the page, the letter close. */
export function SiteLayout() {
  return (
    <div className="flex min-h-screen w-full min-w-0 flex-col bg-[var(--color-bg-base)]">
      <RouteTitle />
      <Masthead />
      <main className="min-w-0 flex-1">
        <PageTransition />
      </main>
      <LetterClose />
    </div>
  );
}
