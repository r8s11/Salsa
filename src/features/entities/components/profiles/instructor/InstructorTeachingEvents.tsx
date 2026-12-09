import {
  splitOccurrences,
  teachingDateLabel,
  teachingFormatLabel,
  teachingHostName,
  teachingPriceLabel,
  type EducationalEvent,
  type EducationalOccurrence,
  type PublicEducationalEvents,
} from "../../../model/educational";
import { entityHref } from "../../../model";
import ProfileSection from "@/components/profile/ProfileSection";
import RowList, { type RowItem } from "@/components/profile/RowList";
import "./InstructorTeachingEvents.css";

/** The next three dates, so a weekly class is one row, not one row per week. */
const DATES_PER_ROW = 3;

function metaOf(event: EducationalEvent): string[] {
  const host = teachingHostName(event);
  return [
    teachingFormatLabel(event),
    host ? `Hosted by ${host}` : null,
    teachingPriceLabel(event),
  ].filter((part): part is string => Boolean(part));
}

function hrefOf(event: EducationalEvent): string {
  return entityHref({ kind: "event", slug: event.slug });
}

function upcomingWhen(occurrences: EducationalOccurrence[]): string {
  const shown = occurrences.slice(0, DATES_PER_ROW).map((occurrence) => teachingDateLabel(occurrence.date));
  const rest = occurrences.length - shown.length;
  return rest > 0 ? `${shown.join(", ")} +${rest}` : shown.join(", ");
}

/**
 * Teaching occurrences on the instructor page: what is coming up, and the past
 * dates including any cancelled one. A cancelled date is never listed as
 * upcoming. An empty list renders no heading at all.
 */
export function InstructorTeachingEvents({ events }: { events: PublicEducationalEvents | null }) {
  if (!events || events.length === 0) return null;

  const upcoming: RowItem[] = [];
  const past: { row: RowItem; date: string }[] = [];

  for (const event of events) {
    const split = splitOccurrences(event);
    const meta = metaOf(event);
    if (split.upcoming.length > 0) {
      upcoming.push({
        id: event.id,
        href: hrefOf(event),
        title: event.title,
        meta: meta.join(" · "),
        when: upcomingWhen(split.upcoming),
        dot: "red",
      });
    }
    for (const occurrence of split.past) {
      past.push({
        date: occurrence.date,
        row: {
          id: `${event.id}:${occurrence.date}`,
          href: hrefOf(event),
          title: event.title,
          meta: meta.join(" · "),
          when: teachingDateLabel(occurrence.date),
          dot: "muted",
        },
      });
    }
    for (const occurrence of split.cancelled) {
      past.push({
        date: occurrence.date,
        row: {
          id: `${event.id}:${occurrence.date}:cancelled`,
          href: hrefOf(event),
          title: event.title,
          meta: [...meta, "Cancelled"].join(" · "),
          when: teachingDateLabel(occurrence.date),
          dot: "muted",
        },
      });
    }
  }

  past.sort((a, b) => b.date.localeCompare(a.date));

  return (
    <>
      {upcoming.length > 0 && (
        <ProfileSection id="inp-teaching-upcoming" title="Upcoming classes & workshops" className="inp-teaching">
          <RowList items={upcoming} label="Upcoming teaching" />
        </ProfileSection>
      )}
      {past.length > 0 && (
        <ProfileSection id="inp-teaching-past" title="Past teaching" className="inp-teaching">
          <RowList items={past.map(({ row }) => row)} label="Past teaching" />
        </ProfileSection>
      )}
    </>
  );
}
