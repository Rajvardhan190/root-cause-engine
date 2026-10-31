import { apiDelete, apiGet, apiPost, apiPut, getToken } from "../lib/api";
import type { Status } from "../types/status";

/**
 * Data-access layer for the admin console (`/api/admin/*`). The server only
 * answers these for accounts with the admin role; anyone else gets a 403.
 */

export interface AdminStats {
  users: number;
  admins: number;
  services: number;
  connectedServices: number;
  notConnectedServices: number;
  projects: number;
  serviceLinks: number;
  openIncidents: number;
  autoIncidents: number;
  checksStored: number;
  signals: number;
  startedAt: string;
  uptimeSeconds: number;
  javaVersion: string;
  databaseOk: boolean;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  company: string;
  role: "user" | "admin";
  createdAt: string;
  /** The designated main admin account (can't be demoted or deleted). */
  mainAdmin: boolean;
  /** The account that is looking at this list. */
  you: boolean;
}

export interface AdminProjectPart {
  id: string;
  name: string;
  role: string | null;
  status: Status;
  connected: boolean;
}

export interface AdminProject {
  name: string;
  /** The account the project belongs to (two accounts may use the same name). */
  owner: string | null;
  parts: AdminProjectPart[];
  status: Status;
}

export interface AuditEntry {
  actor: string;
  action: string;
  target: string | null;
  detail: string | null;
  at: string;
}

export interface ResetCode {
  email: string;
  code: string;
  validMinutes: number;
}

export const fetchAdminStats = () => apiGet<AdminStats>("/admin/stats");

export const fetchAdminUsers = () => apiGet<AdminUser[]>("/admin/users");

export const setUserRole = (id: string, role: "user" | "admin") =>
  apiPut<AdminUser>(`/admin/users/${encodeURIComponent(id)}/role`, { role });

export const deleteAdminUser = (id: string) => apiDelete(`/admin/users/${encodeURIComponent(id)}`);

export const createResetCode = (id: string) =>
  apiPost<ResetCode>(`/admin/users/${encodeURIComponent(id)}/reset-code`, {});

export const fetchAdminProjects = () => apiGet<AdminProject[]>("/admin/projects");

export const deleteAdminProject = (name: string, owner: string | null) =>
  apiDelete(
    `/admin/projects?name=${encodeURIComponent(name)}${owner ? `&owner=${encodeURIComponent(owner)}` : ""}`,
  );

export const pruneHistory = () => apiPost<{ deleted: number }>("/admin/maintenance/prune", {});

export const checkAllNow = () => apiPost<{ started: boolean }>("/admin/maintenance/check-all", {});

export const fetchAudit = (limit = 50) => apiGet<AuditEntry[]>(`/admin/audit?limit=${limit}`);

export interface AdminInsights {
  users: number;
  signups7d: number;
  signups30d: number;
  signupsByDay: { day: string; count: number }[];
  plans: Record<"free" | "trial" | "pro" | "enterprise", number>;
  twoStepUsers: number;
  revenueThisMonthPaise: number;
  revenueTotalPaise: number;
  paidPayments: number;
  services: number;
  connectedServices: number;
  openIncidents: number;
  alertChannels: number;
  alertsSent24h: number;
  heapUsedMb: number;
  heapMaxMb: number;
  databaseMb: number | null;
  threads: number;
  openIncidentList: { id: string; title: string; serviceName: string; owner: string | null; startedAt: string }[];
}

export interface AdminUserDetail {
  id: string;
  name: string;
  email: string;
  company: string;
  role: "user" | "admin";
  plan: "free" | "trial" | "pro" | "enterprise";
  services: number;
  twoStep: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface AdminPayment {
  id: string;
  email: string;
  plan: string;
  amountPaise: number;
  currency: string;
  status: "CREATED" | "PAID" | string;
  createdAt: string;
  paidAt: string | null;
}

export const fetchAdminInsights = () => apiGet<AdminInsights>("/admin/insights");

export const fetchAdminUserDetails = () => apiGet<AdminUserDetail[]>("/admin/users/details");

export const fetchAdminPayments = () => apiGet<AdminPayment[]>("/admin/payments");

/** Support: end every session of an account. */
export async function adminSignOutUser(id: string): Promise<void> {
  await apiPostNoBody(`/admin/users/${encodeURIComponent(id)}/sign-out-everywhere`);
}

/** Support: switch off two-step login for a locked-out account. */
export async function adminTwoStepOff(id: string): Promise<void> {
  await apiPostNoBody(`/admin/users/${encodeURIComponent(id)}/two-step-off`);
}

/** "₹1,234" from paise. */
export function rupees(paise: number): string {
  return `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;
}

async function apiPostNoBody(path: string): Promise<void> {
  const token = getToken();
  const res = await fetch(`/api${path}`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    let message = "That didn't work. Please try again.";
    try {
      const data = (await res.json()) as { message?: string };
      if (data.message) message = data.message;
    } catch {
      // No JSON body.
    }
    throw new Error(message);
  }
}
