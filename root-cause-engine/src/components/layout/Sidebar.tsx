import { Lock, LogOut, X } from "lucide-react";
import { useEffect } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { usePlan } from "../../context/PlanContext";
import { useRole } from "../../context/RoleContext";
import { NAV_GROUPS, SETTINGS_ITEM } from "../../routes/navigation";
import { cn } from "../../utils/cn";
import { Logo } from "../ui/Logo";
import { StatusDot } from "../ui/StatusDot";

interface SidebarProps {
  /** Whether the off-canvas mobile drawer is open. Ignored at lg+ (the sidebar is always visible there). */
  open: boolean;
  onClose: () => void;
}

const ALL_GROUPS_FLAT = NAV_GROUPS;

function useVisibleGroups() {
  const { role } = useRole();
  return ALL_GROUPS_FLAT.filter((group) => !group.requiresRole || group.requiresRole === role);
}

/** The shared look of a sidebar row: the current page gets the amber edge. */
function rowClass(isActive: boolean, accent = false) {
  return cn(
    "flex min-h-[44px] items-center gap-3 rounded-md border-l-2 px-3 py-1.5 text-[15.5px] transition-colors",
    isActive
      ? "border-l-[var(--color-accent)] bg-[var(--color-bg-raised)] text-[var(--color-text-primary)]"
      : accent
        ? "border-l-transparent text-[var(--color-secondary-strong)] hover:bg-[var(--color-bg-raised)]"
        : "border-l-transparent text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-raised)] hover:text-[var(--color-text-primary)]",
  );
}

/**
 * Left navigation: a labelled column, always open at lg+ (it used to be an
 * icon rail that widened on hover). Each group shows its name and the
 * question it answers, so Monitor, Investigate and Understand read as three
 * stages. Below lg it is an off-canvas drawer opened from the top bar.
 */
export function Sidebar({ open, onClose }: SidebarProps) {
  const visibleGroups = useVisibleGroups();
  const { role } = useRole();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  function handleLogout() {
    // Clearing auth while still on a protected route makes RequireAuth
    // redirect to /login on its own (correct, if the user were kicked out
    // mid-session). But an explicit "Log out" click should land back on
    // the marketing home, not the login form, so let that redirect
    // settle, then override it on the next tick with a replace to "/".
    logout();
    setTimeout(() => navigate("/", { replace: true }), 0);
  }

  return (
    <>
      {/* ---- Desktop: the labelled column (lg+) ------------------------- */}
      <aside className="relative hidden h-full w-[300px] shrink-0 flex-col overflow-hidden border-r border-[var(--color-border)] bg-[var(--color-bg-deep)] lg:flex">
        <SidebarNav groups={visibleGroups} role={role} user={user} onLogout={handleLogout} />
      </aside>

      {/* ---- Mobile / tablet: off-canvas drawer ------------------------- */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-[var(--color-bg-deep)]/80 lg:hidden"
          onClick={onClose}
          role="presentation"
        />
      )}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex h-screen w-[300px] max-w-[85vw] shrink-0 flex-col border-r border-[var(--color-border)]",
          "bg-[var(--color-bg-deep)] transition-transform duration-200 ease-out lg:hidden",
          open ? "translate-x-0" : "-translate-x-full",
        )}
        aria-hidden={!open || undefined}
        inert={!open || undefined}
      >
        <div className="flex h-[72px] shrink-0 items-center justify-between gap-2 border-b border-[var(--color-border)] px-4">
          <Logo withWordmark />
          <button
            type="button"
            onClick={onClose}
            className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-md text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-bg-raised)] hover:text-[var(--color-text-primary)]"
            aria-label="Close navigation"
          >
            <X size={24} strokeWidth={1.75} />
          </button>
        </div>
        <SidebarNav groups={visibleGroups} role={role} user={user} onLogout={handleLogout} />
      </aside>
    </>
  );
}

interface SidebarNavProps {
  groups: typeof NAV_GROUPS;
  role: "user" | "admin";
  user: { email: string } | null;
  onLogout: () => void;
}

function SidebarNav({ groups, role, user, onLogout }: SidebarNavProps) {
  const { plan } = usePlan();
  const locked = plan !== null && !plan.fullAccess;
  return (
    <>
      <nav className="flex-1 overflow-y-auto overflow-x-hidden px-3 py-4">
        <ul className="flex flex-col gap-4">
          {groups.map((group) => (
            <li key={group.label}>
              {/* The group's own name and the question it answers. */}
              <div className="px-3 pb-1.5">
                <p className="text-[14px] font-medium text-[var(--color-text-secondary)]">{group.label}</p>
                {group.question && <p className="text-[14px] text-[var(--color-text-muted)]">{group.question}</p>}
              </div>
              <ul className="flex flex-col gap-0.5">
                {group.items.map((item) => (
                  <li key={item.path}>
                    <NavLink
                      to={item.path}
                      end={item.path === "/overview"}
                      className={({ isActive }) => rowClass(isActive, item.accent)}
                    >
                      {({ isActive }) => (
                        <>
                          <span className="relative shrink-0">
                            <item.icon
                              size={22}
                              strokeWidth={1.75}
                              className={cn(
                                "shrink-0",
                                isActive && "text-[var(--color-accent)]",
                                item.accent && !isActive && "text-[var(--color-secondary)]",
                                item.pro && locked && !isActive && "opacity-50",
                              )}
                            />
                            {item.pro && locked && (
                              <Lock
                                size={13}
                                strokeWidth={2.25}
                                aria-label="Pro"
                                className="absolute -bottom-1 -right-1.5 rounded-full bg-[var(--color-bg-deep)] p-px text-[var(--color-accent-strong)]"
                              />
                            )}
                          </span>
                          <span className="min-w-0 flex-1 truncate whitespace-nowrap">{item.label}</span>
                          {item.pro && locked && (
                            <span className="ml-auto rounded-sm border border-[var(--color-border)] bg-[var(--color-accent-muted)] px-1.5 text-[13px] font-medium text-[var(--color-accent-strong)]">
                              Pro
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </nav>

      {/* Read-only identity badge, not a switch. Role is derived from the
          signed-in account (see src/context/RoleContext.tsx /
          AuthContext.tsx's ADMIN_EMAIL), so this just tells the user which
          account they're on. */}
      <div className="border-t border-[var(--color-border)] px-3 py-3">
        <span className="block whitespace-nowrap px-1 pb-1.5 text-[14px] font-medium text-[var(--color-text-muted)]">
          Signed in as
        </span>
        <div
          className={cn(
            "flex items-center gap-2 whitespace-nowrap rounded-md border px-2.5 py-1.5",
            role === "admin"
              ? "border-[var(--color-border)] bg-[var(--color-accent-muted)] text-[var(--color-accent-strong)]"
              : "border-[var(--color-border-strong)] bg-[var(--color-bg-surface)] text-[var(--color-text-secondary)]",
          )}
        >
          <StatusDot status={role === "admin" ? "info" : "unknown"} />
          <span className="text-[14.5px] font-medium">{role === "admin" ? "Administrator" : "Team Member"}</span>
        </div>
      </div>

      <div className="flex flex-col gap-0.5 border-t border-[var(--color-border)] px-3 py-2">
        <NavLink to={SETTINGS_ITEM.path} className={({ isActive }) => rowClass(isActive)}>
          <SETTINGS_ITEM.icon size={22} strokeWidth={1.75} className="shrink-0" />
          <span className="truncate whitespace-nowrap">{SETTINGS_ITEM.label}</span>
        </NavLink>

        <button type="button" onClick={onLogout} className={cn(rowClass(false), "w-full text-left")}>
          <LogOut size={22} strokeWidth={1.75} className="shrink-0" />
          <span className="flex min-w-0 flex-1 flex-col leading-tight">
            <span>Log out</span>
            {user && <span className="break-all text-[13.5px] text-[var(--color-text-muted)]">({user.email})</span>}
          </span>
        </button>
      </div>
    </>
  );
}
