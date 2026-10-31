import { Navigate } from "react-router-dom";
import type { ReactNode } from "react";
import { useRole } from "../../context/RoleContext";

/**
 * Gates the Admin Dashboard behind the signed-in account's derived role
 * (see RoleContext.tsx / AuthContext.tsx's ADMIN_EMAIL) — not just hiding
 * the sidebar link. A team-member account that navigates to /admin
 * directly (by typing the URL, a bookmark, etc.) is sent back to the
 * guided Overview page instead of the page ever rendering, matching the
 * sidebar already not offering it as an option.
 */
export function RequireAdmin({ children }: { children: ReactNode }) {
  const { role } = useRole();

  if (role !== "admin") {
    return <Navigate to="/overview" replace />;
  }

  return <>{children}</>;
}
