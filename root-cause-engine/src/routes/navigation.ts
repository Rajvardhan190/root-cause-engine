import {
  Activity,
  Bell,
  CreditCard,
  Gauge,
  GitBranch,
  LayoutGrid,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  Siren,
  Waypoints,
} from "lucide-react";
import type { ComponentType } from "react";

export interface NavItem {
  label: string;
  path: string;
  icon: ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
  /** Tints the icon accent-blue even when the item isn't the active route —
   *  used for Root Cause, so the flagship feature reads as distinct from
   *  the other Explore tools rather than just one more list entry. */
  accent?: boolean;
  /** Part of Pro: shows a lock on the Free plan (the page itself shows the upgrade screen). */
  pro?: boolean;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
  /** A one-line answer to "why would I come here?", shown under the group
   *  label once the rail is expanded — the plain-language hook that makes
   *  the MONITOR / INVESTIGATE / UNDERSTAND hierarchy legible to someone
   *  who has never used an observability tool before. */
  question?: string;
  /** Only rendered for this role; omit to show to everyone. Admin-only
   *  groups are a frontend "view as" convenience, not real access control
   *  — see src/context/RoleContext.tsx. */
  requiresRole?: "admin";
}

/**
 * Single source of truth for the sidebar. Grouped by the question someone
 * is actually trying to answer, in the order a real investigation moves
 * through it — a deliberate, visible three-stage hierarchy rather than a
 * flat feature list:
 *  - MONITOR: "Is everything okay?" — at-a-glance system state
 *  - INVESTIGATE: "Something's wrong — what's going on?" — every tool for
 *    digging into a live problem, from the incident itself down to raw
 *    telemetry
 *  - UNDERSTAND: "Why did it happen?" — the guided root-cause workflow,
 *    the product's flagship feature, so its icon stays accent-tinted even
 *    when inactive
 *  - ADMIN: the system-wide operational dashboard (admin view only)
 *
 * Nothing was removed to get here — every page from the old Home / Monitor
 * / Investigate / Explore split still exists, just regrouped around these
 * three questions instead of by feature category.
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Monitor",
    question: "Is everything okay?",
    items: [
      { label: "Overview", path: "/overview", icon: LayoutGrid },
      { label: "Services", path: "/services", icon: Gauge },
      { label: "Alerts", path: "/alerts", icon: Bell },
    ],
  },
  {
    label: "Investigate",
    question: "Something's wrong — what's going on?",
    items: [
      { label: "Incidents", path: "/incidents", icon: Siren },
      { label: "Dependencies", path: "/dependencies", icon: Waypoints, pro: true },
      { label: "Logs", path: "/logs", icon: ScrollText, pro: true },
      { label: "Metrics", path: "/metrics", icon: Activity, pro: true },
      { label: "Traces", path: "/traces", icon: GitBranch, pro: true },
    ],
  },
  {
    label: "Understand",
    question: "Why did it happen?",
    items: [{ label: "Root Cause", path: "/root-cause", icon: Search, accent: true, pro: true }],
  },
  {
    label: "Account",
    question: "What am I paying for?",
    items: [{ label: "Plans & billing", path: "/plans", icon: CreditCard }],
  },
  {
    label: "Admin",
    items: [{ label: "Admin Console", path: "/admin", icon: ShieldCheck }],
    requiresRole: "admin",
  },
];

export const SETTINGS_ITEM: NavItem = {
  label: "Account & security",
  path: "/settings",
  icon: Settings,
};
