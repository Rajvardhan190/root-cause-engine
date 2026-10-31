import type { Status } from "../types/status";

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  title: string;
  /** Reuses the app's shared Status vocabulary purely for the colored dot:
   *  "healthy" = online, "warning" = away, "unknown" = offline. */
  presence: Status;
  lastActive: string;
}

/**
 * Mock team roster for the Admin Dashboard's new team-management panel.
 * Like every other `*-mock.ts` fixture in this app, this is static demo
 * data, not a real directory/user-management backend. The signed-in
 * admin's own account is merged in at render time (see
 * TeamManagementPanel.tsx) rather than hardcoded here, so it always
 * reflects whoever is actually logged in.
 */
export const TEAM_FIXTURE: TeamMember[] = [
  {
    id: "team-1",
    name: "Avery Chen",
    email: "avery.chen@acme.io",
    title: "Site Reliability Engineer",
    presence: "healthy",
    lastActive: "Just now",
  },
  {
    id: "team-2",
    name: "Priya Nair",
    email: "priya.nair@acme.io",
    title: "Backend Engineer",
    presence: "healthy",
    lastActive: "12m ago",
  },
  {
    id: "team-3",
    name: "Marcus Webb",
    email: "marcus.webb@acme.io",
    title: "Platform Engineer",
    presence: "warning",
    lastActive: "1h ago",
  },
  {
    id: "team-4",
    name: "Lina Torres",
    email: "lina.torres@acme.io",
    title: "Support Engineer",
    presence: "unknown",
    lastActive: "Yesterday",
  },
  {
    id: "team-5",
    name: "Dev Patel",
    email: "dev.patel@acme.io",
    title: "Site Reliability Engineer",
    presence: "unknown",
    lastActive: "2 days ago",
  },
];
