import { useState, useMemo } from "react";
import { posthog } from "../../shared/analytics/posthog";
import { Link, useParams } from "react-router-dom";
import { Search, RotateCcw } from "lucide-react";
import { useEventAttendees } from "../../features/host/hooks/useEventAttendees";
import { useEventCheckIns } from "../../features/host/hooks/useEventCheckIns";
import { summarizeAttendance } from "../../features/host/model/attendance";
import { ContextHelp } from "../../features/help/ContextHelp";
import { LiquidMetalField } from "@/components/ui/LiquidMetalField";
import HostBackLink from "../../features/host/components/HostBackLink";
import HostEmptyState from "../../features/host/components/HostEmptyState";
import AdminErrorBanner from "../../features/admin/components/common/AdminErrorBanner";
import AdminLoadingState from "../../features/admin/components/common/AdminLoadingState";
import "../../styles/admin.css";
import "./HostCheckInPage.css";
import { HostCheckInList } from "../../features/host/components/HostCheckInList";
import { formatTime } from "../../features/host/model/attendance";

export default function HostCheckInPage() {
  const { eventId } = useParams<{ eventId: string }>();
  const {
    attendees,
    isLoading: attendeesLoading,
    error: attendeesError,
    refetch: refetchAttendees,
  } = useEventAttendees(eventId);

  const {
    checkIns,
    isLoading: checkInsLoading,
    error: checkInsError,
    refetch: refetchCheckIns,
    checkIn,
    isCheckingIn,
    reverseCheckIn,
    isReversing,
  } = useEventCheckIns(eventId);

  const [search, setSearch] = useState("");
  const [method, setMethod] = useState<"manual" | "door">("manual");
  const [actionError, setActionError] = useState<string | null>(null);

  const activeCheckIns = useMemo(() => checkIns.filter((c) => !c.reversedAt), [checkIns]);

  const activeByAttendee = useMemo(
    () => new Map(activeCheckIns.map((c) => [c.attendeeId, c])),
    [activeCheckIns]
  );

  const reversals = useMemo(
    () =>
      checkIns
        .filter((c) => c.reversedAt)
        .sort((a, b) => (b.reversedAt ?? "").localeCompare(a.reversedAt ?? "")),
    [checkIns]
  );

  const counts = useMemo(() => summarizeAttendance(attendees, checkIns), [attendees, checkIns]);

  const filtered = useMemo(() => {
    if (!search.trim()) return attendees;
    const q = search.toLowerCase();
    return attendees.filter(
      (a) => a.displayName.toLowerCase().includes(q) || a.email?.toLowerCase().includes(q)
    );
  }, [attendees, search]);

  const isLoading = attendeesLoading || checkInsLoading;
  const error = attendeesError || checkInsError;

  const isMutating = isCheckingIn || isReversing;

  async function handleCheckIn(attendeeId: string) {
    // One active arrival per attendee; the database enforces this too.
    if (activeByAttendee.has(attendeeId) || isMutating) return;
    setActionError(null);
    try {
      await checkIn({ attendeeId, method });
      posthog.capture("attendee_checked_in", { event_id: eventId, method });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not check in this attendee.");
      refetchCheckIns();
    }
  }

  async function handleUndo(checkInId: string) {
    if (isMutating) return;
    setActionError(null);
    try {
      await reverseCheckIn({ checkInId });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not undo this check-in.");
      refetchCheckIns();
    }
  }

  function refetch() {
    refetchAttendees();
    refetchCheckIns();
  }

  return (
    <div className="admin-shell">
      <div className="host-checkin">
        <HostBackLink to={`/host/events/${eventId}`}>Back to Event</HostBackLink>

        <h1 className="host-checkin__title">Door Check-in</h1>
        <ContextHelp context={{ surface: "host-door" }} />
        {/* Live: the door count is the one number the host watches while
            looking at the guest, not the screen. */}
        <p className="host-checkin__subtitle" aria-live="polite">
          {counts.checkedInEntries} of {counts.rosterEntries} roster{" "}
          {counts.rosterEntries === 1 ? "entry" : "entries"} checked in ·{" "}
          {counts.checkedInHeadcount} of {counts.headcount} headcount arrived
        </p>

        {isLoading && <AdminLoadingState message="Loading…" />}

        {error && <AdminErrorBanner message={error} onRetry={refetch} />}

        {actionError && <AdminErrorBanner message={actionError} />}

        {!isLoading && !error && (
          <>
            {/* ── Search ── */}
            <div className="host-checkin__search-bar">
              <Search size={16} aria-hidden="true" className="host-checkin__search-icon" />
              <LiquidMetalField>
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by name or email…"
                  className="host-checkin__search-input"
                  aria-label="Search the roster"
                />
              </LiquidMetalField>
              <div
                className="host-checkin__method-toggle"
                role="group"
                aria-label="Check-in method"
              >
                <button
                  type="button"
                  className={`host-checkin__method-btn ${method === "manual" ? "host-checkin__method-btn--active" : ""}`}
                  aria-pressed={method === "manual"}
                  onClick={() => setMethod("manual")}
                >
                  Manual
                </button>
                <button
                  type="button"
                  className={`host-checkin__method-btn ${method === "door" ? "host-checkin__method-btn--active" : ""}`}
                  aria-pressed={method === "door"}
                  onClick={() => setMethod("door")}
                >
                  Door
                </button>
              </div>
            </div>

            {/* ── Roster ── */}
            {filtered.length === 0 && (
              <HostEmptyState>
                {search.trim() ? (
                  "No attendees match your search."
                ) : (
                  <p>
                    No attendees on the roster.{" "}
                    <Link to={`/host/events/${eventId}/attendees`}>Add attendees</Link> first.
                  </p>
                )}
              </HostEmptyState>
            )}

            {filtered.length > 0 && (
              <HostCheckInList
                filtered={filtered}
                activeByAttendee={activeByAttendee}
                handleUndo={handleUndo}
                isMutating={isMutating}
                handleCheckIn={handleCheckIn}
              />
            )}

            {/* ── Recent reversals ── */}
            {reversals.length > 0 && (
              <section className="host-checkin__reversals">
                <h2 className="host-checkin__reversals-title">Recent Reversals</h2>
                {reversals.slice(0, 10).map((c) => {
                  const attendee = attendees.find((a) => a.id === c.attendeeId);
                  return (
                    <div key={c.id} className="host-checkin__reversal-row">
                      <span className="host-checkin__reversal-name">
                        {attendee?.displayName ?? "Unknown"}
                      </span>
                      <span className="host-checkin__reversal-time">
                        Reversed at {formatTime(c.reversedAt!)}
                      </span>
                      {attendee && !activeByAttendee.has(attendee.id) && (
                        <button
                          type="button"
                          className="admin-btn admin-btn--secondary host-checkin__recheck-btn"
                          onClick={() => handleCheckIn(c.attendeeId)}
                          disabled={isMutating}
                          aria-label={`Re-check-in ${attendee.displayName}`}
                        >
                          <RotateCcw size={14} aria-hidden="true" />
                          Re-check-in
                        </button>
                      )}
                    </div>
                  );
                })}
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
