import "temporal-polyfill/global";
import { PLATFORM_DEFAULT_TIME_ZONE, isValidIanaTimeZone } from "../../../shared/utils/timezone";

/** The closed list migration 20261205140000 accepts on `events.educational_format`. */
export const EDUCATIONAL_FORMATS = [
  "recurring_class",
  "single_class",
  "workshop",
  "progressive_course",
  "boot_camp",
  "guest_appearance",
  "festival_instruction",
  "free_introduction",
] as const;

export type EducationalFormat = (typeof EDUCATIONAL_FORMATS)[number];

export const EDUCATIONAL_FORMAT_LABELS: Record<EducationalFormat, string> = {
  recurring_class: "Recurring class",
  single_class: "Single class",
  workshop: "Workshop",
  progressive_course: "Progressive course",
  boot_camp: "Boot camp",
  guest_appearance: "Guest appearance",
  festival_instruction: "Festival instruction",
  free_introduction: "Free introduction",
};

/** One date this event actually runs, and whether that date was cancelled. */
export type EducationalOccurrence = { date: string; cancelled: boolean };

export type EducationalHost = { id: string; name: string; slug: string };

export type EducationalCredit = {
  role: string;
  listing_kind: string | null;
  listing_id: string | null;
  display_name: string | null;
};

/**
 * One approved educational event as `public_educational_events` returns it.
 * Dates in `occurrences` are plain local dates in the event's own zone, so a
 * weekly class crossing a DST change keeps its wall-clock day.
 */
export type EducationalEvent = {
  id: string;
  title: string;
  slug: string;
  event_date: string;
  time_zone: string | null;
  educational_format: EducationalFormat | null;
  recurrence: "weekly" | null;
  recurrence_end_date: string | null;
  status: string;
  cancelled: boolean;
  price_state: "unknown" | "free" | "amount";
  price_amount: number | null;
  currency: string;
  school: EducationalHost | null;
  venue: EducationalHost | null;
  credits: EducationalCredit[];
  occurrences: EducationalOccurrence[];
};

export type PublicEducationalEvents = EducationalEvent[];

function displayZone(timeZone: string | null | undefined): string {
  return isValidIanaTimeZone(timeZone) ? timeZone.trim() : PLATFORM_DEFAULT_TIME_ZONE;
}

/** Today's date in the event's zone, never the viewer's. */
export function teachingToday(timeZone: string | null | undefined): string {
  return Temporal.Now.plainDateISO(displayZone(timeZone)).toString();
}

/** The format in words; an unclassified event shows no format rather than a guess. */
export function teachingFormatLabel(event: Pick<EducationalEvent, "educational_format">): string | null {
  return event.educational_format ? EDUCATIONAL_FORMAT_LABELS[event.educational_format] : null;
}

/**
 * `unknown` is "Price not listed", never "Free": a missing price is not a free
 * class. `amount` is a whole-dollar column, so a fractional value keeps cents.
 */
export function teachingPriceLabel(
  event: Pick<EducationalEvent, "price_state" | "price_amount" | "currency">
): string {
  if (event.price_state === "free") return "Free";
  if (event.price_state === "amount" && event.price_amount !== null) {
    const currency = event.currency || "USD";
    try {
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency,
        minimumFractionDigits: Number.isInteger(event.price_amount) ? 0 : 2,
        maximumFractionDigits: 2,
      }).format(event.price_amount);
    } catch {
      return `${event.price_amount} ${currency}`;
    }
  }
  return "Price not listed";
}

/** The host is a host, never an employer: the school or venue the night belongs to. */
export function teachingHostName(event: Pick<EducationalEvent, "school" | "venue">): string | null {
  return event.school?.name ?? event.venue?.name ?? null;
}

export type OccurrenceSplit = {
  /** Future dates that were not cancelled, earliest first. */
  upcoming: EducationalOccurrence[];
  /** Past dates that were not cancelled, latest first. */
  past: EducationalOccurrence[];
  /** Cancelled dates, whenever they fall; never counted as upcoming. */
  cancelled: EducationalOccurrence[];
};

export function splitOccurrences(event: Pick<EducationalEvent, "occurrences" | "time_zone">, today = teachingToday(event.time_zone)): OccurrenceSplit {
  const upcoming: EducationalOccurrence[] = [];
  const past: EducationalOccurrence[] = [];
  const cancelled: EducationalOccurrence[] = [];
  for (const occurrence of event.occurrences) {
    if (occurrence.cancelled) {
      cancelled.push(occurrence);
      continue;
    }
    if (occurrence.date >= today) upcoming.push(occurrence);
    else past.push(occurrence);
  }
  upcoming.sort((a, b) => a.date.localeCompare(b.date));
  past.sort((a, b) => b.date.localeCompare(a.date));
  cancelled.sort((a, b) => a.date.localeCompare(b.date));
  return { upcoming, past, cancelled };
}

/** "Mar 6" from a plain local date. */
export function teachingDateLabel(date: string): string {
  try {
    return Temporal.PlainDate.from(date).toLocaleString(undefined, { month: "short", day: "numeric" });
  } catch {
    return date;
  }
}
