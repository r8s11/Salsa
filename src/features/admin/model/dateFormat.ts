/**
 * Date display helpers for the admin desk. Every desk page formats through
 * here so the same instant reads the same way on every screen.
 */

const LONG_DATE: Intl.DateTimeFormatOptions = {
  month: "long",
  day: "numeric",
  year: "numeric",
};

const SHORT_DATE: Intl.DateTimeFormatOptions = {
  month: "short",
  day: "numeric",
  year: "numeric",
};

const SHORT_DATE_NO_YEAR: Intl.DateTimeFormatOptions = {
  month: "short",
  day: "numeric",
};

/** "January 5, 2026" from an ISO timestamp. */
export function formatAdminDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", LONG_DATE);
}

/** "Jan 5, 2026" from an ISO timestamp. */
export function formatAdminShortDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", SHORT_DATE);
}

/**
 * Reader's time zone and convention, in English. The locale is pinned because
 * the browser language is not always a usable one: under `C`/`und` the default
 * renders "2026 M09 1" instead of a readable date.
 */
export function formatAdminLocalDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", SHORT_DATE);
}

const MEDIUM_DATE = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

/** "Jan 5, 2026" in the reader's own locale (record sheets, linked-event lists). */
export function formatAdminMediumDate(value: string | Date): string {
  return MEDIUM_DATE.format(typeof value === "string" ? new Date(value) : value);
}

/**
 * Formats a `YYYY-MM-DD` date key. Parsed as a local calendar day, not UTC,
 * so a filter key never renders as the day before in negative offsets.
 */
export function formatAdminDateKey(value: string, withYear = true): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(
    "en-US",
    withYear ? SHORT_DATE : SHORT_DATE_NO_YEAR
  );
}
