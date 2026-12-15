import "temporal-polyfill/global";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useDocumentMeta } from "../../../shared/seo/useDocumentMeta";
import { RegistrationError, getRegistrationForm, registerForEvent, type RegistrationResult } from "../api/registrationRepo";
import "../registration.css";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function PublicRegistrationPage() {
  const { id = "" } = useParams();
  useDocumentMeta({ title: "Register · Salsa Segura", description: "Register for a free salsa or bachata event." });
  const query = useQuery({
    queryKey: ["registration-form", id],
    queryFn: () => getRegistrationForm(id),
    enabled: !!id,
    retry: false,
  });
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [ticketTypeId, setTicketTypeId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RegistrationResult | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (result) headingRef.current?.focus(); }, [result]);

  if (query.isLoading) return <main className="registration-page"><p>Loading…</p></main>;
  if (query.isError || !query.data) {
    return (
      <main className="registration-page">
        <h1>Registration is closed</h1>
        <p>This event is not taking registrations right now.</p>
        <Link to={`/events/${id}`}>Back to the event</Link>
      </main>
    );
  }
  const { event, form } = query.data;
  const openTicketTypes = form.ticket_types.filter((type) => !type.sold_out);
  const when = Temporal.Instant.from(event.event_date)
    .toZonedDateTimeISO("America/New_York")
    .toLocaleString("en-US", { dateStyle: "full", timeStyle: "short" });

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (inFlight.current) return;
    setError(null);
    if (!name.trim()) { setError("Enter your name."); return; }
    if (!EMAIL.test(email.trim())) { setError("Enter a valid email address."); return; }
    const missing = form.questions.find((q) => q.required && !answers[q.id]?.trim());
    if (missing) { setError(`Answer “${missing.label}” before registering.`); return; }
    inFlight.current = true;
    setBusy(true);
    try {
      setResult(await registerForEvent(id, { name: name.trim(), email: email.trim(), answers, ticketTypeId }));
    } catch (failure) {
      setError(failure instanceof RegistrationError ? failure.message : "We couldn’t save your registration. Your details are still here. Please try again.");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <main className="registration-page">
      <p className="registration-page__kicker">Free registration</p>
      <h1>{form.title}</h1>
      <p className="registration-page__when">{when}</p>
      {form.location && <p className="registration-page__where">{form.location}, {form.city}</p>}

      {form.sold_out && !result ? (
        <section className="registration-receipt" aria-live="polite">
          <h2>This event is full</h2>
          <p>Every place is taken. The organizer may open more, so check the event page again later.</p>
          <Link to={`/events/${id}`}>Back to the event</Link>
        </section>
      ) : result ? (
        <section className="registration-receipt" aria-live="polite">
          <h2 ref={headingRef} tabIndex={-1}>
            {result.status === "duplicate"
              ? "You’re already registered"
              : result.status === "sold_out"
                ? "This event is full"
                : "You’re registered"}
          </h2>
          <p>
            {result.status === "duplicate"
              ? "This email already has a registration for this event. Check your inbox for the confirmation."
              : result.status === "sold_out"
                ? "Someone took the last place first. Nothing was charged and no place is held."
                : "We sent a confirmation to your email. Keep it: it also lets you cancel."}
          </p>
          <Link to={`/events/${id}`}>Back to the event</Link>
        </section>
      ) : (
        <form className="registration-form" onSubmit={submit} noValidate>
          <label>
            Your name
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoComplete="name" required />
          </label>
          <label>
            Email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254} autoComplete="email" required />
          </label>
          {form.ticket_types.length > 0 && (
            <fieldset className="registration-form__tickets">
              <legend>Choose a ticket</legend>
              {form.ticket_types.map((type) => (
                <label key={type.id} className="registration-form__ticket">
                  <input
                    type="radio"
                    name="ticket_type"
                    value={type.id}
                    checked={ticketTypeId === type.id}
                    disabled={type.sold_out}
                    onChange={() => setTicketTypeId(type.id)}
                  />
                  {type.name}
                  {type.sold_out
                    ? " (sold out)"
                    : type.available != null
                      ? ` (${type.available} left)`
                      : ""}
                </label>
              ))}
              {openTicketTypes.length === 0 && (
                <p className="registration-form__error" role="status">Every ticket type is sold out.</p>
              )}
            </fieldset>
          )}
          {form.questions.map((q) => (
            <label key={q.id}>
              {q.label}{q.required ? " *" : " (optional)"}
              {q.help_text && <span className="registration-form__help">{q.help_text}</span>}
              {q.question_type === "boolean" ? (
                <select value={answers[q.id] ?? ""} onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}>
                  <option value="">Choose…</option>
                  <option value="true">Yes</option>
                  <option value="false">No</option>
                </select>
              ) : q.question_type === "long_text" ? (
                <textarea value={answers[q.id] ?? ""} maxLength={2000} rows={3}
                  onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })} />
              ) : (
                <input value={answers[q.id] ?? ""} maxLength={2000}
                  onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })} />
              )}
            </label>
          ))}
          {error && <p className="registration-form__error" role="alert">{error}</p>}
          <button type="submit" disabled={busy}>{busy ? "Registering…" : "Register"}</button>
          <p className="registration-form__privacy">
            Your name and email go to the organizer’s guest list. Nothing else is shared.
          </p>
        </form>
      )}
    </main>
  );
}
