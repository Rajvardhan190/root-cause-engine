import { Bell, Menu, Search, Settings } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { CommandPalette } from "./CommandPalette";
import { NotificationsPopover } from "./NotificationsPopover";
import { NAV_GROUPS, SETTINGS_ITEM } from "../../routes/navigation";
import { useIncidents } from "../../hooks/useIncidents";
import { useServices } from "../../hooks/useServices";
import { useSignals } from "../../hooks/useSignals";
import { Logo } from "../ui/Logo";

const ALL_ITEMS = [...NAV_GROUPS.flatMap((g) => g.items), SETTINGS_ITEM];

function useCurrentTitle(): string {
  const { pathname } = useLocation();
  if (pathname.startsWith("/incidents/") && pathname !== "/incidents/") {
    return "Incident Detail";
  }
  const match = ALL_ITEMS.find((item) =>
    item.path === "/" ? pathname === "/" : pathname.startsWith(item.path),
  );
  return match?.label ?? "Not Found";
}

interface TopbarProps {
  /** Opens the mobile/tablet nav drawer. No-op visually at lg+, where the sidebar rail is always visible. */
  onOpenNav: () => void;
}

/**
 * Full-width glassmorphic topbar, matching the Stitch export's chrome:
 * wordmark on the left, current section title, search / notifications /
 * settings / avatar on the right. The sidebar sits below this, not beside
 * it — this bar spans the whole viewport width.
 */
export function Topbar({ onOpenNav }: TopbarProps) {
  const title = useCurrentTitle();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const bellRef = useRef<HTMLButtonElement>(null);

  const { services } = useServices();
  const { incidents } = useIncidents();
  const { signals } = useSignals(12);
  const unreadCount = signals.filter((s) => s.severity === "critical" || s.severity === "warning").length;

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);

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

  return (
    <header className="relative z-30 flex h-[var(--spacing-topbar)] shrink-0 items-center justify-between gap-3 border-b border-[var(--color-border)] bg-[var(--color-bg-surface)]/70 px-4 backdrop-blur-2xl sm:px-5">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={onOpenNav}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-bg-raised)] hover:text-[var(--color-text-primary)] lg:hidden"
          aria-label="Open navigation"
        >
          <Menu size={24} strokeWidth={1.75} />
        </button>
        <Logo size={30} withWordmark className="hidden sm:flex" />
        <div className="hidden h-6 w-px bg-[var(--color-border-strong)] sm:block" />
        <h1 className="truncate label-caps text-[var(--color-text-secondary)]">{title}</h1>
      </div>

      <div className="flex shrink-0 items-center gap-0.5 sm:gap-1.5">
        <span className="mr-1 hidden items-center gap-1.5 rounded-full border border-[var(--color-healthy)]/40 bg-[var(--color-healthy-muted)] px-2 py-0.5 label-caps text-[var(--color-healthy-strong)] sm:inline-flex">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-healthy)]" />
          production
        </span>
        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          className="flex h-8 w-8 items-center justify-center rounded-sm text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-bg-raised)] hover:text-[var(--color-accent)]"
          aria-label="Search services and incidents"
          title="Search (press /)"
        >
          <Search size={24} strokeWidth={1.75} />
        </button>
        <button
          ref={bellRef}
          type="button"
          onClick={() => setNotifOpen((open) => !open)}
          className="relative flex h-8 w-8 items-center justify-center rounded-sm text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-bg-raised)] hover:text-[var(--color-accent)]"
          aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ""}`}
          aria-expanded={notifOpen}
        >
          <Bell size={24} strokeWidth={1.75} />
          {unreadCount > 0 && (
            <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[var(--color-critical)] shadow-[0_0_6px_var(--color-critical)]" />
          )}
        </button>
        <Link
          to={SETTINGS_ITEM.path}
          className="flex h-8 w-8 items-center justify-center rounded-sm text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-bg-raised)] hover:text-[var(--color-accent)]"
          aria-label="Settings"
        >
          <Settings size={24} strokeWidth={1.75} />
        </Link>
        <div className="ml-1 hidden h-8 w-8 items-center justify-center rounded-full border border-[var(--color-border-strong)] bg-[var(--color-bg-raised)] label-caps text-[var(--color-text-secondary)] sm:flex">
          RC
        </div>
      </div>

      <NotificationsPopover
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        signals={signals}
        anchorRef={bellRef}
      />
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        services={services}
        incidents={incidents}
      />
    </header>
  );
}
