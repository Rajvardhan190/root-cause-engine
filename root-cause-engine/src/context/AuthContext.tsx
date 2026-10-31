import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  apiDemo,
  apiLogin,
  apiLoginTwoStep,
  apiLogout,
  apiMe,
  apiResendVerification,
  apiSignup,
  apiVerifyEmail,
  getToken,
  setToken,
  type ApiUser,
  type SignupInput,
  type UserRole,
} from "../lib/api";

export type { UserRole };

/** The signed-in user. Shape matches what the backend returns (see api.ts). */
export type AuthUser = ApiUser;

interface AuthContextValue {
  isAuthenticated: boolean;
  user: AuthUser | null;
  /** True only during the initial "restore my session from a stored token"
   *  check on app load. Route guards wait on this so a page refresh doesn't
   *  bounce a logged-in user to /login before their session is restored. */
  loading: boolean;
  /** Real sign-in against the backend. Rejects (throws) on bad credentials.
   *  Resolves with `twoStepRequired: true` when the account also needs a code
   *  from an authenticator app; then call `completeTwoStep`. With `remember`
   *  false the session ends when the browser is closed. */
  login: (
    email: string,
    password: string,
    remember?: boolean,
  ) => Promise<{ twoStepRequired: boolean; verificationRequired: boolean }>;
  /** Finish a two-step login with the 6-digit code (or a recovery code). */
  completeTwoStep: (code: string) => Promise<void>;
  /** Real account creation against the backend. Rejects on failure (e.g.
   *  the email is already registered). Resolves with `verificationRequired`
   *  when the server emailed a code that must be entered first. */
  signup: (input: SignupInput) => Promise<{ verificationRequired: boolean }>;
  /** Confirm the email with the emailed code. May then need the two-step code. */
  completeVerification: (code: string) => Promise<{ twoStepRequired: boolean }>;
  /** Email a new confirmation code. */
  resendVerification: () => Promise<void>;
  /** Sign in to the read-only demo company (until the browser is closed). */
  enterDemo: () => Promise<void>;
  /** Use a renewed token (after a password change or "sign out everywhere"). */
  replaceToken: (token: string) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Real authentication, backed by the Spring Boot API (see src/lib/api.ts).
 *
 * `login`/`signup` call the backend, which verifies/creates the account in
 * PostgreSQL and returns a JWT; the token is stored in the browser and the
 * user is kept in React state. On app load, if a token is present, `/auth/me`
 * is called to restore the session (and the role) from the server — the role
 * is whatever the backend says, never derived on the client.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  // Between the password and the code of a two-step login.
  const [pending, setPending] = useState<{ ticket: string; remember: boolean } | null>(null);

  // On first load, ask the server who the session cookie belongs to (the page can't read the cookie itself).
  useEffect(() => {
    // A token an older version left in browser storage is no longer used: remove it.
    if (getToken() === null) setToken(null);
    let cancelled = false;
    apiMe()
      .then((restored) => {
        if (!cancelled) setUser(restored);
      })
      .catch(() => {
        // No session, or it expired: stay logged out.
        if (!cancelled) setUser(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      isAuthenticated: user !== null,
      user,
      loading,
      login: async (email: string, password: string, remember = true) => {
        const result = await apiLogin({ email: email.trim(), password, remember });
        if (result.verificationRequired && result.ticket) {
          setPending({ ticket: result.ticket, remember });
          return { twoStepRequired: false, verificationRequired: true };
        }
        if (result.twoStepRequired && result.ticket) {
          setPending({ ticket: result.ticket, remember });
          return { twoStepRequired: true, verificationRequired: false };
        }
        if (!result.user) {
          throw new Error("Could not log you in. Please try again.");
        }
        // The server has set the session cookie; nothing to store here.
        setUser(result.user);
        return { twoStepRequired: false, verificationRequired: false };
      },
      completeVerification: async (code: string) => {
        if (!pending) {
          throw new Error("Please log in again to get a new code.");
        }
        const result = await apiVerifyEmail(pending.ticket, code.trim(), pending.remember);
        if (result.twoStepRequired && result.ticket) {
          setPending({ ticket: result.ticket, remember: pending.remember });
          return { twoStepRequired: true };
        }
        if (!result.user) {
          throw new Error("Could not log you in. Please try again.");
        }
        setUser(result.user);
        setPending(null);
        return { twoStepRequired: false };
      },
      resendVerification: async () => {
        if (!pending) {
          throw new Error("Please log in again to get a new code.");
        }
        await apiResendVerification(pending.ticket);
      },
      completeTwoStep: async (code: string) => {
        if (!pending) {
          throw new Error("Please enter your email and password again.");
        }
        const result = await apiLoginTwoStep(pending.ticket, code.trim(), pending.remember);
        setUser(result.user);
        setPending(null);
      },
      signup: async (input: SignupInput) => {
        const result = await apiSignup({
          name: input.name.trim(),
          email: input.email.trim(),
          company: input.company.trim(),
          password: input.password,
        });
        if (result.verificationRequired && result.ticket) {
          setPending({ ticket: result.ticket, remember: true });
          return { verificationRequired: true };
        }
        if (!result.user) {
          throw new Error("Could not create your account. Please try again.");
        }
        setUser(result.user);
        return { verificationRequired: false };
      },
      enterDemo: async () => {
        const result = await apiDemo();
        setUser(result.user);
      },
      replaceToken: () => {
        // The server renews the session cookie itself (password change, sign out everywhere).
      },
      logout: () => {
        void apiLogout();
        setUser(null);
        setPending(null);
      },
    }),
    [user, loading, pending],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
