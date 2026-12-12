import "temporal-polyfill/global";

// Tonight and this-weekend windows over the calendar's display timezone.
// Pure and date-only: the caller passes "today" in the display zone, so a
// boundary test can pin any date instead of depending on the machine clock.

export type CalendarWindow = "tonight" | "weekend";

/** Saturday and Sunday are the weekend; Friday night is not "tonight" of it. */
export function weekendWindow(today: Temporal.PlainDate): {
  start: Temporal.PlainDate;
  end: Temporal.PlainDate;
} {
  // ISO weekday: Monday is 1, Sunday is 7. Saturday is the upcoming Saturday,
  // including today; Sunday is the day after it.
  const daysToSaturday = (6 - today.dayOfWeek + 7) % 7;
  const saturday = today.add({ days: daysToSaturday });
  return { start: saturday, end: saturday.add({ days: 1 }) };
}

export function windowRange(
  window: CalendarWindow,
  today: Temporal.PlainDate
): { start: Temporal.PlainDate; end: Temporal.PlainDate } {
  return window === "tonight" ? { start: today, end: today } : weekendWindow(today);
}

/** Events whose start date falls inside the window, in date order, never outside their real date. */
export function eventsInWindow<T extends { start: string }>(
  events: T[],
  window: CalendarWindow,
  today: Temporal.PlainDate
): T[] {
  const { start, end } = windowRange(window, today);
  return events
    .filter((event) => {
      const date = Temporal.PlainDateTime.from(event.start.replace(" ", "T")).toPlainDate();
      return Temporal.PlainDate.compare(date, start) >= 0 && Temporal.PlainDate.compare(date, end) <= 0;
    })
    .sort((a, b) =>
      Temporal.PlainDateTime.compare(
        Temporal.PlainDateTime.from(a.start.replace(" ", "T")),
        Temporal.PlainDateTime.from(b.start.replace(" ", "T"))
      )
    );
}

/**
 * The first day from the window onward that has an event, for the empty state.
 * Null when nothing is listed at all, so the message never promises one.
 */
export function nextPopulatedDate<T extends { start: string }>(
  events: T[],
  window: CalendarWindow,
  today: Temporal.PlainDate
): Temporal.PlainDate | null {
  const { end } = windowRange(window, today);
  const dates = events
    .map((event) => Temporal.PlainDateTime.from(event.start.replace(" ", "T")).toPlainDate())
    .filter((date) => Temporal.PlainDate.compare(date, end) > 0)
    .sort(Temporal.PlainDate.compare);
  return dates[0] ?? null;
}
