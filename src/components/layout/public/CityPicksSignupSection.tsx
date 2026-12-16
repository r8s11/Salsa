import type { Dispatch, FormEvent, SetStateAction } from "react";
export type State =
  { kind: "idle" } | { kind: "sending" } | { kind: "sent" } | { kind: "error"; message: string };

export interface CityPicksSignupSectionProps {
  emailId: string;
  metroName: string;
  state: State;
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  errorId: string;
  noteId: string;
  email: string;
  setEmail: Dispatch<SetStateAction<string>>;
}

export function CityPicksSignupSection({
  emailId,
  metroName,
  state,
  onSubmit,
  errorId,
  noteId,
  email,
  setEmail,
}: CityPicksSignupSectionProps) {
  return (
    <section className="footer-picks" aria-labelledby={`${emailId}-title`}>
      <h2 className="footer-picks-title" id={`${emailId}-title`}>
        Weekly picks for {metroName || "your city"}
      </h2>
      {state.kind === "sent" ? (
        <p className="footer-picks-note footer-picks-note--sent" role="status">
          Check your email to confirm. You can stop at any time from the link in each message.
        </p>
      ) : (
        <form
          className="footer-picks-form"
          onSubmit={onSubmit}
          aria-busy={state.kind === "sending"}
        >
          <label className="footer-picks-label" htmlFor={emailId}>
            Email
          </label>
          <div className="footer-picks-row">
            <input
              id={emailId}
              className="footer-picks-input"
              type="email"
              name="email"
              autoComplete="email"
              inputMode="email"
              required
              maxLength={254}
              aria-describedby={state.kind === "error" ? errorId : noteId}
              aria-invalid={state.kind === "error" || undefined}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={state.kind === "sending"}
            />
            <button
              className="footer-picks-button"
              type="submit"
              disabled={state.kind === "sending" || !email.trim()}
            >
              {state.kind === "sending" ? "Sending…" : "Get weekly picks"}
            </button>
          </div>
          <p className="footer-picks-note" id={noteId}>
            One email a week for {metroName || "your city"}, only after you confirm. Unsubscribe in
            one click.
          </p>
          {state.kind === "error" && (
            <p className="footer-picks-error" id={errorId} role="alert">
              {state.message}
            </p>
          )}
        </form>
      )}
    </section>
  );
}
