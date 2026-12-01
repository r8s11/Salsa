import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import SalsaSeguraLogo from "../../../components/ui/SalsaSeguraLogo";
import "../../../pages/auth/SignInPage.css";
import "./SignInForm.css";
import "./AuthPageFrame.css";

/**
 * Branded page shell for auth routes that open straight from an email link,
 * outside the site layout. Loads the sign-in styles itself, because the
 * visitor may never have opened the sign-in page in this session.
 */
export default function AuthPageFrame({ children }: { children: ReactNode }) {
  return (
    <main className="auth-page">
      <Link className="auth-logo" to="/" aria-label="Salsa Segura home">
        <SalsaSeguraLogo variant="full" size="lg" tone="brand" />
      </Link>
      <div className="auth-frame">{children}</div>
    </main>
  );
}
