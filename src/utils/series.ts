// Purpose: Derive upcoming recurring-series occurrences from an event's start.
//
// Occurrences are generated in wall-clock time and only then anchored to the
// series' IANA zone, so "Saturday 20:00" stays 20:00 across a daylight-saving
// change (the UTC instant moves, the local time does not). Adding a fixed number
// of hours/UTC days instead would drift by an hour at the boundary.

import "temporal-polyfill/global";
import { isValidIanaTimeZone, invalidTimeZoneMessage, MISSING_TIME_ZONE_MESSAGE } from "../shared/utils/timezone";

export type Recurrence = "weekly" | "monthly";

/** Hard ceiling on generated occurrences, so a series is never unbounded. */
export const MAX_SERIES_OCCURRENCES = 104;

/**
 * How a series repeats.
 * - `weekdays`: ISO weekdays (1 = Monday … 7 = Sunday) a weekly series runs on.
 *   Absent or empty keeps the start date's own weekday.
 * - `until`: the last day (inclusive, `YYYY-MM-DD`) an occurrence may fall on.
 * - `count`: how many occurrences to return, clamped to MAX_SERIES_OCCURRENCES.
 */
export interface RecurrenceOptions {
  recurrence?: Recurrence;
  weekdays?: readonly number[];
  until?: string | null;
  count?: number;
  /**
   * A monthly pattern like "first Saturday": the ISO weekday (1-7) and which
   * one in the month, 1-4 or -1 for the last. Only meaningful with
   * `recurrence: "monthly"`; any other combination is rejected, never
   * silently turned into plain monthly.
   */
  monthlyWeekday?: { weekday: number; nth: 1 | 2 | 3 | 4 | -1 } | null;
  /**
   * Sparse exceptions keyed by local date (`YYYY-MM-DD`): the series row is
   * unchanged, one date is skipped (`null`) or moved (`{ date, time }`). Other
   * dates keep their pattern, so changing one never corrupts the series.
   */
  exceptions?: Readonly<Record<string, { date?: string; time?: string; scope?: SeriesEditScope } | null>> | null;
}

/**
 * How far an edit reaches, matching the school-class overlay:
 * - `occurrence`: exactly one date;
 * - `future`: that date and every later one (the series row is untouched).
 * The whole series is edited on the series row, not through an exception.
 */
export type SeriesEditScope = "occurrence" | "future";

/** One occurrence with its exception applied: skipped, moved, or as generated. */
export interface ResolvedOccurrence extends SeriesOccurrence {
  /** True when an exception moved this occurrence from its pattern date. */
  moved: boolean;
}

/** The date of the nth weekday in a month ("last" = -1), or null when absent. */
function nthWeekdayOfMonth(month: Temporal.PlainYearMonth, weekday: number, nth: number): Temporal.PlainDate | null {
  if (nth === -1) {
    const last = month.toPlainDate({ day: month.daysInMonth });
    return last.subtract({ days: (last.dayOfWeek - weekday + 7) % 7 });
  }
  const first = month.toPlainDate({ day: 1 });
  const firstMatch = first.add({ days: (weekday - first.dayOfWeek + 7) % 7 });
  const candidate = firstMatch.add({ weeks: nth - 1 });
  return candidate.month === month.month ? candidate : null;
}

function clampCount(count: number | undefined): number {
  const wanted = Math.trunc(count ?? 3);
  if (!Number.isFinite(wanted) || wanted < 0) return 0;
  return Math.min(wanted, MAX_SERIES_OCCURRENCES);
}

export interface SeriesOccurrence {
  /** Local wall-clock start, no zone attached. */
  local: Temporal.PlainDateTime;
  /** Same moment anchored to the series zone. */
  zoned: Temporal.ZonedDateTime;
  timeZone: string;
}

/**
 * Wall-clock occurrences after `start`; zone-less, used for display lists.
 *
 * Weekly with selected weekdays walks the days after the start date and keeps
 * the chosen ISO weekdays, so a "Saturdays and Sundays" series returns those
 * in order. Monthly, or weekly with no selection, steps the start by one
 * month/week as before. Generation stops at `until` and at the count ceiling.
 */
export function getUpcomingSeriesDates(
  start: string,
  count = 3,
  recurrence: Recurrence = "weekly",
  options: Pick<RecurrenceOptions, "weekdays" | "until" | "monthlyWeekday"> = {}
): Temporal.PlainDateTime[] {
  const base = Temporal.PlainDateTime.from(start.replace(" ", "T"));
  const wanted = clampCount(count);
  const days = [...new Set((options.weekdays ?? []).filter((day) => Number.isInteger(day) && day >= 1 && day <= 7))].sort();
  const until = options.until ? Temporal.PlainDate.from(options.until) : null;
  const inRange = (date: Temporal.PlainDate) => !until || Temporal.PlainDate.compare(date, until) <= 0;

  const monthlyWeekday = options.monthlyWeekday ?? null;
  if (monthlyWeekday && recurrence !== "monthly") {
    throw new Error("A monthly weekday pattern needs monthly recurrence.");
  }
  if (monthlyWeekday && (monthlyWeekday.weekday < 1 || monthlyWeekday.weekday > 7 || ![1, 2, 3, 4, -1].includes(monthlyWeekday.nth))) {
    throw new Error("Choose a weekday and a week of the month (1-4, or the last).");
  }

  if (monthlyWeekday) {
    const dates: Temporal.PlainDateTime[] = [];
    let month = base.toPlainDate().toPlainYearMonth();
    // Start from the next month: the start date is the series' first occurrence.
    for (let i = 1; dates.length < wanted && i <= MAX_SERIES_OCCURRENCES; i += 1) {
      month = month.add({ months: 1 });
      const day = nthWeekdayOfMonth(month, monthlyWeekday.weekday, monthlyWeekday.nth);
      if (!day || !inRange(day)) continue;
      dates.push(day.toPlainDateTime(base.toPlainTime()));
    }
    return dates;
  }

  if (recurrence === "monthly" || days.length === 0) {
    const dates: Temporal.PlainDateTime[] = [];
    for (let i = 1; dates.length < wanted && i <= MAX_SERIES_OCCURRENCES; i += 1) {
      const next = recurrence === "monthly" ? base.add({ months: i }) : base.add({ weeks: i });
      if (!inRange(next.toPlainDate())) break;
      dates.push(next);
    }
    return dates;
  }

  const dates: Temporal.PlainDateTime[] = [];
  // Walk day by day from the day after the start; a week of look-ahead is
  // enough because every selected weekday recurs weekly.
  let day = base.toPlainDate().add({ days: 1 });
  while (dates.length < wanted) {
    if (!inRange(day)) break;
    if (days.includes(day.dayOfWeek)) dates.push(day.toPlainDateTime(base.toPlainTime()));
    day = day.add({ days: 1 });
  }
  return dates;
}

/**
 * Occurrences anchored to a resolved IANA zone. Throws a user-readable Error for
 * a missing or invalid zone rather than falling back to UTC or another zone.
 *
 * `disambiguation: "compatible"` (the Temporal default, stated for clarity):
 * a wall time skipped by spring-forward moves to the next valid instant; a wall
 * time repeated by fall-back takes the earlier one.
 */
export function generateSeriesOccurrences(
  start: string,
  timeZone: string | null | undefined,
  count = 3,
  recurrence: Recurrence = "weekly",
  options: Pick<RecurrenceOptions, "weekdays" | "until" | "monthlyWeekday"> = {}
): SeriesOccurrence[] {
  if (timeZone == null || timeZone.trim() === "") throw new Error(MISSING_TIME_ZONE_MESSAGE);
  if (!isValidIanaTimeZone(timeZone)) throw new Error(invalidTimeZoneMessage(timeZone));
  const zone = timeZone.trim();

  return getUpcomingSeriesDates(start, count, recurrence, options).map((local) => ({
    local,
    zoned: local.toZonedDateTime(zone, { disambiguation: "compatible" }),
    timeZone: zone,
  }));
}

/**
 * Occurrences with per-date exceptions applied.
 *
 * A skipped date is dropped and a moved one takes its exception date/time,
 * while every other date keeps the generated pattern. The series definition
 * is never modified: exceptions are a sparse overlay on top of it. Moved dates
 * are de-duplicated against generated dates so a card never appears twice.
 */
/**
 * The exception in force for one date: single-date exceptions win, then the
 * latest future-scoped one on or before the date (oldest first, so a later
 * future edit overrides an earlier one). Undefined means the pattern stands.
 */
function effectiveException(
  exceptions: NonNullable<RecurrenceOptions["exceptions"]>,
  key: string
): { date?: string; time?: string } | null | undefined {
  const own = exceptions[key];
  if (own !== undefined && own?.scope !== "future") return own;
  const futures = Object.keys(exceptions)
    .filter((date) => date <= key && exceptions[date]?.scope === "future")
    .sort();
  const latest = futures[futures.length - 1];
  return latest === undefined ? undefined : exceptions[latest];
}

export function resolveSeriesOccurrences(
  start: string,
  timeZone: string | null | undefined,
  count = 3,
  recurrence: Recurrence = "weekly",
  options: Pick<RecurrenceOptions, "weekdays" | "until" | "monthlyWeekday" | "exceptions"> = {}
): ResolvedOccurrence[] {
  const exceptions = options.exceptions ?? {};
  const wanted = clampCount(count);
  // Generate extra candidates so skipping a date still yields `count`
  // occurrences (bounded by the hard ceiling).
  const generated = generateSeriesOccurrences(start, timeZone, MAX_SERIES_OCCURRENCES, recurrence, options);
  const seen = new Set<string>();
  const resolved: ResolvedOccurrence[] = [];
  for (const occurrence of generated) {
    if (resolved.length >= wanted) break;
    const key = occurrence.local.toPlainDate().toString();
    const exception = effectiveException(exceptions, key);
    if (exception === null) continue; // skipped
    if (exception) {
      const time = exception.time
        ? Temporal.PlainTime.from(exception.time)
        : occurrence.local.toPlainTime();
      const local = Temporal.PlainDate.from(exception.date ?? key).toPlainDateTime(time);
      const movedKey = local.toPlainDate().toString();
      if (seen.has(movedKey)) continue;
      seen.add(movedKey);
      resolved.push({
        local,
        zoned: local.toZonedDateTime(occurrence.timeZone, { disambiguation: "compatible" }),
        timeZone: occurrence.timeZone,
        moved: true,
      });
      continue;
    }
    if (seen.has(key)) continue;
    seen.add(key);
    resolved.push({ ...occurrence, moved: false });
  }
  return resolved.sort((a, b) => Temporal.PlainDateTime.compare(a.local, b.local));
}
