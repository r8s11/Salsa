import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../../../contexts/useAuth";
import { useNoindex } from "../../../shared/seo/useNoindex";
import AuthChecking from "./AuthChecking";

/**
 * Protects a route by requiring an authenticated session AND the admin
 * app_metadata role. A visitor with no session goes to /signin with the
 * current path as `from`, which the sign-in form sends them back to; a
 * signed-in non-admin (including a moderator) is bounced to the home page.
 */
export default function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, loading, isAdmin } = useAuth();
  const location = useLocation();
  useNoindex();

  if (loading) return <AuthChecking />;
  if (!user) return <Navigate to="/signin" state={{ from: location.pathname }} replace />;
  if (!isAdmin) return <Navigate to="/" replace />;
  return <>{children}</>;
}
