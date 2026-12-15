import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ContextHelp } from "../../features/help/ContextHelp";
import { Calendar, ImageOff, MapPin, Search, Users, QrCode } from "lucide-react";
import { useAuth } from "../../contexts/useAuth";
import { useMySubmissions } from "../../features/account/hooks/useMySubmissions";
import { useMyOrganizers } from "../../features/host/hooks/useMyOrganizers";
import { useMyOrganizerEvents } from "../../features/host/hooks/useMyOrganizerEvents";
import { useEventAttendanceSummaries } from "../../features/host/hooks/useEventAttendanceSummaries";
import {
  hostEventDateLabels,
  isUpcomingHostEvent,
  parseHostEventInstant,
} from "../../features/host/model/hostEvents";
import type { DatabaseEvent } from "../../features/events/model/types";
import AdminPageHeader from "../../features/admin/components/shell/AdminPageHeader";
import AdminStatusBadge from "../../features/admin/components/common/AdminStatusBadge";
import AdminErrorBanner from "../../features/admin/components/common/AdminErrorBanner";
import AdminLoadingState from "../../features/admin/components/common/AdminLoadingState";
import OrganizerSelect from "../../features/host/components/OrganizerSelect";
import HostViewOnlyNote from "../../features/host/components/HostViewOnlyNote";
import EventShareControls from "../../features/events/components/EventShareControls";
import AdminConfirmDialog from "../../features/admin/components/common/AdminConfirmDialog";
import { buildPublicEventUrl } from "../../features/events/model/eventSharing";
import { createOrganizerEvent, deleteOrganizerEvent } from "../../features/host/api/organizerAccessRepo";
import { buildAdminFormFromEvent } from "../../features/admin/model/adminEventForm";
import { draftToOrganizerCreatePayload } from "../../features/events/components/EventForm/types";
import "./HostMyEventsPage.css";

/* ── Types ── */

type EventGroup = "upcoming" | "drafts" | "past" | "cancelled";

type FilterValue = "all" | EventGroup;

interface FilterOption {
  value: FilterValue;
  label: string;
}

/* ── Constants ── */

const FILTERS: FilterOption[] = [
  { value: "all", label: "All" },
  { value: "upcoming", label: "Upcoming" },
  { value: "drafts", label: "Drafts" },
  { value: "past", label: "Past" },
  { value: "cancelled", label: "Cancelled" },
];

/* ── Helpers ── */

function formatEventDate(event: DatabaseEvent): string {
  const labels = hostEventDateLabels(event.event_date);
  return labels ? `${labels.date} · ${labels.time}` : "Date unavailable";
}

/**
 * "Created 2026-08-20 · edited 2026-08-28" for a draft, so unfinished work is
 * identifiable. An ISO date (not a locale format) reads the same everywhere
 * and sorts naturally against the list's updated-first order.
 */
function draftAgeLabel(event: DatabaseEvent): string {
  const format = (value: string | null | undefined) => value?.slice(0, 10) || null;
  const created = format(event.created_at);
  const updated = format(event.updated_at);
  if (!created && !updated) return "";
  const parts = [created ? `Created ${created}` : null, updated && updated !== created ? `edited ${updated}` : null];
  return parts.filter(Boolean).join(" · ");
}

function getEventGroup(event: DatabaseEvent, now: Date): EventGroup {
  if (event.status === "cancelled") return "cancelled";
  if (event.status === "draft") return "drafts";

  const instant = parseHostEventInstant(event.event_date);
  if (instant && instant.epochMilliseconds <= now.getTime()) return "past";
  if (isUpcomingHostEvent(event, now)) return "upcoming";

  // Events with pending/rejected status and future dates are "upcoming"
  if (event.status === "pending" || event.status === "rejected") {
    return "upcoming";
  }

  return "past";
}

function matchesSearch(event: DatabaseEvent, query: string): boolean {
  if (!query.trim()) return true;
  const q = query.toLowerCase();
  return (
    event.title.toLowerCase().includes(q) ||
    event.location?.toLowerCase().includes(q) ||
    event.city?.toLowerCase().includes(q) ||
    event.host?.toLowerCase().includes(q) ||
    false
  );
}

function sortEventsByDate(events: DatabaseEvent[], ascending: boolean): DatabaseEvent[] {
  return [...events].sort((a, b) => {
    const aInstant = parseHostEventInstant(a.event_date);
    const bInstant = parseHostEventInstant(b.event_date);
    if (!aInstant && !bInstant) return 0;
    if (!aInstant) return 1;
    if (!bInstant) return -1;
    return ascending
      ? aInstant.epochMilliseconds - bInstant.epochMilliseconds
      : bInstant.epochMilliseconds - aInstant.epochMilliseconds;
  });
}

function sortEventsByUpdated(events: DatabaseEvent[]): DatabaseEvent[] {
  return [...events].sort(
    (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
  );
}

/* ── Event Card ── */

interface EventCardProps {
  event: DatabaseEvent;
  attendeeCount: number | null;
  checkedInCount: number | null;
  canManage: boolean;
  onDeleteDraft?: (event: DatabaseEvent) => void;
  deleting?: boolean;
  onDuplicate?: (event: DatabaseEvent) => void;
  duplicating?: boolean;
}

function EventCard({ event, attendeeCount, checkedInCount, canManage, onDeleteDraft, deleting, onDuplicate, duplicating }: EventCardProps) {
  const dateLabel = formatEventDate(event);
  const isDraft = event.status === "draft";
  const draftLabel = isDraft ? draftAgeLabel(event) : "";
  const hasAttendanceData = attendeeCount !== null;
  const hasCheckInData = checkedInCount !== null;

  return (
    <li className="host-my-events__card">
      {/* Flyer */}
      <div className="host-my-events__card-flyer">
        {event.image_url ? (
          <img
            src={event.image_url}
            alt={`${event.title} flyer`}
            className="host-my-events__card-flyer-img"
          />
        ) : (
          <div className="host-my-events__card-flyer-fallback">
            <ImageOff className="host-my-events__card-flyer-icon" size={22} aria-hidden="true" />
          </div>
        )}
      </div>

      {/* Content */}
      <div className="host-my-events__card-body">
        <div className="host-my-events__card-header">
          <AdminStatusBadge status={event.status} />
        </div>

        <h3 className="host-my-events__card-title">
          <Link to={canManage ? `/host/events/${event.id}` : `/events/${event.id}`}>
            {event.title}
          </Link>
        </h3>

        <div className="host-my-events__card-meta">
          <span className="host-my-events__card-date">
            <Calendar size={13} aria-hidden="true" />
            {dateLabel}
          </span>
          {event.location && (
            <span className="host-my-events__card-location">
              <MapPin size={13} aria-hidden="true" />
              {event.location}
            </span>
          )}
          {draftLabel && (
            <span className="host-my-events__card-draft-age">{draftLabel}</span>
          )}
        </div>

        {/* Attendance summary */}
        {hasAttendanceData && (
          <div className="host-my-events__card-attendance">
            {attendeeCount === 0 && checkedInCount === 0 ? (
              <span className="host-my-events__card-attendance-empty">No attendees yet</span>
            ) : (
              <>
                <span className="host-my-events__card-stat">
                  <Users size={13} aria-hidden="true" />
                  {attendeeCount} {attendeeCount === 1 ? "attendee" : "attendees"}
                </span>
                {hasCheckInData && checkedInCount > 0 && (
                  <span className="host-my-events__card-stat">
                    <QrCode size={13} aria-hidden="true" />
                    {checkedInCount} checked in
                  </span>
                )}
              </>
            )}
          </div>
        )}

        {!hasAttendanceData && (
          <div className="host-my-events__card-attendance">
            <span className="host-my-events__card-attendance-empty">Attendance unavailable</span>
          </div>
        )}

        {/* Actions */}
        <div className="host-my-events__card-actions">
          {canManage ? (
            <Link
              to={`/host/events/${event.id}`}
              className="admin-btn admin-btn--primary host-my-events__card-btn"
            >
              Manage Event
            </Link>
          ) : (
            <Link
              to={`/events/${event.id}`}
              className="admin-btn admin-btn--secondary host-my-events__card-btn"
            >
              View Event
            </Link>
          )}
          {canManage && onDuplicate && event.organizer_id && (
            <button
              type="button"
              className="admin-btn admin-btn--secondary host-my-events__card-btn"
              onClick={() => onDuplicate(event)}
              disabled={duplicating}
            >
              {duplicating ? "Copying…" : "Duplicate as draft"}
            </button>
          )}
          {isDraft && canManage && onDeleteDraft && (
            <button
              type="button"
              className="admin-btn admin-btn--secondary host-my-events__card-btn"
              onClick={() => onDeleteDraft(event)}
              disabled={deleting}
            >
              {deleting ? "Deleting…" : "Delete draft"}
            </button>
          )}
          {event.status === "approved" && (
            <EventShareControls
              compact
              url={buildPublicEventUrl(event.id)}
              title={event.title}
              dateLabel={dateLabel}
              location={event.location}
            />
          )}
        </div>
      </div>
    </li>
  );
}

/* ── Main Component ── */

export default function HostMyEventsPage() {
  const { user } = useAuth();
  const { submissions, approvedEvents, isLoading, error, refetch } = useMySubmissions(user?.id);
  const { data: organizers = [] } = useMyOrganizers();
  const organizerEvents = useMyOrganizerEvents();

  // State
  const [search, setSearch] = useState("");
  // A link from the dashboard (?filter=drafts) opens the list already filtered,
  // so a count there leads to exactly what it counts.
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedFilter = searchParams.get("filter");
  const filter: FilterValue =
    requestedFilter === "all" || requestedFilter === "upcoming" || requestedFilter === "drafts" ||
    requestedFilter === "past" || requestedFilter === "cancelled"
      ? requestedFilter
      : "all";
  const setFilter = (next: FilterValue) => {
    setSearchParams(next === "all" ? {} : { filter: next }, { replace: true });
  };
  const [selectedOrganizerId, setSelectedOrganizerId] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  // The draft waiting for a delete confirmation, and the one being deleted.
  const [draftToDelete, setDraftToDelete] = useState<DatabaseEvent | null>(null);
  const [deletingDraftId, setDeletingDraftId] = useState<string | null>(null);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);
  const [duplicateMessage, setDuplicateMessage] = useState<string | null>(null);
  const [deleteDraftError, setDeleteDraftError] = useState<string | null>(null);
  useEffect(() => {
    const refreshNow = () => setNow(new Date());
    const intervalId = window.setInterval(refreshNow, 60_000);
    document.addEventListener("visibilitychange", refreshNow);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", refreshNow);
    };
  }, []);

  // Derive permissions
  const canCreate = organizers.some(
    (o) =>
      o.organizerStatus === "active" && (o.memberRole === "owner" || o.memberRole === "manager")
  );
  const isEditor = organizers.some(
    (o) => o.organizerStatus === "active" && o.memberRole === "editor"
  );
  const canManageEvent = (organizerId: string | null | undefined) =>
    organizers.some(
      (o) =>
        o.organizerId === organizerId &&
        o.organizerStatus === "active" &&
        (o.memberRole === "owner" || o.memberRole === "manager")
    );

  // Merge all owned events
  const allEvents = useMemo(() => {
    const byId = new Map(
      [...submissions, ...approvedEvents, ...organizerEvents.events].map(
        (event) => [event.id, event] as const
      )
    );
    return [...byId.values()];
  }, [submissions, approvedEvents, organizerEvents.events]);

  // Filter by selected organizer
  const organizerFiltered = useMemo(() => {
    if (!selectedOrganizerId) return allEvents;
    return allEvents.filter((e) => e.organizer_id === selectedOrganizerId);
  }, [allEvents, selectedOrganizerId]);

  // Filter by search
  const searched = useMemo(
    () => organizerFiltered.filter((e) => matchesSearch(e, search)),
    [organizerFiltered, search]
  );

  // Group events
  const groups = useMemo(() => {
    const result: Record<EventGroup, DatabaseEvent[]> = {
      upcoming: [],
      drafts: [],
      past: [],
      cancelled: [],
    };

    for (const event of searched) {
      const group = getEventGroup(event, now);
      result[group].push(event);
    }

    // Sort within groups
    result.upcoming = sortEventsByDate(result.upcoming, true); // soonest first
    result.past = sortEventsByDate(result.past, false); // most recent first
    result.drafts = sortEventsByUpdated(result.drafts); // most recently updated first
    result.cancelled = sortEventsByDate(result.cancelled, false);

    return result;
  }, [searched, now]);

  // Determine visible groups based on filter
  const visibleGroups = useMemo(() => {
    if (filter === "all") {
      return (["upcoming", "drafts", "past", "cancelled"] as EventGroup[]).filter(
        (g) => groups[g].length > 0
      );
    }
    return groups[filter].length > 0 ? [filter] : [];
  }, [filter, groups]);

  // Collect event IDs for attendance summaries
  const eventIds = useMemo(() => searched.map((e) => e.id), [searched]);
  const {
    summaries,
    isLoading: summariesLoading,
    error: summariesError,
  } = useEventAttendanceSummaries(eventIds);
  const attendanceAvailable = !summariesLoading && !summariesError;

  // Loading state
  const isLoadingData = isLoading || organizerEvents.isLoading;
  const hasError = error || organizerEvents.error;

  // Organizer selector options (only active memberships)
  const activeOrganizers = useMemo(
    () => organizers.filter((o) => o.organizerStatus === "active"),
    [organizers]
  );
  const showOrganizerFilter = activeOrganizers.length > 1;

  // Current organizer name for header
  const currentOrganizerName = useMemo(() => {
    if (!selectedOrganizerId) return null;
    return (
      activeOrganizers.find((o) => o.organizerId === selectedOrganizerId)?.organizerName ?? null
    );
  }, [selectedOrganizerId, activeOrganizers]);

  // Group labels
  const GROUP_LABELS: Record<EventGroup, string> = {
    upcoming: "Upcoming",
    drafts: "Drafts",
    past: "Past",
    cancelled: "Cancelled",
  };

  return (
    <div>
      {/* Header */}
      <AdminPageHeader
        title="My Events"
        description={
          currentOrganizerName
            ? `Manage events for ${currentOrganizerName}.`
            : "Manage your upcoming, draft, and past events."
        }
        actions={
          canCreate ? (
            <>
              <Link to="/host/events/import" className="admin-btn admin-btn--secondary">
                Import CSV
              </Link>
              <Link to="/host/events/import-flyers" className="admin-btn admin-btn--secondary">
                Import Flyers
              </Link>
              <Link to="/host/events/new" className="admin-btn admin-btn--primary">
                + Create Event
              </Link>
            </>
          ) : isEditor ? (
            <HostViewOnlyNote />
          ) : undefined
        }
      />
      <ContextHelp context={{ surface: "host-events", hasOrganizerAccess: organizers.length > 0, canCreateEvents: canCreate }} />

      {/* Error banner */}
      {hasError && (
        <AdminErrorBanner
          message="We couldn't load your events."
          onRetry={() => {
            void refetch();
            void organizerEvents.refetch();
          }}
        />
      )}

      {/* Controls */}
      {!hasError && (
        <div className="host-my-events__controls">
          {/* Search */}
          <div className="host-my-events__search">
            <Search size={16} aria-hidden="true" className="host-my-events__search-icon" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search your events..."
              className="host-my-events__search-input"
              aria-label="Search events"
            />
          </div>

          <div className="host-my-events__controls-row">
            {/* Organizer filter */}
            {showOrganizerFilter && (
              <OrganizerSelect
                organizers={activeOrganizers}
                value={selectedOrganizerId ?? ""}
                onChange={(organizerId) => setSelectedOrganizerId(organizerId || null)}
                ariaLabel="Filter by organizer"
                placeholder="All organizers"
                className="host-my-events__organizer-select"
              />
            )}

            {/* Status filters */}
            <div className="host-my-events__filters" role="group" aria-label="Event status">
              {FILTERS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`host-my-events__filter${
                    filter === option.value ? " host-my-events__filter--active" : ""
                  }`}
                  aria-pressed={filter === option.value}
                  onClick={() => setFilter(option.value)}
                >
                  {option.label}
                  {option.value !== "all" && groups[option.value].length > 0 && (
                    <span className="host-my-events__filter-count">
                      {groups[option.value].length}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Loading */}
      {isLoadingData && <AdminLoadingState message="Loading your events…" />}

      {/* Empty state — no events at all */}
      {!isLoadingData && !hasError && allEvents.length === 0 && (
        <div className="admin-card host-my-events__empty">
          <h2 className="host-my-events__empty-title">No events yet</h2>
          <p>
            {canCreate
              ? "Create your first SalsaSegura event and start managing it from your Host workspace."
              : "No events are available for this Organizer yet."}
          </p>
          {canCreate && (
            <>
              <Link to="/host/events/import" className="admin-btn admin-btn--secondary">
                Import CSV
              </Link>
              <Link to="/host/events/import-flyers" className="admin-btn admin-btn--secondary">
                Import Flyers
              </Link>
              <Link to="/host/events/new" className="admin-btn admin-btn--primary">
                Create Event
              </Link>
            </>
          )}
        </div>
      )}

      {/* Empty filter state */}
      {!isLoadingData && !hasError && allEvents.length > 0 && visibleGroups.length === 0 && (
        <div className="admin-card host-my-events__empty">
          <p>No {filter} events found.</p>
        </div>
      )}

      {/* Event groups */}
      {!isLoadingData && !hasError && visibleGroups.length > 0 && (
        <div className="host-my-events__groups">
          {visibleGroups.map((group) => (
            <section
              key={group}
              className="host-my-events__group"
              aria-labelledby={`group-${group}`}
            >
              <h2 id={`group-${group}`} className="host-my-events__group-title">
                {GROUP_LABELS[group]}
                <span className="host-my-events__group-count">{groups[group].length}</span>
              </h2>
              <ul className="host-my-events__cards">
                {groups[group].map((event) => {
                  const summary = summaries.get(event.id);
                  return (
                    <EventCard
                      key={event.id}
                      event={event}
                      attendeeCount={attendanceAvailable ? (summary?.attendeeCount ?? 0) : null}
                      checkedInCount={attendanceAvailable ? (summary?.checkedInCount ?? 0) : null}
                      canManage={canManageEvent(event.organizer_id)}
                      deleting={deletingDraftId === event.id}
                      duplicating={duplicatingId === event.id}
                      onDuplicate={(source) => {
                        if (!source.organizer_id) return;
                        setDuplicatingId(source.id);
                        setDuplicateMessage(null);
                        // The same create RPC as the organizer form: authorization and
                        // idempotency stay server-side, and the copy is always a draft
                        // (never the source's approval or moderation state).
                        createOrganizerEvent(
                          source.organizer_id,
                          draftToOrganizerCreatePayload(buildAdminFormFromEvent({ ...source, taxonomy_term_ids: source.taxonomy_term_ids ?? [] })),
                          false
                        )
                          .then(() => {
                            setDuplicateMessage(`Copied "${source.title}" to a new draft.`);
                            void Promise.all([refetch(), organizerEvents.refetch()]);
                          })
                          .catch((cause: unknown) =>
                            setDuplicateMessage(cause instanceof Error ? cause.message : "The event could not be copied.")
                          )
                          .finally(() => setDuplicatingId(null));
                      }}
                      onDeleteDraft={(draft) => {
                        setDeleteDraftError(null);
                        setDraftToDelete(draft);
                      }}
                    />
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
      {duplicateMessage && (
        <p className="host-my-events__duplicate-note" role="status">{duplicateMessage}</p>
      )}
      {draftToDelete && (
        <AdminConfirmDialog
          title="Delete this draft?"
          body={`"${draftToDelete.title}" will be permanently removed. This action cannot be undone.`}
          confirmLabel="Delete draft"
          busyLabel="Deleting…"
          isBusy={deletingDraftId === draftToDelete.id}
          tone="danger"
          error={deleteDraftError}
          onConfirm={() => {
            setDeletingDraftId(draftToDelete.id);
            setDeleteDraftError(null);
            deleteOrganizerEvent(draftToDelete.id)
              .then(() => {
                setDraftToDelete(null);
                // Refresh every source the list is merged from.
                void Promise.all([refetch(), organizerEvents.refetch()]);
              })
              .catch((cause: unknown) =>
                setDeleteDraftError(cause instanceof Error ? cause.message : "We couldn't delete this draft.")
              )
              .finally(() => setDeletingDraftId(null));
          }}
          onCancel={() => {
            if (!deletingDraftId) {
              setDraftToDelete(null);
              setDeleteDraftError(null);
            }
          }}
        />
      )}
    </div>
  );
}
