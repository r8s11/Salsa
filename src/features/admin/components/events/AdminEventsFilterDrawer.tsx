import { useMemo } from "react";
import AdminFilterDrawer, { type FilterSection } from "../common/AdminFilterDrawer";
import { useMetroName } from "../../../metros/hooks/useMetros";
import type { City, DatabaseEvent } from "../../../events/model/types";
import { DANCE_STYLES, SOURCE_TYPE_LABEL, type EventFilters } from "../../model/eventsQuery";

interface AdminEventsFilterDrawerProps {
  open: boolean;
  events: DatabaseEvent[];
  filters: EventFilters;
  onFiltersChange: (filters: EventFilters) => void;
  /** Clears every filter, including search, date and status, not just this drawer's. */
  onClearAll: () => void;
  onClose: () => void;
}

const SOURCES: DatabaseEvent["source_type"][] = [
  "admin",
  "user_submission",
  "organizer",
  "moderator",
  "imported",
  "artist",
];

export default function AdminEventsFilterDrawer({
  open,
  events,
  filters,
  onFiltersChange,
  onClearAll,
  onClose,
}: AdminEventsFilterDrawerProps) {
  const metroName = useMetroName();

  const organizers = useMemo(
    () =>
      Array.from(
        new Set(
          events.map((event) => event.host).filter((value): value is string => Boolean(value))
        )
      ).sort(),
    [events]
  );
  const venues = useMemo(
    () =>
      Array.from(
        new Set(
          events.map((event) => event.location).filter((value): value is string => Boolean(value))
        )
      ).sort(),
    [events]
  );
  const cities = useMemo(
    () => Array.from(new Set(events.map((event) => event.city))).sort(),
    [events]
  );

  const sections = useMemo<FilterSection[]>(
    () => [
      {
        id: "event-organizer",
        label: "Organizer",
        type: "select",
        options: organizers.map((opt) => ({ value: opt, label: opt })),
        value: filters.organizer ?? "",
        placeholder: "Any organizer",
        onChange: (value) => onFiltersChange({ ...filters, organizer: value }),
      },
      {
        id: "event-venue",
        label: "Venue",
        type: "select",
        options: venues.map((opt) => ({ value: opt, label: opt })),
        value: filters.venue ?? "",
        placeholder: "Any venue",
        onChange: (value) => onFiltersChange({ ...filters, venue: value }),
      },
      {
        id: "event-style",
        label: "Dance Style",
        type: "select",
        options: DANCE_STYLES.map((style) => ({ value: style.value, label: style.label })),
        value: filters.style ?? "",
        placeholder: "Any style",
        onChange: (value) => onFiltersChange({ ...filters, style: value }),
      },
      {
        id: "event-city",
        label: "City",
        type: "select",
        options: cities.map((city) => ({ value: city, label: metroName(city) })),
        value: filters.city ?? "",
        placeholder: "Any city",
        onChange: (value) => onFiltersChange({ ...filters, city: value as City | null }),
      },
      {
        id: "event-source",
        label: "Source",
        type: "select",
        options: SOURCES.map((source) => ({ value: source, label: SOURCE_TYPE_LABEL[source] })),
        value: filters.source ?? "",
        placeholder: "Any source",
        onChange: (value) =>
          onFiltersChange({
            ...filters,
            source: value as DatabaseEvent["source_type"] | null,
          }),
      },
    ],
    [filters, onFiltersChange, organizers, venues, cities, metroName]
  );

  return (
    <AdminFilterDrawer
      open={open}
      title="More Filters"
      sections={sections}
      onClearAll={onClearAll}
      onClose={onClose}
      closeLabel="Done"
    />
  );
}
