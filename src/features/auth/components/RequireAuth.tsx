import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../../../contexts/useAuth";
import AuthChecking from "./AuthChecking";

/**
 * Protects a route by requiring an authenticated session.
 * Redirects to /signin with the current location as state so the
 * sign-in page can redirect back after auth.
 */
export default function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <AuthChecking />;
  }

  if (!user) {
    return <Navigate to="/signin" state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
}
