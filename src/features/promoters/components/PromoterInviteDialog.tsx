import { useId, useState, type FormEvent } from "react";

export interface InviteScope {
  value: string;
  label: string;
}

export interface PromoterInviteTerms {
  roleSummary: string;
  commissionNote?: string;
}

export type InviteState = "idle" | "submitting" | "sent" | "failed";

export interface PromoterInviteDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (invite: { recipient: string; scope?: string }) => void;
  scopes?: InviteScope[];
  terms?: PromoterInviteTerms;
  state?: InviteState;
  errorMessage?: string | null;
  validateRecipient?: (recipient: string) => string | null;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function PromoterInviteDialog({
  open,
  onClose,
  onSubmit,
  scopes = [],
  terms,
  state = "idle",
  errorMessage = null,
  validateRecipient,
}: PromoterInviteDialogProps) {
  const id = useId();
  const [recipient, setRecipient] = useState("");
  const [scope, setScope] = useState(scopes[0]?.value ?? "");
  const [localError, setLocalError] = useState<string | null>(null);

  if (!open) return null;

  const submitting = state === "submitting";
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const problem =
      validateRecipient?.(recipient) ??
      (!recipient.trim() ? "Enter the promoter's email." : !EMAIL.test(recipient.trim()) ? "Enter a valid email address." : null);
    setLocalError(problem);
    if (problem) return;
    onSubmit({ recipient: recipient.trim(), scope: scope || undefined });
  };

  return (
    <div role="dialog" aria-modal="true" aria-labelledby={`${id}-title`} onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}>
      <h2 id={`${id}-title`}>Invite a promoter</h2>
      {state === "sent" ? (
        <div role="status">
          <p>Invitation sent to {recipient}.</p>
          <button type="button" onClick={onClose}>
            Done
          </button>
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          <label htmlFor={`${id}-recipient`}>Promoter email</label>
          <input
            id={`${id}-recipient`}
            type="email"
            value={recipient}
            disabled={submitting}
            aria-invalid={!!(localError || errorMessage)}
            aria-describedby={localError ? `${id}-recipient-error` : undefined}
            onChange={(e) => { setRecipient(e.target.value); setLocalError(null); }}
          />
          {localError && (
            <p id={`${id}-recipient-error`} role="alert">
              {localError}
            </p>
          )}
          {scopes.length > 0 && (
            <>
              <label htmlFor={`${id}-scope`}>Scope</label>
              <select id={`${id}-scope`} value={scope} disabled={submitting} onChange={(e) => setScope(e.target.value)}>
                {scopes.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </>
          )}
          {terms && (
            <section aria-label="Invitation terms">
              <p>{terms.roleSummary}</p>
              {terms.commissionNote && <p>{terms.commissionNote}</p>}
            </section>
          )}
          {state === "failed" && (
            <p role="alert">{errorMessage ?? "The invitation was not sent. Please try again."}</p>
          )}
          <div>
            <button type="submit" disabled={submitting}>
              {submitting ? "Sending…" : "Send invitation"}
            </button>
            <button type="button" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
export default PromoterInviteDialog;
