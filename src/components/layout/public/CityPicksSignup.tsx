import { useId, useState, type FormEvent } from "react";
import { useCity } from "../../../contexts/useCity";
import { useMetroName } from "../../../features/metros/hooks/useMetros";
import { supabase } from "../../../lib/supabase";
import "./CityPicksSignup.css";
import { CityPicksSignupSection, type State } from "./CityPicksSignupSection";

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
      setState({
        kind: "error",
        message:
          error.message.includes("valid email") || error.message.includes("Unknown city")
            ? error.message
            : "Signup is unavailable right now. Please try again.",
      });
      return;
    }
    setState({ kind: "sent" });
    setEmail("");
  }

  return (
    <CityPicksSignupSection
      emailId={emailId}
      metroName={metroName}
      state={state}
      onSubmit={onSubmit}
      errorId={errorId}
      noteId={noteId}
      email={email}
      setEmail={setEmail}
    />
  );
}
