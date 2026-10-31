/**
 * Thin client for the Root Cause Engine backend auth API.
 *
 * All calls go to `/api/...`, which the Vite dev server proxies to the
 * Spring Boot backend on http://localhost:8080 (see vite.config.ts). Using
 * a relative path means no backend URL is hard-coded into the app and the
 * browser treats it as same-origin, so there are no CORS issues in dev.
 *
 * The login session is an HttpOnly cookie set by the backend: the browser
 * sends it with every /api request by itself, and no script on the page
 * (including any injected one) can read it. The token is never kept in
 * localStorage. Requests that change something also carry
 * `X-Requested-With: rce` (see installApiHeaders), which other websites can't
 * add, so they can't make your browser change things for you.
 */

const API_BASE = "/api";
/** Where older versions kept the token; only cleared now. */
const TOKEN_KEY = "rootcause-engine.auth-token";

/** Adds the anti-forgery header to every request this app makes to its own /api. Call once at start-up. */
export function installApiHeaders(): void {
  const original = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const sameSiteApi = url.startsWith("/api/") || url.startsWith(`${window.location.origin}/api/`);
    if (!sameSiteApi) return original(input, init);
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    headers.set("X-Requested-With", "rce");
    return original(input, { ...init, headers, credentials: "same-origin" });
  };
}

export type UserRole = "user" | "admin";

export interface ApiUser {
  id: string;
  name: string;
  email: string;
  company: string;
  role: UserRole;
}

export interface AuthResult {
  token: string;
  user: ApiUser;
}

/**
 * What logging in returns. With two-step login switched on, the password
 * alone isn't enough: `twoStepRequired` is true and `ticket` must be sent
 * back with the code from the authenticator app (see apiLoginTwoStep).
 */
export interface LoginResult {
  token: string | null;
  user: ApiUser | null;
  twoStepRequired: boolean;
  ticket: string | null;
  /** The account must first confirm its email with the code we emailed (see apiVerifyEmail). */
  verificationRequired?: boolean;
}

/** Confirm the account's email with the emailed 6-digit code (may then ask for the two-step code). */
export async function apiVerifyEmail(ticket: string, code: string, remember = true): Promise<LoginResult> {
  return postAuth<LoginResult>("/auth/verify-email", { ticket, code, remember },
    "That code didn't work. Please try again.");
}

/** Email a new confirmation code. */
export async function apiResendVerification(ticket: string): Promise<{ message: string }> {
  return postAuth<{ message: string }>("/auth/verify-email/resend", { ticket }, "Could not send a new code.");
}

async function postAuth<T>(path: string, body: unknown, fallback: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Can't reach the server. Is the backend running on port 8080?");
  }
  if (!res.ok) {
    throw new Error(await errorMessage(res, fallback));
  }
  return (await res.json()) as T;
}

export interface SignupInput {
  name: string;
  email: string;
  company: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
  /** "Remember me": false makes the session end when the browser closes. */
  remember?: boolean;
}

/**
 * The session is in an HttpOnly cookie the page can't read, so there is no
 * token here any more; requests are signed in by the cookie. Kept so existing
 * callers still compile: it always returns null.
 */
export function getToken(): string | null {
  return null;
}

/** Removes a token an older version of the app left in browser storage. The session itself is the cookie. */
export function setToken(_token?: string | null, _remember?: boolean): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    // Storage may be blocked (private window); nothing to clean up then.
  }
}

/** Ends the session: the backend removes the cookie. */
export async function apiLogout(): Promise<void> {
  try {
    await fetch(`${API_BASE}/auth/logout`, { method: "POST" });
  } catch {
    // Offline: the cookie expires by itself.
  }
}

/** Pull the backend's human-readable error message out of a failed response. */
async function errorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { message?: string };
    if (data && typeof data.message === "string" && data.message.trim()) {
      return data.message;
    }
  } catch {
    // Non-JSON body (e.g. the backend is down) — fall through to the default.
  }
  return fallback;
}

export async function apiSignup(input: SignupInput): Promise<LoginResult> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/auth/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
  } catch {
    throw new Error("Can't reach the server. Is the backend running on port 8080?");
  }
  if (!res.ok) {
    throw new Error(await errorMessage(res, "Could not create your account. Please try again."));
  }
  return (await res.json()) as LoginResult;
}

export async function apiLogin(input: LoginInput): Promise<LoginResult> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
  } catch {
    throw new Error("Can't reach the server. Is the backend running on port 8080?");
  }
  if (!res.ok) {
    throw new Error(await errorMessage(res, "Could not log you in. Please try again."));
  }
  return (await res.json()) as LoginResult;
}

/** The read-only demo company ("Explore the live demo"); no password needed. */
export const DEMO_EMAIL = "demo@rootcause.io";

export async function apiDemo(): Promise<AuthResult> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/auth/demo`, { method: "POST" });
  } catch {
    throw new Error("Can't reach the server. Is the backend running on port 8080?");
  }
  if (!res.ok) {
    throw new Error(await errorMessage(res, "The live demo isn't available right now."));
  }
  return (await res.json()) as AuthResult;
}

/** Second step of a two-step login: the ticket from apiLogin plus the code from the authenticator app. */
export async function apiLoginTwoStep(ticket: string, code: string, remember = true): Promise<AuthResult> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/auth/login/two-step`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticket, code, remember }),
    });
  } catch {
    throw new Error("Can't reach the server. Is the backend running on port 8080?");
  }
  if (!res.ok) {
    throw new Error(await errorMessage(res, "That code didn't work. Please try again."));
  }
  return (await res.json()) as AuthResult;
}

/** Who is signed in, from the session cookie (used on app load). */
export async function apiMe(): Promise<ApiUser> {
  const res = await fetch(`${API_BASE}/auth/me`);
  if (!res.ok) {
    throw new Error(await errorMessage(res, "Session expired."));
  }
  return (await res.json()) as ApiUser;
}

export interface ForgotPasswordResult {
  message: string;
  /** The reset code, when an account was found; null otherwise. (In a real
   *  app this would be emailed, not returned — see the backend.) */
  token: string | null;
}

/** Start a password reset for an email. */
export async function apiForgotPassword(email: string): Promise<ForgotPasswordResult> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/auth/forgot-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
  } catch {
    throw new Error("Can't reach the server. Is the backend running on port 8080?");
  }
  if (!res.ok) {
    throw new Error(await errorMessage(res, "Could not start a password reset. Please try again."));
  }
  return (await res.json()) as ForgotPasswordResult;
}

/** Finish a password reset with a code + new password. */
export async function apiResetPassword(token: string, newPassword: string): Promise<{ message: string }> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/auth/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, newPassword }),
    });
  } catch {
    throw new Error("Can't reach the server. Is the backend running on port 8080?");
  }
  if (!res.ok) {
    throw new Error(await errorMessage(res, "Could not reset your password. Please try again."));
  }
  return (await res.json()) as { message: string };
}

/**
 * Authenticated GET for app data (services, etc.) — attaches the stored JWT
 * so the backend lets the request through. Throws a friendly error if the
 * server is unreachable or responds with an error status.
 */
export async function apiGet<T>(path: string): Promise<T> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  } catch {
    throw new Error("Can't reach the server. Is the backend running on port 8080?");
  }
  if (!res.ok) {
    throw new Error(await errorMessage(res, "Could not load data. Please try again."));
  }
  return (await res.json()) as T;
}

/** Like apiGet, but returns null on a 404 instead of throwing. */
export async function apiGetOrNull<T>(path: string): Promise<T | null> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  } catch {
    throw new Error("Can't reach the server. Is the backend running on port 8080?");
  }
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(await errorMessage(res, "Could not load data. Please try again."));
  }
  return (await res.json()) as T;
}

/** Authenticated POST (sends JSON, returns parsed JSON). */
export async function apiPost<T>(path: string, body: unknown): Promise<T> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Can't reach the server. Is the backend running on port 8080?");
  }
  if (!res.ok) {
    throw new Error(await errorMessage(res, "Request failed. Please try again."));
  }
  return (await res.json()) as T;
}

/** Authenticated PUT (sends JSON, returns parsed JSON). */
export async function apiPut<T>(path: string, body: unknown): Promise<T> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Can't reach the server. Is the backend running on port 8080?");
  }
  if (!res.ok) {
    throw new Error(await errorMessage(res, "Request failed. Please try again."));
  }
  return (await res.json()) as T;
}

/** Authenticated DELETE. */
export async function apiDelete(path: string): Promise<void> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: "DELETE",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  } catch {
    throw new Error("Can't reach the server. Is the backend running on port 8080?");
  }
  if (!res.ok) {
    throw new Error(await errorMessage(res, "Request failed. Please try again."));
  }
}
