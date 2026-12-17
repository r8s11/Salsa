import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../../../contexts/useAuth";
import { useNoindex } from "../../../shared/seo/useNoindex";
import AuthChecking from "./AuthChecking";

/**
 * Protects a route by requiring an authenticated session.
 * Redirects to /signin with the current location as state so the
 * sign-in page can redirect back after auth.
 */
export default function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  // Everything behind this guard is per-user: never a search result, even
  // when the visitor is signed out and sees the redirect shell.
  useNoindex();

  if (loading) {
    return <AuthChecking />;
  }

  if (!user) {
    return <Navigate to="/signin" state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
}
