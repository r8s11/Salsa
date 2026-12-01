import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Send } from "lucide-react";
import { DJ_BOOKING_EVENT_TYPES, DjBookingError, submitDjBookingInquiry, type DjBookingEventType } from "../djBooking";

const EMPTY = { name: "", email: "", organization: "", event_date: "", event_location: "", event_type: "" as DjBookingEventType | "", message: "", website: "" };

function localDate(offsetDays = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/**
 * MySpace's "Contacting" box, made private: the inquiry goes to the DJ's verified
 * owner by email and into their workspace inbox. Their address is never shown.
 */
export function DjBookingForm({ slug, name }: { slug: string; name: string }) {
  const id = useId();
  const [fields, setFields] = useState(EMPTY);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);
  const [sentHeight, setSentHeight] = useState<number>();
  const panel = useRef<HTMLElement>(null);
  const openedAt = useRef(0);
  const status = useRef<HTMLParagraphElement>(null);
  useEffect(() => { openedAt.current = Date.now(); }, []);
  // Move focus to the outcome once it renders, so the confirmation or error is read and in view.
  useEffect(() => {
    if (state === "sent" || error) status.current?.focus();
  }, [state, error]);

  const set = (key: keyof typeof EMPTY) => (event: { target: { value: string } }) => {
    setFields((current) => ({ ...current, [key]: event.target.value }));
    setError(null);
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state === "sending" || !fields.event_type) return;
    setState("sending");
    setError(null);
    try {
      await submitDjBookingInquiry({ ...fields, event_type: fields.event_type, dj_slug: slug, elapsed_ms: Date.now() - openedAt.current });
      setSentHeight(panel.current?.getBoundingClientRect().height);
      setState("sent");
      setFields(EMPTY);
    } catch (failure) {
      setState("idle");
      setError(failure instanceof DjBookingError ? failure.message : "We couldn’t send your inquiry. Please try again.");
    }
  }

  return (
    <section ref={panel} className="dj-retro__panel dj-book" aria-labelledby={`${id}-title`} id="dj-book" style={sentHeight ? { minHeight: sentHeight, boxSizing: "border-box" } : undefined}>
      <h2 id={`${id}-title`}>Book {name}</h2>
      {state === "sent" ? (
        <p ref={status} className="dj-book__sent" role="status" tabIndex={-1}>
          Inquiry sent. {name} gets it by email and in their bookings inbox, and replies to you directly if they&rsquo;re available.
        </p>
      ) : (
        <form className="dj-book__form" onSubmit={(event) => void submit(event)} aria-labelledby={`${id}-title`} aria-describedby={`${id}-privacy`}>
          <p className="dj-book__intro">Planning a night? Tell {name} about it.</p>
          <div className="dj-book__pair">
            <div className="dj-book__field">
              <label htmlFor={`${id}-name`}>Your name</label>
              <input id={`${id}-name`} name="name" autoComplete="name" required maxLength={120} value={fields.name} onChange={set("name")} />
            </div>
            <div className="dj-book__field">
              <label htmlFor={`${id}-email`}>Email</label>
              <input id={`${id}-email`} name="email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required maxLength={254} value={fields.email} onChange={set("email")} />
            </div>
          </div>
          <div className="dj-book__field">
            <label htmlFor={`${id}-org`}>Organization <span className="dj-book__optional">(optional)</span></label>
            <input id={`${id}-org`} name="organization" autoComplete="organization" maxLength={160} value={fields.organization} onChange={set("organization")} />
          </div>
          <div className="dj-book__pair">
            <div className="dj-book__field">
              <label htmlFor={`${id}-date`}>Event date</label>
              <input id={`${id}-date`} name="event_date" type="date" required min={localDate()} max={localDate(729)} value={fields.event_date} onChange={set("event_date")} />
            </div>
            <div className="dj-book__field">
              <label htmlFor={`${id}-type`}>Event type</label>
              <select id={`${id}-type`} name="event_type" required value={fields.event_type} onChange={set("event_type")}>
                <option value="" disabled>Choose one</option>
                {DJ_BOOKING_EVENT_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </div>
          </div>
          <div className="dj-book__field">
            <label htmlFor={`${id}-where`}>Event location</label>
            <input id={`${id}-where`} name="event_location" required minLength={2} maxLength={200} aria-describedby={`${id}-where-hint`} value={fields.event_location} onChange={set("event_location")} />
            <span id={`${id}-where-hint`} className="dj-book__hint">Venue, neighborhood or city.</span>
          </div>
          <div className="dj-book__field">
            <label htmlFor={`${id}-message`}>Message</label>
            <textarea id={`${id}-message`} name="message" required minLength={20} maxLength={2000} rows={5} aria-describedby={`${id}-message-hint`} value={fields.message} onChange={set("message")} />
            <span id={`${id}-message-hint`} className="dj-book__hint">Set times, music, budget. 20 to 2,000 characters · {fields.message.length}/2000</span>
          </div>
          {/* Spam trap: hidden from people and assistive technology, filled only by scripts. */}
          <div className="dj-book__trap" aria-hidden="true">
            <label htmlFor={`${id}-website`}>Website</label>
            <input id={`${id}-website`} name="website" tabIndex={-1} autoComplete="off" value={fields.website} onChange={set("website")} />
          </div>
          <p id={`${id}-privacy`} className="dj-book__privacy">
            Sent privately to {name}&rsquo;s verified owner, who sees your name, email and message so they can reply. Salsa Segura keeps inquiries for 12 months and does not take part in bookings.
          </p>
          {error && <p ref={status} className="dj-book__error" role="alert" tabIndex={-1}>{error}</p>}
          <button type="submit" className="dj-book__submit" disabled={state === "sending"}>
            <Send size={16} aria-hidden="true" />
            {state === "sending" ? "Sending…" : "Send inquiry"}
          </button>
        </form>
      )}
    </section>
  );
}
