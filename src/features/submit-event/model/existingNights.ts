import "temporal-polyfill/global";
import type { DatabaseEvent } from "../../events/model/types";
import { fromEventDateInstant, toEventDateInstant } from "../../events/model/eventDateTime";
import { timeZoneForDisplay } from "../../../shared/utils/timezone";

/** The draft fields that identify a night. */
export type NightDraft = {
  title: string;
  city: string;
  event_date: string;
  location: string;
  venue_id: string;
};

export type ExistingNight = {
  event: DatabaseEvent;
  /** Wall-clock "HH:MM" in the event's own zone. */
  time: string;
  sameVenue: boolean;
  similarTitle: boolean;
};

export const MAX_EXISTING_NIGHTS = 5;

// Words every dance night shares; matching on them would flag every listing that day.
const COMMON_WORDS = new Set([
  "the", "and", "with", "for", "at", "night", "nights", "salsa", "bachata", "kizomba", "zouk",
  "social", "socials", "party", "dance", "dancing", "class", "classes", "live", "music", "latin",
]);

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function normalize(value: string | null | undefined): string {
  return (value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function keyWords(value: string | null | undefined): Set<string> {
  return new Set(normalize(value).split(" ").filter((word) => word.length >= 3 && !COMMON_WORDS.has(word)));
}

/** True once the draft names a valid date and metro plus a title or venue to compare. */
export function canLookUpNights(draft: NightDraft): boolean {
  return (
    Boolean(draft.city) &&
    DATE.test(draft.event_date) &&
    (normalize(draft.title).length >= 3 || normalize(draft.location).length >= 3 || Boolean(draft.venue_id))
  );
}

/**
 * The instants bounding the draft's local date in its metro, widened by a day on
 * each side so an event stored in another zone still reaches the local-date filter.
 */
export function nightLookupWindow(city: string, date: string): { startISO: string; endISO: string } {
  const timeZone = timeZoneForDisplay({ metro: city });
  const day = Temporal.PlainDate.from(date);
  return {
    startISO: toEventDateInstant(day.subtract({ days: 1 }).toString(), "00:00", timeZone),
    endISO: toEventDateInstant(day.add({ days: 2 }).toString(), "00:00", timeZone),
  };
}

function sameVenue(event: DatabaseEvent, draft: NightDraft): boolean {
  if (draft.venue_id && event.venue_id) return draft.venue_id === event.venue_id;
  const typed = normalize(draft.location);
  const listed = normalize(event.location);
  if (typed.length < 3 || listed.length < 3) return false;
  return typed === listed || typed.includes(listed) || listed.includes(typed);
}

function similarTitle(event: DatabaseEvent, draft: NightDraft): boolean {
  const typed = normalize(draft.title);
  const listed = normalize(event.title);
  if (typed.length < 3 || listed.length < 3) return false;
  if (typed === listed) return true;
  const listedWords = keyWords(event.title);
  for (const word of keyWords(draft.title)) if (listedWords.has(word)) return true;
  return false;
}

/**
 * Public nights on the draft's local date that share its venue or title words,
 * venue matches first, then by start time. Candidates must already be public
 * (`public_events`), so pending submissions and drafts never appear.
 */
export function findExistingNights(candidates: readonly DatabaseEvent[], draft: NightDraft): ExistingNight[] {
  const matches: ExistingNight[] = [];
  for (const event of candidates) {
    if (event.status !== "approved" || event.city !== draft.city) continue;
    const local = fromEventDateInstant(
      event.event_date,
      timeZoneForDisplay({
        event: event.time_zone,
        series: event.series_time_zone,
        venue: event.venue_time_zone,
        metro: event.city,
      })
    );
    if (local.date !== draft.event_date) continue;
    const venue = sameVenue(event, draft);
    const title = similarTitle(event, draft);
    if (venue || title) matches.push({ event, time: local.time, sameVenue: venue, similarTitle: title });
  }
  return matches
    .sort((a, b) => Number(b.sameVenue) - Number(a.sameVenue) || a.time.localeCompare(b.time))
    .slice(0, MAX_EXISTING_NIGHTS);
}
