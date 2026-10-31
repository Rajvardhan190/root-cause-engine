import { apiDelete, apiGet, apiPost, getToken } from "../lib/api";

/** The signed-in person's own account and its security settings. */

/** The made-up Acme Shop that fills every section until real things are connected. */
export interface SampleDataStatus {
  on: boolean;
  available: boolean;
}

export const fetchSampleData = () => apiGet<SampleDataStatus>("/account/sample-data");
export const addSampleData = () => apiPost<{ on: boolean }>("/account/sample-data", {});
export const removeSampleData = () => apiDelete("/account/sample-data");

export interface Account {
  name: string;
  email: string;
  company: string;
  role: "user" | "admin";
  createdAt: string;
  lastLoginAt: string | null;
  twoStepEnabled: boolean;
  recoveryCodesLeft: number;
}

interface TokenResult {
  token: string;
}

export const fetchAccount = () => apiGet<Account>("/account");

export interface PlanUsage {
  /** "trial" = the 7 days of Pro every new account gets. */
  planId: "free" | "trial" | "pro" | "enterprise";
  planName: string;
  /** The whole dashboard; false on Free (website & API checks only). */
  fullAccess: boolean;
  /** When the Pro trial ends (only while it runs). */
  trialEndsAt: string | null;
  /** null = unlimited */
  maxServices: number | null;
  usedServices: number;
  /** null = all of it */
  incidentHistoryDays: number | null;
  /** When the current paid month ends, or null. */
  paidUntil: string | null;
  complimentary: boolean;
}

export const fetchPlan = () => apiGet<PlanUsage>("/account/plan");

export const changePassword = (currentPassword: string, newPassword: string) =>
  apiPost<TokenResult>("/account/password", { currentPassword, newPassword });

export const signOutEverywhere = () => apiPost<TokenResult>("/account/sign-out-everywhere", {});

export const startTwoStep = () => apiPost<{ secret: string; otpauthUrl: string }>("/account/two-step/setup", {});

export const enableTwoStep = (code: string) =>
  apiPost<{ recoveryCodes: string[] }>("/account/two-step/enable", { code });

export const newRecoveryCodes = (code: string) =>
  apiPost<{ recoveryCodes: string[] }>("/account/two-step/recovery-codes", { code });

/** Turns two-step login off (returns no body). */
export async function disableTwoStep(password: string, code: string): Promise<void> {
  await sendJson("POST", "/account/two-step/disable", { password, code });
}

/** Deletes the account and everything in it. Needs the password. */
export async function deleteAccount(password: string): Promise<void> {
  await sendJson("DELETE", "/account", { password });
}

/** Downloads everything stored about the account as a JSON file. */
export async function downloadMyData(): Promise<void> {
  const res = await fetch("/api/account/export", { headers: authHeader() });
  if (!res.ok) throw new Error("Could not prepare your data. Please try again.");
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = "root-cause-engine-my-data.json";
  a.click();
  URL.revokeObjectURL(url);
}

function authHeader(): Record<string, string> {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** For calls that answer with no body (204) or need a body on DELETE. */
async function sendJson(method: string, path: string, body: unknown): Promise<void> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: { "Content-Type": "application/json", ...authHeader() },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Can't reach the server. Is the backend running on port 8080?");
  }
  if (!res.ok) {
    let message = "Request failed. Please try again.";
    try {
      const data = (await res.json()) as { message?: string };
      if (data.message) message = data.message;
    } catch {
      // No JSON body.
    }
    throw new Error(message);
  }
}
