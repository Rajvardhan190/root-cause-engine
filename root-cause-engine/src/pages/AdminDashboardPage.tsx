import { useEffect, useState } from "react";
import { ScreenHeader } from "../app-shell/screen";
import { useSearchParams } from "react-router-dom";
import { CreditCard, FolderKanban, LayoutDashboard, ScrollText, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { AdminAuditPanel } from "../components/admin/AdminAuditPanel";
import { AdminOverviewPanel } from "../components/admin/AdminOverviewPanel";
import { AdminPaymentsPanel } from "../components/admin/AdminPaymentsPanel";
import { AdminProjectsPanel } from "../components/admin/AdminProjectsPanel";
import { AdminUsersPanel } from "../components/admin/AdminUsersPanel";
import { fetchAdminStats } from "../services/adminApi";
import { cn } from "../utils/cn";

type Tab = "overview" | "users" | "projects" | "payments" | "audit";

const TABS: { key: Tab; label: string; icon: LucideIcon }[] = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "users", label: "Users", icon: Users },
  { key: "projects", label: "Projects", icon: FolderKanban },
  { key: "payments", label: "Payments", icon: CreditCard },
  { key: "audit", label: "Audit log", icon: ScrollText },
];

function isTab(value: string | null): value is Tab {
  return TABS.some((t) => t.key === value);
}

/**
 * The admin console (administrators only; the server enforces this on every
 * /api/admin route, and the route itself is behind RequireAdmin):
 *  - Overview: growth, plans, revenue, system health, open incidents, maintenance
 *  - Users: search and filter, roles, reset codes, support actions, delete
 *  - Projects: every website/app setup, delete a whole project
 *  - Payments: every payment and the totals
 *  - Audit log: a record of everything admins changed, with CSV export
 * The open section is kept in the address (?tab=users) so it survives a reload.
 */
export function AdminDashboardPage() {
  const [params, setParams] = useSearchParams();
  const requested = params.get("tab");
  const tab: Tab = isTab(requested) ? requested : "overview";
  const [systemOk, setSystemOk] = useState<boolean | null>(null);

  useEffect(() => {
    let alive = true;
    const check = () =>
      fetchAdminStats()
        .then((s) => alive && setSystemOk(s.databaseOk))
        .catch(() => alive && setSystemOk(false));
    void check();
    const timer = setInterval(check, 30000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  function open(next: Tab) {
    setParams(next === "overview" ? {} : { tab: next }, { replace: true });
  }

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeader
        title="Admin Console"
        technical="Administration"
        line="Run the platform: accounts, projects, payments and system health in one place."
        actions={
          <span
            role="status"
            className={cn(
              "inline-flex h-[40px] items-center gap-2 border px-3 text-[14px]",
              systemOk === false
                ? "border-[var(--color-critical)] text-[var(--color-critical-strong)]"
                : "border-[var(--color-border-strong)] text-[var(--color-text-secondary)]",
            )}
          >
            <span
              className="h-2 w-2 rounded-full"
              style={{
                background:
                  systemOk === null ? "var(--color-unknown)" : systemOk ? "var(--color-healthy)" : "var(--color-critical)",
              }}
            />
            {systemOk === null ? "Checking systems…" : systemOk ? "All systems normal" : "Database not reachable"}
          </span>
        }
      />

      <div role="tablist" aria-label="Admin sections" className="flex overflow-x-auto border-b border-[var(--color-border-strong)] [scrollbar-width:none]">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => open(t.key)}
              className={cn(
                "-mb-px flex h-[44px] shrink-0 items-center gap-2 border-b-2 px-4 text-[14.5px]",
                active
                  ? "border-[var(--color-accent)] text-[var(--color-accent)]"
                  : "border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]",
              )}
            >
              <Icon size={16} strokeWidth={1.75} />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === "overview" && <AdminOverviewPanel onOpen={open} />}
      {tab === "users" && <AdminUsersPanel />}
      {tab === "projects" && <AdminProjectsPanel />}
      {tab === "payments" && <AdminPaymentsPanel />}
      {tab === "audit" && <AdminAuditPanel />}
    </div>
  );
}
