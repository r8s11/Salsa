import "./AuthChecking.css";

/**
 * Session-check placeholder shared by the route guards while auth resolves.
 * One type role (desk body at muted tone) instead of per-guard inline styles.
 */
export default function AuthChecking() {
  return (
    <div className="auth-checking" role="status">
      Checking session…
    </div>
  );
}
