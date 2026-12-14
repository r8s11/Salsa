import { useId, useState, type FormEvent } from "react";
import { useCity } from "../../../contexts/useCity";
import { useMetroName } from "../../../features/metros/hooks/useMetros";
import { supabase } from "../../../lib/supabase";
import "./CityPicksSignup.css";

type State =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "sent" }
  | { kind: "error"; message: string };

/**
 * Footer signup for one city's weekly picks (session 289). Double opt-in: nothing
 * is sent to the address until the person confirms the email, and the same
 * answer is shown whether or not the address was known.
 */
export default function CityPicksSignup() {
  const { city } = useCity();
  const metroNameFor = useMetroName();
  const metroName = metroNameFor(city);
  const emailId = useId();
  const noteId = useId();
  const errorId = useId();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<State>({ kind: "idle" });

  if (!city) return null;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState({ kind: "sending" });
    // The server decides whether a confirmation mail is needed; the page never
    // says whether the address was already known.
    const { error } = await supabase.rpc("city_picks_signup", { p_email: email, p_city: city });
    if (error) {
      setState({ kind: "error", message: error.message.includes("valid email") || error.message.includes("Unknown city")
        ? error.message
        : "Signup is unavailable right now. Please try again." });
      return;
    }
    setState({ kind: "sent" });
    setEmail("");
  }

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
        <form className="footer-picks-form" onSubmit={onSubmit} aria-busy={state.kind === "sending"}>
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
            <button className="footer-picks-button" type="submit" disabled={state.kind === "sending" || !email.trim()}>
              {state.kind === "sending" ? "Sending…" : "Get weekly picks"}
            </button>
          </div>
          <p className="footer-picks-note" id={noteId}>
            One email a week for {metroName || "your city"}, only after you confirm. Unsubscribe in one click.
          </p>
          {state.kind === "error" && (
            <p className="footer-picks-error" id={errorId} role="alert">{state.message}</p>
          )}
        </form>
      )}
    </section>
  );
}
