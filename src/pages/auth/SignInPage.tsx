import { Link } from "react-router-dom";
import SignInForm from "../../features/auth/components/SignInForm";
import SalsaSeguraLogo from "../../components/ui/SalsaSeguraLogo";
import { ContextHelp } from "../../features/help/ContextHelp";
import { useNoindex } from "../../shared/seo/useNoindex";
import "./SignInPage.css";

export default function SignInPage() {
  useNoindex();
  return (
    <main className="auth-page">
      <Link className="auth-logo" to="/" aria-label="Salsa Segura home">
        <SalsaSeguraLogo variant="full" size="lg" tone="brand" />
      </Link>
      <div className="auth-shell">
        <section className="auth-story" aria-labelledby="auth-story-heading">
          <h1 id="auth-story-heading">Your city. Your rhythm. Your calendar.</h1>
          <p>
            Sign in to submit events, track moderation status, and help keep the dance floor moving.
          </p>
          <ContextHelp context={{ surface: "sign-in" }} />
        </section>
        <SignInForm />
      </div>
    </main>
  );
}
