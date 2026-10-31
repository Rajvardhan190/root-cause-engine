import { Navigate, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { useAuth } from "../../context/AuthContext";

/**
 * Gates the product application behind the real sign-in state (see
 * AuthContext / src/lib/api.ts). Remembers where the visitor was headed so
 * Login can send them straight there afterward.
 *
 * While the session is still being restored from a stored token on app load
 * (`loading`), it renders nothing rather than redirecting — otherwise a page
 * refresh would briefly see "not authenticated yet" and bounce a logged-in
 * user to /login before `/auth/me` has had a chance to answer.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return null;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }

  return <>{children}</>;
}
