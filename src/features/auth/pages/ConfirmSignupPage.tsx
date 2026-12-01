import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { supabase } from "../../../lib/supabase";
import { useAuth } from "../../../contexts/useAuth";
import { roleFromUser } from "../../../contexts/authContextObject";
import { resolveCallbackDestination } from "../../../lib/authDestination";
import { consumeAuthIntent } from "../../../lib/authIntent";
import { consumeAuthReturnDestination } from "../../../lib/authReturnDestination";
import { clearConfirmLink, readConfirmLink } from "../../../lib/authConfirmLink";
import FormFieldError from "../../../shared/forms/FormFieldError";
import { fieldErrorProps } from "../../../shared/forms/fieldErrorProps";
import Button from "../../../components/ui/Button";
import AuthPageFrame from "../components/AuthPageFrame";
import ButtonLink from "../../../components/ui/ButtonLink";
import "./AuthCallback.css";

type Status = "ready" | "confirming" | "confirmed" | "failed";
type ResendStatus = "idle" | "pending" | "sent" | "failed";

/**
 * Signup confirmation, deliberately never Supabase's own single-shot GET
 * /auth/v1/verify: enterprise link scanners (Microsoft Safe Links, etc.)
 * prefetch that URL and silently consume the token before the recipient
 * clicks it. Loading this route never verifies anything: verifyOtp() runs
 * only when the user selects "Confirm email". verifyOtp() with a token hash
 * returns a session directly, so the link also works in a browser other than
 * the one used to sign up. See supabase/functions/send-auth-email/index.ts.
 */
export default function ConfirmSignupPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { resendConfirmation } = useAuth();
  // Captured once: the address bar is cleaned below, and the link must survive that.
  const [link] = useState(() => readConfirmLink(location.search, location.hash));
  const [status, setStatus] = useState<Status>("ready");
  const [destination, setDestination] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [resendStatus, setResendStatus] = useState<ResendStatus>("idle");
  const verifying = useRef(false);
  const emailRef = useRef<HTMLInputElement>(null);

  const linkValid = !!link.tokenHash && link.type === "signup";

  useEffect(() => {
    // Keep the single-use token out of browser history and page-view analytics.
    if (location.search || location.hash) navigate(location.pathname, { replace: true });
  }, [location.pathname, location.search, location.hash, navigate]);

  const handleConfirm = async () => {
    // A ref, not state: two clicks in one frame must still send one request.
    if (verifying.current || !link.tokenHash) return;
    verifying.current = true;
    setStatus("confirming");
    try {
      const { data, error } = await supabase.auth.verifyOtp({
        token_hash: link.tokenHash,
        type: "signup",
      });
      if (error) {
        setEmail(consumeAuthIntent()?.email ?? "");
        setStatus("failed");
        return;
      }
      consumeAuthIntent();
      const session = data.session;
      setDestination(
        session
          ? (consumeAuthReturnDestination() ??
              resolveCallbackDestination(roleFromUser(session.user), link.next))
          : null
      );
      setStatus("confirmed");
    } catch (err) {
      console.warn(
        "Signup confirmation failed:",
        err instanceof Error ? err.message : "unknown error"
      );
      setEmail(consumeAuthIntent()?.email ?? "");
      setStatus("failed");
    } finally {
      clearConfirmLink();
    }
  };

  const handleResend = async (event: FormEvent) => {
    event.preventDefault();
    if (resendStatus === "pending") return;
    const address = email.trim();
    if (!address || !address.includes("@")) {
      setEmailError("Enter the email address you signed up with.");
      emailRef.current?.focus();
      return;
    }
    setEmailError(null);
    setResendStatus("pending");
    const { error } = await resendConfirmation(address);
    // Report only delivery problems. Every other answer reads the same, so this
    // form never reveals whether an address has an account.
    const status = (error as { status?: number } | null)?.status;
    setResendStatus(
      error && (status === undefined || status === 429 || status >= 500) ? "failed" : "sent"
    );
  };

  if (status === "confirmed") {
    return (
      <AuthPageFrame>
        <section className="auth-card">
          <h1>Email confirmed</h1>
          <p role="status">
            {destination
              ? "Your SalsaSegura account is ready."
              : "Your email is confirmed. Sign in to continue."}
          </p>
          <ButtonLink to={destination ?? "/signin"} variant="primary" block>
            {destination ? "Continue" : "Continue to sign in"}
          </ButtonLink>
        </section>
      </AuthPageFrame>
    );
  }

  if (!linkValid || status === "failed") {
    return (
      <AuthPageFrame>
        <section className="auth-card">
          <h1>{linkValid ? "We couldn't confirm your email" : "Invalid confirmation link"}</h1>
          <p className="auth-error" role="alert">
            {linkValid
              ? "This confirmation link is invalid, expired, or has already been used. If you already confirmed your email, sign in. Otherwise, request a new link."
              : "This link is missing or incomplete. Use the link from your confirmation email, or request a new one."}
          </p>
          <form className="auth-form" onSubmit={handleResend} noValidate>
            <div className="form-group">
              <label htmlFor="confirm-resend-email">Email</label>
              <input
                id="confirm-resend-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                ref={emailRef}
                {...fieldErrorProps("confirm-resend-email-error", emailError)}
              />
              <FormFieldError id="confirm-resend-email-error" message={emailError} />
            </div>
            <Button
              variant="ghost"
              type="submit"
              block
              loading={resendStatus === "pending"}
              loadingLabel="Sending…"
            >
              Resend confirmation email
            </Button>
          </form>
          {resendStatus === "sent" && (
            <p className="auth-message" role="status">
              If that address has an account waiting for confirmation, a new link is on its way.
              Check your inbox and spam folder.
            </p>
          )}
          {resendStatus === "failed" && (
            <p className="auth-error" role="alert">
              We couldn't send the email right now. Please try again in a few minutes.
            </p>
          )}
          <ButtonLink to="/signin" variant="primary" block>
            Continue to sign in
          </ButtonLink>
        </section>
      </AuthPageFrame>
    );
  }

  return (
    <AuthPageFrame>
      <section className="auth-card">
        <h1>Confirm your email</h1>
        <p>Select the button below to finish creating your SalsaSegura account.</p>
        <Button
          type="button"
          block
          onClick={handleConfirm}
          loading={status === "confirming"}
          loadingLabel="Confirming…"
        >
          Confirm email
        </Button>
      </section>
    </AuthPageFrame>
  );
}
