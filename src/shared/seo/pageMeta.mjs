// Shared event and entity page metadata.
// The client page and the prerenderer must agree on every title and
// description, so both call these builders instead of repeating the logic.
// Every value is built from facts the page already shows: the name, the start
// date, the place and the page's own description. Nothing is invented.

const TITLE_SUFFIX = " | Salsa Segura";
/** Titles stay under 60 characters including the branded suffix. */
const TITLE_LIMIT = 60 - TITLE_SUFFIX.length - 1;
const DESCRIPTION_LIMIT = 154;
const DEFAULT_ZONE = "America/New_York";

const flat = (value) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "");

/** Cuts on a word boundary so a long value never ends mid-word. */
function clip(value, limit) {
  if (value.length <= limit) return value;
  const cut = value.slice(0, limit - 1).replace(/\s+\S*$/, "");
  return `${cut.length > limit / 2 ? cut : value.slice(0, limit - 1)}…`;
}

/** A place reads as "New York City, NY": no street, no country. */
export function placeLabel({ city, state } = {}) {
  const place = flat(city).replace(/-/g, " ");
  const titled = place.replace(/\b\p{L}/gu, (letter) => letter.toUpperCase());
  return [titled, flat(state)].filter(Boolean).join(", ");
}

/** A name keeps a short tail (a date) by giving up its own last words. */
function fitName(name, room) {
  if (name.length <= room) return name;
  if (room < 4) return clip(name, Math.max(room, 1));
  return clip(name, room);
}

/** A qualifier never shrinks the name below a readable length. */
const MIN_NAME_ROOM = 12;

function withQualifier(name, qualifier) {
  const base = flat(name) || "Dance event";
  const tail = flat(qualifier) ? ` · ${flat(qualifier)}` : "";
  const room = TITLE_LIMIT - tail.length;
  if (!tail || room < MIN_NAME_ROOM) return fitName(base, TITLE_LIMIT);
  return `${fitName(base, room)}${tail}`;
}

/** "Sun, Dec 13" in the event's zone, or "" when the date is unusable. */
export function eventDayLabel(eventDate, timeZone = DEFAULT_ZONE) {
  const time = Date.parse(typeof eventDate === "string" ? eventDate : "");
  if (!Number.isFinite(time)) return "";
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(time);
}

/**
 * A night's title keeps its date, so two occurrences of one series and the
 * series page itself never share a title.
 */
export function eventMetaTitle(event, timeZone) {
  return withQualifier(
    flat(event?.title) || "Dance event",
    eventDayLabel(event?.event_date, timeZone)
  );
}

export function eventMetaDescription(event, timeZone) {
  const own = flat(event?.description);
  if (own) return clip(own, DESCRIPTION_LIMIT);
  const name = flat(event?.title) || "Dance event";
  const day = eventDayLabel(event?.event_date, timeZone);
  const place = flat(event?.location);
  const lead = [name, day && `, ${day}`, place && ` at ${place}`].filter(Boolean).join("");
  return clip(`${lead}. Salsa, bachata, and Latin dance on Salsa Segura.`, DESCRIPTION_LIMIT);
}

/** A listed professional carries its kind and place, so equal names differ. */
export function entityMetaTitle({ name, kind, where } = {}) {
  const base = flat(name);
  const kindLabel = flat(kind);
  const place = flat(where);
  // Without a name the kind is the name, so it must not repeat as a qualifier.
  if (!base) return withQualifier(kindLabel || "Dance listing", place);
  return withQualifier(base, [kindLabel, place && `in ${place}`].filter(Boolean).join(" "));
}

export function entityMetaDescription({ name, where, description } = {}) {
  const own = flat(description);
  if (own) return clip(own, DESCRIPTION_LIMIT);
  const base = flat(name);
  const place = flat(where);
  const lead = base ? `${base}${place ? ` in ${place}` : ""}. ` : "";
  return clip(
    `${lead}Upcoming salsa and bachata events and profile details on Salsa Segura.`,
    DESCRIPTION_LIMIT
  );
}
