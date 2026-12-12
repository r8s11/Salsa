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

/** A hard ceiling for a title that carries a full name and a date. */
const TITLE_CEILING = 100;

/** A qualifier never shrinks the name below a readable length. */
const MIN_NAME_ROOM = 12;

function withQualifier(name, qualifier) {
  const base = flat(name) || "Dance event";
  const tail = flat(qualifier) ? ` · ${flat(qualifier)}` : "";
  const room = TITLE_LIMIT - tail.length;
  if (!tail || room < MIN_NAME_ROOM) return clip(base, TITLE_LIMIT);
  return `${clip(base, room)}${tail}`;
}

/**
 * "Dec 13, 2026" in the event's zone, or "" when the date is unusable. The year
 * is part of the title: one series can hold rows in two different years, and a
 * date without a year would give them one title.
 */
export function eventDayLabel(eventDate, timeZone = DEFAULT_ZONE) {
  const time = Date.parse(typeof eventDate === "string" ? eventDate : "");
  if (!Number.isFinite(time)) return "";
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(time);
}

/** "8:00 PM" in the event's zone, or "" when the date is unusable. */
export function eventClockLabel(eventDate, timeZone = DEFAULT_ZONE) {
  const time = Date.parse(typeof eventDate === "string" ? eventDate : "");
  if (!Number.isFinite(time)) return "";
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
  }).format(time);
}

/**
 * A night's title keeps its date, so two occurrences of one series and the
 * series page itself never share a title, and it keeps its start time when the
 * name leaves room for it, so two events sharing a name on one day differ too.
 *
 * The name stays whole. Series names differ in their middle words ("Bachata
 * Shines Class" against "Cha Cha Shines Class"), so clipping a long name can
 * give two real pages one title. A long title is cut by a search engine for
 * display; two equal titles cost both pages their own result.
 */
export function eventMetaTitle(event, timeZone) {
  const name = clip(flat(event?.title) || "Dance event", TITLE_CEILING);
  const day = eventDayLabel(event?.event_date, timeZone);
  if (!day) return name;
  const clock = eventClockLabel(event?.event_date, timeZone);
  const dated = `${name} · ${day}`;
  if (!clock) return dated;
  const timed = `${dated}, ${clock}`;
  return timed.length <= TITLE_LIMIT ? timed : dated;
}

/** A description under this length leaves a search result with nothing to read. */
const DESCRIPTION_MIN = 70;
const DESCRIPTION_TAIL = "Salsa, bachata, and Latin dance on Salsa Segura.";
const ENTITY_TAIL = "Upcoming salsa and bachata events and profile details on Salsa Segura.";

/** The page's own facts: its name, its day and its place. */
function eventFacts(event, timeZone) {
  const name = flat(event?.title);
  const own = flat(event?.description).toLocaleLowerCase("en-US");
  const named = name && own.includes(name.toLocaleLowerCase("en-US"));
  const day = eventDayLabel(event?.event_date, timeZone);
  const place = flat(event?.location);
  return [named ? "" : name || "This dance night", day && `on ${day}`, place && `at ${place}`]
    .filter(Boolean)
    .join(" ");
}

/**
 * A page's own text leads its description. A line too short to describe the
 * page is followed by the page's own facts, so the description still says what
 * the page is, when it happens and where. Nothing is invented.
 */
export function eventMetaDescription(event, timeZone) {
  const own = flat(event?.description);
  if (own.length >= DESCRIPTION_MIN) return clip(own, DESCRIPTION_LIMIT);
  const lead = [own.replace(/[.\s]+$/, ""), eventFacts(event, timeZone)]
    .filter(Boolean)
    .join(". ");
  return clip(`${lead}. ${DESCRIPTION_TAIL}`, DESCRIPTION_LIMIT);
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

/**
 * A listed professional's own text leads its description. A line too short to
 * describe the page is followed by the listing's own name and place.
 */
export function entityMetaDescription({ name, where, description } = {}) {
  const own = flat(description);
  if (own.length >= DESCRIPTION_MIN) return clip(own, DESCRIPTION_LIMIT);
  const base = flat(name);
  const place = flat(where);
  const ownText = own.toLocaleLowerCase("en-US");
  const mentioned = base && ownText.includes(base.toLocaleLowerCase("en-US"));
  const listing = mentioned ? "" : base;
  const facts = [listing, place && `in ${place}`].filter(Boolean).join(" ");
  const lead = [own.replace(/[.\s]+$/, ""), facts].filter(Boolean).join(". ");
  return clip(`${lead ? `${lead}. ` : ""}${ENTITY_TAIL}`, DESCRIPTION_LIMIT);
}
