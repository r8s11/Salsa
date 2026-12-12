import type { DatabaseEvent } from "../../../events/model/types";
import { DANCE_STYLES, SOURCE_TYPE_LABEL, type EventFilters } from "../../model/eventsQuery";
import { formatAdminDateKey } from "../../model/dateFormat";
import type { AdminFilterChip } from "../common/AdminFilterChips";

export const STATUS_LABEL: Record<DatabaseEvent["status"], string> = {
  draft: "Draft",
  pending: "Pending Review",
  approved: "Published",
  rejected: "Rejected",
  cancelled: "Cancelled",
  archived: "Archived",
};

export function eventFilterSummary(
  filters: EventFilters,
  events: readonly DatabaseEvent[],
  metroName: (city: string) => string,
  handleFiltersChange: (filters: EventFilters) => void,
) {
  const chips: AdminFilterChip[] = [];
  if (filters.q)
    chips.push({
      key: "q",
      label: `"${filters.q}"`,
      onRemove: () => handleFiltersChange({ ...filters, q: "" }),
    });
  if (filters.from || filters.to) {
    const label =
      filters.from && filters.to
        ? `${formatAdminDateKey(filters.from, false)} – ${formatAdminDateKey(filters.to, false)}`
        : filters.from
          ? `From ${formatAdminDateKey(filters.from, false)}`
          : `Until ${formatAdminDateKey(filters.to!, false)}`;
    chips.push({
      key: "date",
      label,
      onRemove: () => handleFiltersChange({ ...filters, from: null, to: null }),
    });
  }
  filters.status.forEach((status) => {
    chips.push({
      key: `status-${status}`,
      label: STATUS_LABEL[status],
      onRemove: () =>
        handleFiltersChange({ ...filters, status: filters.status.filter((s) => s !== status) }),
    });
  });
  if (filters.organizer) {
    chips.push({
      key: "organizer",
      label: filters.organizer,
      onRemove: () => handleFiltersChange({ ...filters, organizer: null }),
    });
  }
  if (filters.venue) {
    chips.push({
      key: "venue",
      label: filters.venue,
      onRemove: () => handleFiltersChange({ ...filters, venue: null }),
    });
  }
  if (filters.submitter) {
    const needle = filters.submitter.toLowerCase();
    const matched = events.find(
      (event) =>
        event.submitter_id === filters.submitter || event.submitter_email?.toLowerCase() === needle
    );
    const matchedName = matched
      ? matched.submitter_id === null
        ? matched.submitter_name || "Guest Submitter"
        : matched.submitter_name || "this account"
      : null;
    chips.push({
      key: "submitter",
      label: matchedName ? `Submitted by ${matchedName}` : "Submitted by this account",
      onRemove: () => handleFiltersChange({ ...filters, submitter: null }),
    });
  }
  if (filters.city) {
    chips.push({
      key: "city",
      label: metroName(filters.city),
      onRemove: () => handleFiltersChange({ ...filters, city: null }),
    });
  }
  if (filters.style) {
    const styleLabel =
      DANCE_STYLES.find((option) => option.value === filters.style)?.label ?? filters.style;
    chips.push({
      key: "style",
      label: styleLabel,
      onRemove: () => handleFiltersChange({ ...filters, style: null }),
    });
  }
  if (filters.source) {
    chips.push({
      key: "source",
      label: SOURCE_TYPE_LABEL[filters.source],
      onRemove: () => handleFiltersChange({ ...filters, source: null }),
    });
  }
  if (filters.incompleteOnly) {
    chips.push({
      key: "incomplete",
      label: "Missing info",
      onRemove: () => handleFiltersChange({ ...filters, incompleteOnly: false }),
    });
  }

  const drawerFilterCount = [
    filters.organizer,
    filters.venue,
    filters.style,
    filters.city,
    filters.source,
  ].filter(Boolean).length;

  return { chips, drawerFilterCount };
}
