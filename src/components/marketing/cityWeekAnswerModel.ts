import "temporal-polyfill/global";
import type { ScheduleXEvent } from "../../features/events/model/types";
import {
  danceNightOf,
  weekStartFor,
} from "../../features/itineraries/model/week";
import { PLATFORM_DEFAULT_TIME_ZONE } from "../../shared/utils/timezone";

/** Dance nights run until 05:00, matching the itinerary week model. */
const NIGHT_CUTOFF_HOUR = 5;

type WeekAnswer =
  | { kind: "populated"; weekStart: string; count: number; next: ScheduleXEvent[] }
  | { kind: "quiet"; weekStart: string; nextWeekStart: string; first: ScheduleXEvent }
  | { kind: "empty"; weekStart: string };

/** Dance night of a Schedule-X wall-clock start ("YYYY-MM-DD HH:mm" in its own display zone). */
function danceNightOfWall(start: string): Temporal.PlainDate {
  const dateTime = Temporal.PlainDateTime.from(start);
  const date = dateTime.toPlainDate();
  return dateTime.hour < NIGHT_CUTOFF_HOUR ? date.subtract({ days: 1 }) : date;
}

function startInstant(event: ScheduleXEvent): Temporal.Instant {
  const timeZone = event.timeZone ?? PLATFORM_DEFAULT_TIME_ZONE;
  return Temporal.PlainDateTime.from(event.start).toZonedDateTime(timeZone).toInstant();
}

/** "Fri 9:00 PM" from the wall-clock start string. */
export function startLabel(event: ScheduleXEvent): string {
  const dateTime = Temporal.PlainDateTime.from(event.start);
  const weekday = dateTime.toLocaleString("en-US", { weekday: "short" });
  const time = dateTime.toLocaleString("en-US", { hour: "numeric", minute: "2-digit" });
  return `${weekday} ${time}`;
}

export function cityWeekAnswer(
  events: ScheduleXEvent[],
  now: Temporal.Instant,
  timeZone: string,
): WeekAnswer {
  const weekStart = weekStartFor(danceNightOf(now.toString(), timeZone).toString());
  const weekEnd = Temporal.PlainDate.from(weekStart).add({ weeks: 1 }).toString();
  const sorted = [...events].sort((a, b) => a.start.localeCompare(b.start));
  const inWeek = sorted.filter((event) => {
    const night = danceNightOfWall(event.start).toString();
    return night >= weekStart && night < weekEnd;
  });
  if (inWeek.length > 0) {
    const next = inWeek
      .filter((event) => Temporal.Instant.compare(startInstant(event), now) >= 0)
      .slice(0, 3);
    return { kind: "populated", weekStart, count: inWeek.length, next };
  }
  const upcoming = sorted.filter(
    (event) => Temporal.Instant.compare(startInstant(event), now) >= 0,
  );
  const first = upcoming[0];
  if (!first) return { kind: "empty", weekStart };
  return {
    kind: "quiet",
    weekStart,
    nextWeekStart: weekStartFor(danceNightOfWall(first.start).toString()),
    first,
  };
}

