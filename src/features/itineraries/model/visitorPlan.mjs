// A two-day visitor plan for one metro, built only from approved public
// events. Pure and DOM-free: the caller passes "now" in the metro's zone, so a
// test pins any date. Nothing is invented: a day with no event is empty, and a
// note appears only when the event itself carries the fact.
// Plain JS so the build-time prerenderer (Node, no TypeScript) can call it too;
// the types live in visitorPlan.d.mts and the test is still TypeScript.

const clock = (date) => date.toLocaleString("en-US", { hour: "numeric", minute: "2-digit" });

function priceNote(event) {
  if (event.price_type === "free") return "Free";
  if (event.price_type === "paid" && typeof event.price_amount === "number") {
    return `$${Number.isInteger(event.price_amount) ? event.price_amount : event.price_amount.toFixed(2)}`;
  }
  return null;
}

/**
 * The next 48 hours from `now`, split into today and tomorrow in the metro's
 * zone. An event belongs to the day it starts on there, so a late night never
 * jumps to the wrong day. Only events the caller already filtered as approved
 * and public should be passed in; a non-approved row is dropped defensively.
 */
export function buildVisitorPlan(events, now, statusOf = () => "approved") {
  const zone = now.timeZoneId;
  const today = now.toPlainDate();
  const end = now.add({ hours: 48 });
  const days = [today, today.add({ days: 1 })].map((date) => ({
    date: date.toString(),
    label: date.toLocaleString("en-US", { weekday: "long", month: "long", day: "numeric" }),
    stops: [],
  }));

  const upcoming = events
    .filter((event) => {
      const status = statusOf(event);
      if (status !== null && status !== "approved") return false;
      const at = Temporal.Instant.from(event.event_date);
      return Temporal.Instant.compare(at, now.toInstant()) >= 0 && Temporal.Instant.compare(at, end.toInstant()) < 0;
    })
    .map((event) => ({ event, at: Temporal.Instant.from(event.event_date).toZonedDateTimeISO(zone) }))
    .sort((a, b) =>
      Temporal.Instant.compare(Temporal.Instant.from(a.event.event_date), Temporal.Instant.from(b.event.event_date))
    );

  for (const { event, at } of upcoming) {
    const day = days.findIndex((entry) => entry.date === at.toPlainDate().toString());
    if (day < 0) continue;
    days[day].stops.push({
      id: event.id,
      title: event.title,
      start: at.toString(),
      dayLabel: at.toLocaleString("en-US", { weekday: "long", month: "long", day: "numeric" }),
      timeLabel: clock(at),
      venue: event.location?.trim() || null,
      priceNote: priceNote(event),
    });
  }

  return {
    days,
    generatedFor: today.toString(),
    empty: days.every((day) => day.stops.length === 0),
  };
}
