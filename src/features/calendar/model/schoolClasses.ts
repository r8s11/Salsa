// Purpose: Expand a weekly school class into dated occurrences, keyed by
// (series_id, local date) in the school's local time zone.
//
// Occurrences are generated in wall-clock time and only then anchored to the
// school's IANA zone, so a 7 p.m. class stays at 7 p.m. across a
// daylight-saving transition (the UTC instant moves, the local time does not).
// This is the school-class counterpart to src/utils/series.ts, which expands a
// one-off event's recurrence; a school class has no event row, so it derives
// its own occurrences from (weekday, start_time) in the school's local zone.

import "temporal-polyfill/global";
import type { PublicSchoolClass } from "../../workspaces/model";
import type { ScheduleXEvent } from "../../events/model/types";
import { timeZoneForDisplay } from "../../../shared/utils/timezone";

/** A school class occurrence: the class identity plus the local date it falls on. */
export type SchoolClassOccurrence = {
  /** Stable occurrence key: `${series_id}:${localDate}`. */
  key: string;
  seriesId: string;
  classId: string;
  schoolId: string;
  schoolSlug: string;
  title: string;
  /** Local wall-clock start, "YYYY-MM-DD HH:mm", in the school's zone. */
  start: string;
  /** Local wall-clock end, "YYYY-MM-DD HH:mm". */
  end: string;
  timeZone: string;
  location: string | null;
  city: string | null;
};

function addMinutes(local: Temporal.PlainDateTime, minutes: number): Temporal.PlainDateTime {
  return local.add({ minutes });
}

/** "YYYY-MM-DDTHH:mm:ss" → "YYYY-MM-DD HH:mm", the calendar's wall-clock format. */
function formatLocal(local: Temporal.PlainDateTime): string {
  return local.toString().replace("T", " ").slice(0, 16);
}

/**
 * The next `count` dates a weekly class meets, as local dates in the school's
 * zone, starting from the class's next occurrence on or after `from`.
 *
 * `from` is a plain date in the school's zone (the viewer's "today" is resolved
 * by the caller). A class whose weekday already passed this week rolls to next
 * week; a class meeting today is included.
 */
export function upcomingClassDates(
  weekday: number,
  from: Temporal.PlainDate,
  count: number
): Temporal.PlainDate[] {
  const dates: Temporal.PlainDate[] = [];
  // ISO weekday: 1 = Monday … 7 = Sunday, matching PublicSchoolClass.weekday.
  const daysAhead = (weekday - from.dayOfWeek + 7) % 7;
  let cursor = from.add({ days: daysAhead });
  for (let i = 0; i < count; i += 1) {
    dates.push(cursor);
    cursor = cursor.add({ weeks: 1 });
  }
  return dates;
}

/**
 * Expand one weekly class into `count` dated occurrences in the school's local
 * zone. The occurrence key is stable across renders and DST boundaries because
 * it is (series_id, local date), never a UTC instant or array index.
 */
export function expandSchoolClass(
  schoolClass: PublicSchoolClass,
  from: Temporal.PlainDate,
  count: number
): SchoolClassOccurrence[] {
  const timeZone = timeZoneForDisplay({ metro: schoolClass.city });
  const dates = upcomingClassDates(schoolClass.weekday, from, count);

  return dates.map((date) => {
    const local = Temporal.PlainDateTime.from(`${date.toString()}T${schoolClass.start_time}`);
    const end = addMinutes(local, schoolClass.duration_minutes);
    return {
      key: `${schoolClass.series_id}:${date.toString()}`,
      seriesId: schoolClass.series_id,
      classId: schoolClass.id,
      schoolId: schoolClass.school_id,
      schoolSlug: schoolClass.school_slug,
      title: schoolClass.title,
      start: formatLocal(local),
      end: formatLocal(end),
      timeZone,
      location: schoolClass.location,
      city: schoolClass.city,
    };
  });
}

/**
 * Expand a city's active school classes into Schedule-X events for the
 * calendar's 12-week window. Each occurrence carries `sourceEventId` set to the
 * stable occurrence key so a click opens that exact class and date, matching
 * the school profile's timetable.
 */
export function schoolClassesToCalendarEvents(
  classes: PublicSchoolClass[],
  from: Temporal.PlainDate,
  count = 12
): (ScheduleXEvent & { sourceEventId: string })[] {
  const events: (ScheduleXEvent & { sourceEventId: string })[] = [];
  for (const schoolClass of classes) {
    for (const occurrence of expandSchoolClass(schoolClass, from, count)) {
      events.push({
        id: occurrence.key,
        sourceEventId: occurrence.key,
        title: occurrence.title,
        start: occurrence.start,
        end: occurrence.end,
        calendarId: "class",
        eventTypes: ["class"],
        location: occurrence.location ?? undefined,
        city: occurrence.city ?? undefined,
        timeZone: occurrence.timeZone,
        schoolSlug: occurrence.schoolSlug,
      });
    }
  }
  return events;
}