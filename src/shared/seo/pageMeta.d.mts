export function placeLabel(place?: { city?: string | null; state?: string | null }): string;

export function eventDayLabel(eventDate: unknown, timeZone?: string): string;

export function eventClockLabel(eventDate: unknown, timeZone?: string): string;

export function eventMetaTitle(
  event: { title?: string | null; event_date?: string | null } | null | undefined,
  timeZone?: string
): string;

export function eventMetaDescription(
  event:
    | {
        title?: string | null;
        event_date?: string | null;
        description?: string | null;
        location?: string | null;
      }
    | null
    | undefined,
  timeZone?: string
): string;

export function entityMetaTitle(entity?: {
  name?: string | null;
  kind?: string | null;
  where?: string | null;
}): string;

export function entityMetaDescription(entity?: {
  name?: string | null;
  where?: string | null;
  description?: string | null;
}): string;
