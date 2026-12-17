import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../../../contexts/useAuth";
import { useNoindex } from "../../../shared/seo/useNoindex";
import AuthChecking from "./AuthChecking";

/**
 * Protects a route by requiring an authenticated session AND the admin
 * or moderator app_metadata role.
 */
export default function RequireReviewer({ children }: { children: ReactNode }) {
  const { user, loading, isModerator } = useAuth();
  const location = useLocation();
  useNoindex();

  if (loading) {
    return <AuthChecking />;
  }

  if (!user) {
    return <Navigate to="/signin" state={{ from: location.pathname }} replace />;
  }

  if (!isModerator) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
