import { useId, useState, type FormEvent } from "react";
import { useAuth } from "../../../contexts/useAuth";
import Button from "../../../components/ui/Button";
import { CREDIT_ROLES, CREDIT_ROLE_LABELS, requestEventCredit, type CreditRole } from "../api/eventCreditsRepo";
import "../../../styles/forms.css";
import "./PersonalCreditRequest.css";

export default function PersonalCreditRequest({ eventId }: { eventId: string }) {
  const { user } = useAuth();
  const roleId = useId();
  const [role, setRole] = useState<CreditRole>("dj");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  if (!user) return null;
  async function submit(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    setError("");
    setPending(true);
    try {
      const result = await requestEventCredit(eventId, role, null, null);
      setMessage(
        result === "invited"
          ? "The poster already invited this role, so it is now on the lineup."
          : result === "already_listed"
            ? "You are already on this night's lineup in that role."
            : result === "removed"
              ? "Consent is required before this role can return after removal."
              : "Request sent. It stays private until the poster or an editor approves it."
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not send your request.");
    } finally {
      setPending(false);
    }
  }
  return <form className="submit-form personal-credit-request" onSubmit={submit} aria-label="Request a lineup role">
    <div className="form-group"><label htmlFor={roleId}>Your role on this night</label><select id={roleId} value={role} onChange={(event) => setRole(event.target.value as CreditRole)}>{CREDIT_ROLES.map((item) => <option key={item} value={item}>{CREDIT_ROLE_LABELS[item]}</option>)}</select></div>
    <p>Ask to join under your profile display name. Approval adds your name, not a profile link.</p>
    <Button type="submit" loading={pending} loadingLabel="Sending…">Request a role</Button>
    {message && <p role="status">{message}</p>}{error && <p role="alert">{error}</p>}
  </form>;
}
