import { fromEventDateInstant, formatTimeLabel } from "../../events/model/eventDateTime";
import { DatabaseEvent } from "../../events/model/types";
import type { DeskState } from "../../../components/desk/deskModel";

/**
 * The desk state a host event's status reads as. One mapping for every host
 * surface, so a mark on the ledger and a mark on the dashboard never disagree.
 */
export function hostDeskState(status: DatabaseEvent["status"]): DeskState {
  switch (status) {
    case "draft":
      return "standing";
    case "pending":
      return "unset";
    case "approved":
      return "set";
    default:
      return "killed";
  }
}

export interface HostEventRow {
  event: DatabaseEvent;
  dateLabel: string;
  statusLabel: string;
  action: { label: string; to: string };
}

export function hostEventAction(event: DatabaseEvent): { label: string; to: string } {
  if (event.status === "pending") {
    return { label: "Edit submission", to: `/profile/edit/${event.id}` };
  }
  if (event.status === "rejected") {
    return { label: "Revise submission", to: `/profile/edit/${event.id}` };
  }
  if (event.status === "approved") {
    // The real public detail route — not the calendar-modal shortcut used
    // elsewhere — because this is the "View public event" action promised
    // by the Host detail page and My Events row.
    return { label: "View public event", to: `/events/${event.id}` };
  }
  if (event.status === "draft") {
    return { label: "View draft", to: `/host/events/${event.id}` };
  }
  return {
    label: "View event",
    to: `/calendar?event=${event.id}&city=${event.city}`,
  };
}

/** Terminal statuses never count as upcoming and are never "next". */
function isTerminal(event: DatabaseEvent): boolean {
  return event.status === "cancelled" || event.status === "archived";
}

export function isUpcomingHostEvent(event: DatabaseEvent, now: Date): boolean {
  const instant = parseHostEventInstant(event.event_date);
  return instant !== null && instant.epochMilliseconds > now.getTime() && !isTerminal(event);
}

export function deriveHostEventRows(events: DatabaseEvent[]): HostEventRow[] {
  const withInstant = events.map((e) => {
    const instant = parseHostEventInstant(e.event_date);
    return {
      event: e,
      dateLabel: deriveDateLabel(instant),
      statusLabel: e.status.charAt(0).toUpperCase() + e.status.slice(1),
      action: hostEventAction(e),
      sortKey: instant?.epochMilliseconds ?? null,
    };
  });

  return withInstant
    .sort((a, b) => {
      if (a.sortKey === null && b.sortKey === null) return 0;
      if (a.sortKey === null) return 1;
      if (b.sortKey === null) return -1;
      return a.sortKey - b.sortKey;
    })
    .map(({ sortKey: _sortKey, ...row }) => row);
}

export function parseHostEventInstant(eventDate: string): Temporal.Instant | null {
  try {
    return Temporal.Instant.from(eventDate);
  } catch {
    return null;
  }
}

/**
 * Date and time as the Host pages print them; "short" is the compact inline
 * label, "row" the My Events row (no weekday), "long" the record page.
 */
export type HostEventDateStyle = "short" | "row" | "long";

export interface HostEventDateLabels {
  date: string;
  time: string;
}

function dateLabelsFromInstant(
  instant: Temporal.Instant,
  style: HostEventDateStyle
): HostEventDateLabels {
  const { date, time } = fromEventDateInstant(instant.toString());
  const [year, month, day] = date.split("-").map(Number);
  const displayDate = new Date(year, month - 1, day).toLocaleDateString(
    "en-US",
    style === "long"
      ? { weekday: "long", month: "long", day: "numeric", year: "numeric" }
      : style === "row"
        ? { month: "long", day: "numeric", year: "numeric" }
        : { weekday: "short", month: "short", day: "numeric" }
  );

  return { date: displayDate, time: time ? formatTimeLabel(time) : "" };
}

/** Null when the stored timestamp cannot be read, so callers can print their own fallback. */
export function hostEventDateLabels(
  eventDate: string,
  style: HostEventDateStyle = "short"
): HostEventDateLabels | null {
  const instant = parseHostEventInstant(eventDate);
  return instant === null ? null : dateLabelsFromInstant(instant, style);
}

function deriveDateLabel(instant: Temporal.Instant | null): string {
  if (instant === null) {
    return "Date unavailable";
  }

  const { date, time } = dateLabelsFromInstant(instant, "row");

  return `${date} at ${time}`;
}

export function findNextHostEvent(events: DatabaseEvent[], now: Date): DatabaseEvent | null {
  const upcoming = events
    .map((event) => ({ event, instant: parseHostEventInstant(event.event_date) }))
    .filter(
      (candidate): candidate is { event: DatabaseEvent; instant: Temporal.Instant } =>
        candidate.instant !== null &&
        candidate.instant.epochMilliseconds > now.getTime() &&
        !isTerminal(candidate.event)
    )
    .sort((a, b) => a.instant.epochMilliseconds - b.instant.epochMilliseconds);

  return upcoming[0]?.event ?? null;
}
