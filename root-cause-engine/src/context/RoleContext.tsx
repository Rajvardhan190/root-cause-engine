import { createContext, useContext, useMemo } from "react";
import type { ReactNode } from "react";
import { useAuth } from "./AuthContext";
import type { UserRole } from "./AuthContext";

export type { UserRole };

interface RoleContextValue {
  role: UserRole;
}

const RoleContext = createContext<RoleContextValue | null>(null);

/**
 * The signed-in account's role, derived from real auth state — not a
 * manual "view as" switch. Previously anyone could flip between User and
 * Admin with a sidebar toggle with no login involved at all; now `role`
 * always matches whichever account is actually signed in (see
 * `ADMIN_EMAIL` in AuthContext.tsx), so a team-member account can never
 * see or reach the Admin Dashboard, and there is nothing to flip.
 *
 * Kept as its own small context — rather than having every consumer call
 * `useAuth()` directly and read `.user?.role` — purely so the seam for
 * "where does role come from" stays in one place; swapping in a real
 * backend-issued role later only means changing this file.
 */
export function RoleProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const value = useMemo<RoleContextValue>(() => ({ role: user?.role ?? "user" }), [user]);
  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
}

export function useRole(): RoleContextValue {
  const ctx = useContext(RoleContext);
  if (!ctx) throw new Error("useRole must be used within a RoleProvider");
  return ctx;
}
