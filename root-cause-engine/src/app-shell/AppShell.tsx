import { Bell, ChevronDown, Lock, LogOut, Menu, Search, Settings, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { CommandPalette } from "../components/layout/CommandPalette";
import { NotificationsPopover } from "../components/layout/NotificationsPopover";
import { RouteTitle } from "../components/layout/RouteTitle";
import { PageTransition } from "../components/motion/PageTransition";
import { DemoBanner } from "../components/demo/DemoBanner";
import { SampleDataBanner } from "../components/demo/SampleDataBanner";
import { PlanBanner } from "../components/plan/PlanBanner";
import { Logo } from "../components/ui/Logo";
import { StatusDot } from "../components/ui/StatusDot";
import { useAuth } from "../context/AuthContext";
import { PlanProvider, usePlan } from "../context/PlanContext";
import { useRole } from "../context/RoleContext";
import { useIncidents } from "../hooks/useIncidents";
import { useServices } from "../hooks/useServices";
import { useSignals } from "../hooks/useSignals";
import { NAV_GROUPS, SETTINGS_ITEM } from "../routes/navigation";
import { cn } from "../utils/cn";

type Group = (typeof NAV_GROUPS)[number];

function matches(pathname: string, path: string) {
  return path === "/overview" ? pathname === "/overview" : pathname === path || pathname.startsWith(path + "/");
}

function useGroups(): Group[] {
  const { role } = useRole();
  return NAV_GROUPS.filter((group) => !group.requiresRole || group.requiresRole === role);
}

/** The group the current page belongs to (settings sits with Account). */
function useActiveGroup(groups: Group[]): Group | undefined {
  const { pathname } = useLocation();
  return (
    groups.find((g) => g.items.some((item) => matches(pathname, item.path))) ??
    (matches(pathname, SETTINGS_ITEM.path) ? groups.find((g) => g.label === "Account") : undefined)
  );
}

/** The account menu: who is signed in, settings, and log out. */
function AccountMenu() {
  const { user, logout } = useAuth();
  const { role } = useRole();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDown(e: PointerEvent) {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function handleLogout() {
    // Clearing auth while on a protected route makes RequireAuth redirect to
    // /login; an explicit "Log out" should land on the home page, so override
    // that redirect on the next tick.
    logout();
    setTimeout(() => navigate("/", { replace: true }), 0);
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex h-[40px] items-center gap-2 whitespace-nowrap border border-[var(--color-border)] px-3 text-[14px] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-raised)]"
      >
        <StatusDot status={role === "admin" ? "info" : "unknown"} />
        <span className="hidden sm:inline">{role === "admin" ? "Administrator" : "Team Member"}</span>
        <ChevronDown size={16} strokeWidth={1.75} aria-hidden="true" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-[calc(100%+6px)] z-50 flex w-[300px] flex-col border border-[var(--color-border-strong)] bg-[var(--color-bg-surface)]"
        >
          <div className="flex flex-col gap-1 border-b border-[var(--color-border)] px-4 py-3">
            <span className="text-[13px] text-[var(--color-text-muted)]">Signed in as</span>
            <span className="text-[15px] text-[var(--color-text-primary)]">
              {role === "admin" ? "Administrator" : "Team Member"}
            </span>
            {user && <span className="break-all text-[13px] text-[var(--color-text-muted)]">{user.email}</span>}
          </div>
          <Link
            role="menuitem"
            to={SETTINGS_ITEM.path}
            onClick={() => setOpen(false)}
            className="flex min-h-[44px] items-center gap-3 px-4 text-[15px] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-raised)]"
          >
            <SETTINGS_ITEM.icon size={18} strokeWidth={1.75} />
            {SETTINGS_ITEM.label}
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={handleLogout}
            className="flex min-h-[44px] items-center gap-3 border-t border-[var(--color-border)] px-4 text-left text-[15px] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-raised)]"
          >
            <LogOut size={18} strokeWidth={1.75} />
            {user ? `Log out (${user.email})` : "Log out"}
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * The app's top bar, in two rows: the wordmark, the question groups as tabs
 * (Monitor, Investigate, Understand, Account) and the tools on the right;
 * beneath it, the current group's pages as tabs, with the group's question.
 * Under 60rem both rows fold into one menu.
 */
function TopBar() {
  const groups = useGroups();
  const active = useActiveGroup(groups);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { plan } = usePlan();
  const locked = plan !== null && !plan.fullAccess;

  const [menuOpen, setMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const bellRef = useRef<HTMLButtonElement>(null);

  const { services } = useServices();
  const { incidents } = useIncidents();
  const { signals } = useSignals(12);
  const unreadCount = signals.filter((s) => s.severity === "critical" || s.severity === "warning").length;

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if (e.key === "/" && !isTyping) {
        e.preventDefault();
        setPaletteOpen(true);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((open) => !open);
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  const iconButton =
    "relative flex h-[40px] w-[40px] items-center justify-center border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-raised)] hover:text-[var(--color-text-primary)]";

  return (
    <header className="relative z-30 shrink-0 border-b border-[var(--color-border-strong)] bg-[var(--color-bg-base)]">
      {/* Row 1: wordmark, groups, tools. */}
      <div className="flex h-[60px] items-center gap-4 px-4 sm:px-6">
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          className={cn(iconButton, "lg:hidden")}
          aria-label={menuOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={menuOpen}
        >
          {menuOpen ? <X size={20} strokeWidth={1.75} /> : <Menu size={20} strokeWidth={1.75} />}
        </button>
        <Link to="/overview" aria-label="Root-Cause Engine overview" className="shrink-0">
          <Logo size={24} withWordmark className="[&>span:last-child]:text-[18px]" />
        </Link>

        <nav aria-label="Sections" className="ml-4 hidden h-full items-stretch lg:flex">
          {groups.map((group) => {
            const isActive = active?.label === group.label;
            return (
              <button
                key={group.label}
                type="button"
                onClick={() => navigate(group.items[0].path)}
                aria-current={isActive ? "true" : undefined}
                className={cn(
                  "flex items-center border-b-2 px-4 text-[15px]",
                  isActive
                    ? "border-[var(--color-accent)] text-[var(--color-accent)]"
                    : "border-transparent text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]",
                )}
              >
                {group.label}
              </button>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <span className="hidden items-center gap-1.5 border border-[var(--color-border)] px-2 py-1 text-[13px] text-[var(--color-healthy)] md:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-healthy)]" />
            production
          </span>
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="hidden h-[40px] items-center gap-3 border border-[var(--color-border)] px-3 text-[14px] text-[var(--color-text-muted)] hover:bg-[var(--color-bg-raised)] md:flex"
            aria-label="Search services and incidents"
            title="Search (press /)"
          >
            <Search size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Search</span>
            <kbd className="border border-[var(--color-border)] px-1.5 text-[12px]">/</kbd>
          </button>
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className={cn(iconButton, "md:hidden")}
            aria-label="Search services and incidents"
          >
            <Search size={18} strokeWidth={1.75} />
          </button>
          <button
            ref={bellRef}
            type="button"
            onClick={() => setNotifOpen((open) => !open)}
            className={iconButton}
            aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ""}`}
            aria-expanded={notifOpen}
          >
            <Bell size={18} strokeWidth={1.75} />
            {unreadCount > 0 && (
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[var(--color-critical)]" />
            )}
          </button>
          <Link to={SETTINGS_ITEM.path} className={cn(iconButton, "hidden sm:flex")} aria-label="Settings">
            <Settings size={18} strokeWidth={1.75} />
          </Link>
          <AccountMenu />
        </div>
      </div>

      {/* Row 2: the current group's pages, and its question. */}
      {active && (
        <div className="hidden h-[48px] items-stretch justify-between border-t border-[var(--color-border)] bg-[var(--color-bg-surface)] px-6 lg:flex">
          <nav aria-label={active.label} className="flex items-stretch">
            {active.items.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === "/overview"}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-2 border-r border-[var(--color-border)] px-5 text-[14.5px] first:border-l",
                    isActive
                      ? "bg-[var(--color-accent-muted)] text-[var(--color-text-primary)]"
                      : "text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-raised)]",
                  )
                }
              >
                <item.icon size={16} strokeWidth={1.75} className={item.accent ? "text-[var(--color-accent)]" : undefined} />
                {item.label}
                {item.pro && locked && <Lock size={13} strokeWidth={2.25} aria-label="Pro" className="text-[var(--color-warning)]" />}
              </NavLink>
            ))}
          </nav>
          {active.question && (
            <span className="flex items-center text-[14px] text-[var(--color-text-muted)]"># {active.question}</span>
          )}
        </div>
      )}

      {/* Under 60rem: every page in one menu. */}
      {menuOpen && (
        <nav aria-label="Navigation" className="flex max-h-[70vh] flex-col overflow-y-auto border-t border-[var(--color-border)] lg:hidden">
          {groups.map((group) => (
            <div key={group.label} className="border-b border-[var(--color-border)] py-2">
              <p className="px-4 py-1 text-[13px] text-[var(--color-text-muted)]">
                {group.label}
                {group.question ? ` · ${group.question}` : ""}
              </p>
              {group.items.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === "/overview"}
                  className={({ isActive }) =>
                    cn(
                      "flex min-h-[44px] items-center gap-3 px-4 text-[15px]",
                      isActive ? "bg-[var(--color-accent-muted)] text-[var(--color-accent)]" : "text-[var(--color-text-secondary)]",
                    )
                  }
                >
                  <item.icon size={18} strokeWidth={1.75} />
                  {item.label}
                  {item.pro && locked && <Lock size={13} strokeWidth={2.25} aria-label="Pro" className="text-[var(--color-warning)]" />}
                </NavLink>
              ))}
            </div>
          ))}
          <NavLink to={SETTINGS_ITEM.path} className="flex min-h-[44px] items-center gap-3 px-4 text-[15px] text-[var(--color-text-secondary)]">
            <SETTINGS_ITEM.icon size={18} strokeWidth={1.75} />
            {SETTINGS_ITEM.label}
          </NavLink>
        </nav>
      )}

      <NotificationsPopover open={notifOpen} onClose={() => setNotifOpen(false)} signals={signals} anchorRef={bellRef} />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} services={services} incidents={incidents} />
    </header>
  );
}

/**
 * The application shell: the two-row top bar, the banners, and the page in
 * one scrolling column with a gutter (the overview runs edge to edge).
 */
export function AppShell() {
  const { pathname } = useLocation();
  return (
    <PlanProvider>
      <div className="flex h-screen w-full flex-col overflow-hidden bg-[var(--color-bg-base)] [font-stretch:80%]">
        <RouteTitle />
        <TopBar />
        <main className="relative flex min-w-0 flex-1 flex-col overflow-y-auto">
          <DemoBanner />
          <PlanBanner />
          <SampleDataBanner />
          <div className={pathname === "/overview" ? undefined : "mx-auto w-full max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8"}>
            <PageTransition />
          </div>
        </main>
      </div>
    </PlanProvider>
  );
}
