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
  /** Whether the off-canvas mobile drawer is open. Ignored at lg+ (the icon rail is always visible there). */
  open: boolean;
  onClose: () => void;
}

const ALL_GROUPS_FLAT = NAV_GROUPS;

function useVisibleGroups() {
  const { role } = useRole();
  return ALL_GROUPS_FLAT.filter((group) => !group.requiresRole || group.requiresRole === role);
}

/**
 * Left navigation, styled after the Stitch export's auto-expand icon rail
 * (`w-20 hover:w-64`, root_cause_engine_dashboard + every other screen):
 * a slim glass icon-only column that widens to reveal labels on hover,
 * reflowing content per the source markup rather than overlaying it.
 *
 * Below `lg` there isn't room for a hover affordance (no mouse, and the
 * collapsed rail alone would still eat a chunk of a phone screen), so it
 * falls back to the same off-canvas drawer pattern used before the Stitch
 * pass, just restyled to match.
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
    // the marketing home, not the login form — so let that redirect
    // settle, then override it on the next tick with a replace to "/".
    logout();
    setTimeout(() => navigate("/", { replace: true }), 0);
  }

  return (
    <>
      {/* ---- Desktop: hover-expand glass icon rail (lg+) ---------------- */}
      <aside
        className={cn(
          "group/rail relative hidden h-full w-20 shrink-0 flex-col overflow-hidden",
          "border-r border-[var(--color-border)] bg-[var(--color-bg-surface)]/70 backdrop-blur-2xl",
          "transition-[width] duration-300 ease-out hover:w-64 lg:flex",
        )}
      >
        <SidebarNav
          groups={visibleGroups}
          role={role}
          user={user}
          onLogout={handleLogout}
          expandable
        />
      </aside>

      {/* ---- Mobile / tablet: off-canvas drawer ------------------------- */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={onClose}
          role="presentation"
        />
      )}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex h-screen w-64 shrink-0 flex-col border-r border-[var(--color-border)]",
          "bg-[var(--color-bg-surface)]/95 backdrop-blur-2xl transition-transform duration-200 ease-out lg:hidden",
          open ? "translate-x-0" : "-translate-x-full",
        )}
        aria-hidden={!open || undefined}
        inert={!open || undefined}
      >
        <div className="flex h-[var(--spacing-topbar)] shrink-0 items-center justify-between gap-2 border-b border-[var(--color-border)] px-4">
          <Logo withWordmark />
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-raised)] hover:text-[var(--color-text-primary)]"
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
  /** Desktop rail only: labels fade/slide in on hover-expand rather than always showing. */
  expandable?: boolean;
}

function SidebarNav({ groups, role, user, onLogout, expandable = false }: SidebarNavProps) {
  const { plan } = usePlan();
  const locked = plan !== null && !plan.fullAccess;
  return (
    <>
      <nav className="flex-1 overflow-y-auto overflow-x-hidden px-2.5 py-3">
        <ul className="flex flex-col gap-0.5">
          {groups.map((group, groupIndex) => (
            <li key={group.label}>
              {/* A divider ahead of each group, plus (once the rail is
                  hover-expanded) the group's own name and the question it
                  answers — MONITOR / INVESTIGATE / UNDERSTAND is meant to
                  read as a visible three-stage hierarchy, not just a flat
                  icon stack with faint separators. */}
              {groupIndex > 0 && <div className="divider-fade my-2" />}
              <div
                className={cn(
                  "px-2.5 pb-1 pt-1.5",
                  expandable
                    ? "max-h-0 overflow-hidden opacity-0 transition-[max-height,opacity] duration-200 group-hover/rail:max-h-12 group-hover/rail:opacity-100"
                    : undefined,
                )}
              >
                <p className="label-caps whitespace-nowrap text-[15px] text-[var(--color-text-muted)]">
                  {group.label}
                </p>
                {group.question && (
                  <p className="whitespace-nowrap text-[16px] italic text-[var(--color-text-muted)]/70">
                    {group.question}
                  </p>
                )}
              </div>
              <ul className="flex flex-col gap-0.5">
                {group.items.map((item) => (
                  <li key={item.path}>
                    <NavLink
                      to={item.path}
                      end={item.path === "/overview"}
                      className={({ isActive }) =>
                        cn(
                          "flex items-center gap-3 rounded-sm border-l-2 border-transparent px-2.5 py-2 text-[19.5px] transition-colors",
                          isActive
                            ? "border-l-[var(--color-accent)] bg-[var(--color-accent-muted)] text-[var(--color-text-primary)]"
                            : item.accent
                              ? "text-[var(--color-secondary-strong)] hover:bg-[var(--color-bg-raised)]"
                              : "text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-raised)] hover:text-[var(--color-text-primary)]",
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <span className="relative shrink-0">
                            <item.icon
                              size={26}
                              strokeWidth={1.75}
                              className={cn(
                                "shrink-0 transition-[filter,color] duration-300",
                                isActive && "text-[var(--color-accent)] drop-shadow-[0_0_6px_var(--color-accent)]",
                                item.accent && !isActive && "text-[var(--color-secondary)]",
                                item.pro && locked && !isActive && "opacity-50",
                              )}
                            />
                            {item.pro && locked && (
                              <Lock
                                size={13}
                                strokeWidth={2.25}
                                aria-label="Pro"
                                className="absolute -bottom-1 -right-1.5 rounded-full bg-[var(--color-bg-surface)] p-px text-[var(--color-accent-strong)]"
                              />
                            )}
                          </span>
                          <span
                            className={cn(
                              "truncate whitespace-nowrap font-mono text-[17px] uppercase tracking-wider",
                              expandable && "opacity-0 transition-opacity duration-200 group-hover/rail:opacity-100",
                            )}
                          >
                            {item.label}
                          </span>
                          {item.pro && locked && (
                            <span
                              className={cn(
                                "ml-auto rounded-xs border border-[var(--color-accent)] px-1 font-mono text-[11px] uppercase text-[var(--color-accent-strong)]",
                                expandable && "opacity-0 transition-opacity duration-200 group-hover/rail:opacity-100",
                              )}
                            >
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

      {/* Read-only identity badge — not a switch. Role is derived from the
          signed-in account (see src/context/RoleContext.tsx /
          AuthContext.tsx's ADMIN_EMAIL), not a manual toggle anyone could
          flip, so this is just telling the user which account they're on. */}
      <div
        className={cn(
          "border-t border-[var(--color-border)] px-2.5 py-2.5",
          expandable && "opacity-0 transition-opacity duration-200 group-hover/rail:opacity-100",
        )}
      >
        <span className="block whitespace-nowrap pb-1.5 label-caps text-[var(--color-text-muted)]">
          Signed in as
        </span>
        <div
          className={cn(
            "flex items-center gap-1.5 whitespace-nowrap rounded-sm border px-2 py-1",
            role === "admin"
              ? "border-[var(--color-accent)]/40 bg-[var(--color-accent-muted)] text-[var(--color-accent-strong)]"
              : "border-[var(--color-border-strong)] bg-[var(--color-bg-raised)] text-[var(--color-text-secondary)]",
          )}
        >
          <StatusDot status={role === "admin" ? "info" : "unknown"} />
          <span className="text-[16.5px] font-medium">
            {role === "admin" ? "Administrator" : "Team Member"}
          </span>
        </div>
      </div>

      <div className="border-t border-[var(--color-border)] px-2.5 py-2">
        <NavLink
          to={SETTINGS_ITEM.path}
          className={({ isActive }) =>
            cn(
              "flex items-center gap-3 rounded-sm border-l-2 border-transparent px-2.5 py-2 text-[19.5px] transition-colors",
              isActive
                ? "border-l-[var(--color-accent)] bg-[var(--color-accent-muted)] text-[var(--color-text-primary)]"
                : "text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-raised)] hover:text-[var(--color-text-primary)]",
            )
          }
        >
          <SETTINGS_ITEM.icon size={26} strokeWidth={1.75} className="shrink-0" />
          <span
            className={cn(
              "truncate whitespace-nowrap font-mono text-[17px] uppercase tracking-wider",
              expandable && "opacity-0 transition-opacity duration-200 group-hover/rail:opacity-100",
            )}
          >
            {SETTINGS_ITEM.label}
          </span>
        </NavLink>

        <button
          type="button"
          onClick={onLogout}
          className="mt-0.5 flex w-full items-center gap-3 rounded-sm px-2.5 py-2 text-left text-[19.5px] text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-bg-raised)] hover:text-[var(--color-text-primary)]"
        >
          <LogOut size={26} strokeWidth={1.75} className="shrink-0" />
          <span
            className={cn(
              "min-w-0 flex-1 truncate whitespace-nowrap font-mono text-[17px] uppercase tracking-wider",
              expandable && "opacity-0 transition-opacity duration-200 group-hover/rail:opacity-100",
            )}
          >
            {user ? `Log out (${user.email})` : "Log out"}
          </span>
        </button>
      </div>
    </>
  );
}
