import type { EventSubmission } from "../../features/admin/model/submissions";
import { danceNightOf } from "../../features/itineraries/model/week";
import { PLATFORM_DEFAULT_TIME_ZONE, timeZoneForDisplay } from "../../shared/utils/timezone";
import type { DatabaseEvent } from "../../features/events/model/types";
import { toEventDateInstant } from "../../features/events/model/eventDateTime";
import "temporal-polyfill/global";

export function deskEventZone(event: Pick<DatabaseEvent, "time_zone" | "series_time_zone" | "venue_time_zone" | "city">): string {
  return timeZoneForDisplay({ event: event.time_zone, series: event.series_time_zone, venue: event.venue_time_zone, metro: event.city });
}

export function deskNight(date: string | null, timeZone = PLATFORM_DEFAULT_TIME_ZONE) {
  if (date && isDeskDateOnly(date)) {
    try {
      return Temporal.PlainDate.from(date);
    } catch {
      return null;
    }
  }
  const timestamp = date ? Date.parse(date) : NaN;
  return Number.isFinite(timestamp) ? danceNightOf(new Date(timestamp).toISOString(), timeZone) : null;
}

export function isDeskTonight(date: string | null, now: Date, timeZone: string): boolean {
  return deskNight(date, timeZone)?.equals(danceNightOf(now.toISOString(), timeZone)) ?? false;
}

export function isDeskDateOnly(date: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date);
}

/**
 * Non-component vocabulary of the listings desk. It lives outside the
 * component files so those stay component-only and hot reload cleanly.
 */

/** The state palette law. One state, one colour, one mark. */
export type DeskState = "unset" | "set" | "killed" | "standing" | "tonight";

export const DESK_STATE_LABEL: Record<DeskState, string> = {
  unset: "Awaiting decision",
  set: "Published",
  killed: "Rejected",
  standing: "Draft",
  tonight: "Tonight",
};

export interface DeskListing {
  id: string;
  title: string;
  /** ISO timestamp. Positions the entry on the time axis. */
  date: string | null;
  timeZone?: string;
  venue: string | null;
  state: DeskState;
  to?: string;
  /** Short state words shown after the venue, e.g. "No venue". */
  flags?: string[];
  flyerUrl?: string | null;
}

/**
 * What a count's figure is coloured by. The tone names the kind of
 * attention behind the number, using the state vocabulary rather than a
 * second palette: unset is work awaiting a decision, review is a queue to
 * read, alert is something stopped or flagged, standing is held. A count
 * with no tone reports a total and stays ink.
 */
export type DeskCountTone = "unset" | "review" | "alert" | "standing";

export interface DeskCount {
  id: string;
  tone?: DeskCountTone;
  value: number;
  label: string;
  to?: string;
  /** Set for one render after a decision, to pulse the figure. */
  settled?: boolean;
}

export interface SubmissionView {
  title: string;
  date: string | null;
  timeZone: string;
  venue: string | null;
  address: string | null;
  description: string | null;
  flyerUrl: string | null;
  taxonomyTermIds: string[];
}

/**
 * A submission's own edits win over what was originally submitted, so the
 * desk always reads the version a moderator is actually deciding on.
 */
export function readSubmission(submission: EventSubmission): SubmissionView {
  const data = { ...submission.submitted_data, ...(submission.edited_data ?? {}) };
  const text = (key: string): string | null => {
    const value = data[key];
    return typeof value === "string" && value.trim() ? value : null;
  };

  const date = text("event_date");
  const time = text("event_time");
  const timeZone = timeZoneForDisplay({ event: text("time_zone"), series: text("series_time_zone"), venue: text("venue_time_zone"), metro: text("city") });
  let instant = date;
  if (date && isDeskDateOnly(date) && time && /^\d{2}:\d{2}$/.test(time)) {
    try {
      instant = toEventDateInstant(date, time, timeZone);
    } catch {
      // Unreviewed submissions can have invalid wall-clock fields.
    }
  }
  return {
    title: text("title") ?? "Untitled event",
    date: instant,
    timeZone,
    venue: text("location"),
    address: text("address"),
    description: text("description"),
    flyerUrl: text("image_url"),
    taxonomyTermIds: Array.isArray(data.taxonomy_term_ids)
      ? (data.taxonomy_term_ids as string[])
      : [],
  };
}
