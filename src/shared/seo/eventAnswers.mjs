// The questions a public event page can answer, each from one recorded fact.
// The page, the prerendered HTML and the metadata summary all read this model,
// so an answer can never be richer in one place than the facts allow.
//
// A question whose fact is unknown is left out, never guessed: no duration
// from a default, no currency from a platform setting, no partner or
// beginner claim without a recorded note or tag.
import { eventStyles, eventTypeList, metroZone } from "./eventReadiness.mjs";
import { eventFlyerUrls } from "./eventStructuredData.mjs";

const EVENT_TYPE_NAMES = {
  social: "Social",
  class: "Class",
  workshop: "Workshop",
  live_music: "Live Music",
  concert: "Concert",
};

const text = (value) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "");

/** "New York City" from a metro slug, without a metros lookup. */
function placeName(slug) {
  return text(slug).replace(/-/g, " ").replace(/\b\p{L}/gu, (letter) => letter.toUpperCase());
}

/** "Saturday, December 19, 2026 at 8:00 PM" in the event's zone, or "". */
export function whenLabel(event, timeZone) {
  const raw = text(event?.event_date);
  const time = Date.parse(raw);
  if (!Number.isFinite(time)) return "";
  const zone = timeZone || metroZone(event?.city);
  const options = { weekday: "long", month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" };
  try {
    const parts = new Intl.DateTimeFormat("en-US", zone ? { ...options, timeZone: zone } : options).formatToParts(time);
    const get = (type) => parts.find((part) => part.type === type)?.value ?? "";
    const day = `${get("weekday")}, ${get("month")} ${get("day")}, ${get("year")}`;
    const clock = `${get("hour")}:${get("minute")} ${get("dayPeriod")}`.trim();
    return `${day} at ${clock}${zone ? ` (${zone})` : ""}`;
  } catch {
    return "";
  }
}

/** The price as the record holds it: free, or paid with a known amount. No currency is invented. */
function costLabel(event) {
  if (event?.price_type === "free") return "Free";
  const raw = event?.price_amount;
  const amount = typeof raw === "number" ? raw : Number(text(raw));
  if (event?.price_type === "paid" && raw != null && text(String(raw)) && Number.isFinite(amount)) {
    return `$${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;
  }
  return "";
}

/**
 * The event's answers as `{ id, question, answer }`, in reading order:
 * what, when, where, cost, type, styles, who, and access details. Only the
 * answers the record supports are present.
 */
export function buildEventAnswers(event) {
  const answers = [];
  const add = (id, question, answer) => {
    const value = text(answer);
    if (value) answers.push({ id, question, answer: value });
  };

  add("what", "What is this event?", event?.title);

  const zone = text(event?.time_zone) || text(event?.series_time_zone) || text(event?.venue_time_zone) || metroZone(event?.city) || "";
  add("when", "When is it?", whenLabel(event, zone));

  const venue = text(event?.public_entities?.venue?.name) || text(event?.location);
  const city = placeName(event?.city);
  const where = [venue, text(event?.address), city].filter(Boolean).join(", ");
  add("where", "Where is it?", where);

  add("cost", "How much does it cost?", costLabel(event));

  const types = eventTypeList(event).map((type) => EVENT_TYPE_NAMES[type] ?? type);
  add("type", "What kind of event is it?", types.join(", "));

  add("styles", "What dance styles?", eventStyles(event).join(", "));

  const organizer = text(event?.public_entities?.organizer?.name) || text(event?.host);
  add("who", "Who organizes it?", organizer);

  add("dress", "What should I wear?", event?.dress_code);
  add("arrival", "When should I arrive?", event?.arrival_note);
  add("accessibility", "Is it accessible?", event?.accessibility_note);
  add("age", "Is there an age limit?", event?.age_limit);

  return answers;
}

/**
 * The answers as one plain-text summary, for a meta description tail or an
 * llms.txt line. Same facts, same omissions as the list.
 */
export function eventAnswerSummary(event, limit = 2) {
  return buildEventAnswers(event)
    .filter((answer) => answer.id !== "what")
    .slice(0, limit)
    .map((answer) => answer.answer)
    .join(" · ");
}

/** True when the event has at least one approved public flyer. */
export function eventHasFlyer(event) {
  return eventFlyerUrls(event).length > 0;
}
