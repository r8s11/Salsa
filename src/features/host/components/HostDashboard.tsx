import { useMemo } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Building2, Plus } from "lucide-react";
import { useAuth } from "../../../contexts/useAuth";
import { useMySubmissions } from "../../account/hooks/useMySubmissions";
import { useMyOrganizers } from "../hooks/useMyOrganizers";
import { useMyOrganizerEvents } from "../hooks/useMyOrganizerEvents";
import { useMyEntityMemberships } from "../../workspaces/hooks/useMyEntityMemberships";
import { ContextHelp } from "../../help/ContextHelp";
import { MEMBER_ROLE_LABELS, canEditProfile, postingPath } from "../../workspaces/model";
import { MEMBERSHIP_KIND_LABELS, membershipPath } from "../../workspaces/membership";
import PostingStart from "../../workspaces/components/PostingStart";
import type { OrganizerMemberRole } from "../api/organizerAccessRepo";
import type { DatabaseEvent } from "../../events/model/types";
import { deriveHostEventRows, isUpcomingHostEvent } from "../model/hostEvents";
import MarginMark from "../../../components/desk/MarginMark";
import {
  Desk,
  DeskColumn,
  DeskEmpty,
  DeskEntry,
  DeskError,
  DeskMeasure,
  DeskMeasures,
  DeskRule,
  DeskSkeleton,
} from "../../../components/desk/Desk";
import { deskEventZone, isDeskTonight, type DeskCount, type DeskListing, type DeskState } from "../../../components/desk/deskModel";
import "./HostDashboard.css";

const ROLE_LABELS: Record<OrganizerMemberRole, string> = {
  owner: "Owner",
  manager: "Manager",
  editor: "Editor",
};

/**
 * The host reads the same desk as the platform, in a single measure: their
 * own entries, with state in the hanging margin and the week they are set
 * into underneath.
 */
export default function HostDashboard() {
  const { user, isAdmin, isModerator } = useAuth();
  const { submissions, approvedEvents, isLoading, error, refetch } = useMySubmissions(user?.id);
  const {
    data: organizers = [],
    isLoading: organizersLoading,
    error: organizersError,
    refetch: refetchOrganizers,
  } = useMyOrganizers();
  const organizerEvents = useMyOrganizerEvents();
  const {
    data: entityMemberships = [],
    isLoading: membershipsLoading,
    isError: membershipsError,
    refetch: refetchMemberships,
  } = useMyEntityMemberships();
  const hasListings = entityMemberships.length > 0;
  const membershipsSettled = !membershipsLoading && !membershipsError;
  const organizersSettled = !organizersLoading && !organizersError;

  // The organizer whose name a fresh event is filed under: the first one this
  // caller may post for. Posting as a different organizer is a different entry.
  const postingOrganizer =
    organizers.find(
      (organizer) =>
        organizer.organizerStatus === "active" &&
        (organizer.memberRole === "owner" || organizer.memberRole === "manager")
    ) ?? null;
  const canCreate = postingOrganizer !== null;
  const dashboardLoading = isLoading || organizerEvents.isLoading;
  const dashboardError = error || organizersError?.message || organizerEvents.error;

  // Retry every query behind the desk, and let one missing refetch not
  // block the others.
  const refetchAll = () => {
    refetch?.();
    refetchOrganizers?.();
    organizerEvents.refetch?.();
  };

  // `new Date()` stays inside useMemo, matching the constraint the admin
  // overview documents.
  const { today, listings, unsetCount, standingCount, upcomingCount } = useMemo(() => {
    const now = new Date();
    // An organizer-owned event can arrive from both the submissions query
    // and the organizer query. Dedupe by id so it is one entry, not two.
    const byId = new Map(
      [...submissions, ...approvedEvents, ...organizerEvents.events].map(
        (event) => [event.id, event] as const
      )
    );
    const owned = [...byId.values()];
    const rows = deriveHostEventRows(owned);

    return {
      today: now,
      listings: rows.map((row) => toHostListing(row.event, now)),
      unsetCount: owned.filter((event) => event.status === "pending").length,
      standingCount: owned.filter((event) => event.status === "draft").length,
      upcomingCount: owned.filter((event) => isUpcomingHostEvent(event, now)).length,
    };
  }, [submissions, approvedEvents, organizerEvents.events]);

  // The desk leads with the next action for the caller's real access. A draft
  // to resume wins over posting fresh; a listing-only owner is pointed at their
  // workspace, never the organizer request. A failed load is a retry, not "no
  // access" — empty data and an error must never read the same.
  const ownedEvents = useMemo(() => {
    const byId = new Map(
      [...submissions, ...approvedEvents, ...organizerEvents.events].map(
        (event) => [event.id, event] as const
      )
    );
    return [...byId.values()];
  }, [submissions, approvedEvents, organizerEvents.events]);
  const resumeDraft = useMemo(
    () =>
      ownedEvents
        .filter((event) => event.status === "draft")
        .sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1))[0] ?? null,
    [ownedEvents]
  );
  const firstListing = entityMemberships[0] ?? null;
  const accessFailed = Boolean(membershipsError || organizersError);
  const accessLoading = membershipsLoading || organizersLoading;
  const noAccess = membershipsSettled && organizersSettled && !hasListings && organizers.length === 0;

  const counts: DeskCount[] = [
    {
      id: "unset",
      value: unsetCount,
      label: unsetCount === 1 ? "awaiting review" : "awaiting review",
      tone: "unset",
      to: "/host/events",
    },
    {
      id: "standing",
      value: standingCount,
      label: standingCount === 1 ? "draft" : "drafts",
      tone: "standing",
      to: "/host/events?filter=drafts",
    },
    {
      id: "upcoming",
      value: upcomingCount,
      label: upcomingCount === 1 ? "night ahead" : "nights ahead",
      to: "/host/events",
    },
  ];

  return (
    <Desk>
      <div className="host-desk">
      <DeskRule
        date={today.toLocaleDateString("en-US", {
          weekday: "long",
          month: "long",
          day: "numeric",
        })}
        dateline="Salsa Segura · Host desk"
        counts={counts}
        actions={
          <div className="desk__actions">
            {canCreate && (
              <Link to="/host/events/new" className="desk__action desk__action--primary">
                <Plus size={15} aria-hidden /> Create event
              </Link>
            )}
            <Link to="/submit" className="desk__action">
              Submit an event
            </Link>
          </div>
        }
      />

      <section className="host-desk__next" aria-labelledby="host-next">
        <h2 id="host-next" className="desk__measure-title">Next steps</h2>
        {accessLoading ? (
          <DeskSkeleton rows={1} />
        ) : accessFailed ? (
          <div className="host-desk__next-card host-desk__next-card--error">
            <p role="alert">We couldn't load your access.</p>
            <button type="button" className="desk__action" onClick={refetchAll}>Try again</button>
          </div>
        ) : resumeDraft ? (
          <Link to={`/host/events/${resumeDraft.id}/edit`} className="host-desk__next-card">
            <span className="host-desk__next-label">Continue editing</span>
            <span className="host-desk__next-name">{resumeDraft.title}</span>
            <ArrowRight size={16} aria-hidden />
          </Link>
        ) : canCreate ? (
          <PostingStart
            kindLabel="Organizer"
            identity={postingOrganizer?.organizerName ?? "Your organizer"}
            city={postingOrganizer?.primaryCity ?? null}
            blank="/host/events/new"
            bulk="/host/events/import-flyers"
          />
        ) : firstListing ? (
          <PostingStart
            kindLabel={MEMBERSHIP_KIND_LABELS[firstListing.kind]}
            identity={firstListing.name}
            city={firstListing.city}
            poster={firstListing.kind === "series" ? `/host/series/${firstListing.id}` : postingPath(firstListing.kind, firstListing.id, firstListing.slug, firstListing.member_role)}
          />
        ) : noAccess ? (
          <Link to="/contact" className="host-desk__next-card">
            <span className="host-desk__next-label">Request access</span>
            <span className="host-desk__next-name">Get organizer access or claim a listing</span>
            <ArrowRight size={16} aria-hidden />
          </Link>
        ) : (
          <Link to="/submit" className="host-desk__next-card">
            <span className="host-desk__next-label">Submit an event</span>
            <span className="host-desk__next-name">Suggest a night for the calendar</span>
            <ArrowRight size={16} aria-hidden />
          </Link>
        )}
      </section>

      {dashboardError && <DeskError message="We couldn't load your events." onRetry={refetchAll} />}

      {(membershipsLoading || membershipsError || hasListings) && (
        <section className="host-desk__listings" aria-labelledby="host-listings">
          <h2 id="host-listings" className="desk__measure-title">
            Your listings
          </h2>
          {!organizersLoading && !membershipsLoading && !organizersError && !membershipsError && (
            <ContextHelp context={{
              surface: "host-desk",
              hasOrganizerAccess: organizers.length > 0,
              canCreateEvents: canCreate,
              hasListings,
            }} />
          )}

          {membershipsLoading ? (
            <DeskSkeleton rows={2} />
          ) : membershipsError ? (
            <DeskError
              message="We couldn't load your listings."
              onRetry={() => void refetchMemberships()}
            />
          ) : (
            <ul className="desk__list" role="list">
              {entityMemberships.map((membership) => (
                <li key={`${membership.kind}:${membership.id}`} className="host-desk__listing">
                  <div className="host-desk__listing-main">
                    <Link to={membershipPath(membership.kind, membership.id)}>
                      <span className="host-desk__listing-kind">
                        {MEMBERSHIP_KIND_LABELS[membership.kind]}
                      </span>
                      <span className="host-desk__listing-name">{membership.name}</span>
                      {membership.status === "needs_review" && (
                        <span className="host-desk__listing-flag">
                          <MarginMark state="unset" /> Awaiting review
                        </span>
                      )}
                      <span className="host-desk__listing-role">
                        {MEMBER_ROLE_LABELS[membership.member_role]}
                      </span>
                    </Link>
                  </div>
                  <div className="host-desk__listing-actions">
                    <Link to={membershipPath(membership.kind, membership.id)} className="host-desk__row-action">
                      Open workspace
                    </Link>
                    {canEditProfile(membership.member_role) && membership.kind !== "series" && (
                      <Link to={`${membershipPath(membership.kind, membership.id)}/profile`} className="host-desk__row-action">
                        Edit profile
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <DeskMeasures>
        <DeskMeasure title="Your entries" link={{ to: "/host/events", label: "All my events" }}>
          {dashboardLoading ? (
            <DeskSkeleton rows={4} />
          ) : listings.length === 0 ? (
            <DeskEmpty>
              {canCreate
                ? "No entries yet. Create an event and it appears here."
                : "No entries yet. Submit an event and it appears here."}
            </DeskEmpty>
          ) : (
            <ul className="desk__list">
              {listings.map((listing) => (
                <DeskEntry key={listing.id} listing={listing} showThumb />
              ))}
            </ul>
          )}
        </DeskMeasure>

        <DeskMeasure title="Set for the week">
          {dashboardLoading ? (
            <DeskSkeleton rows={5} />
          ) : (
            <DeskColumn
              listings={listings.filter((listing) => listing.state !== "killed")}
              now={today}
            />
          )}
        </DeskMeasure>
      </DeskMeasures>

      {/* A listing member without organizer access has no use for the
          organizer roster or its access-request note. */}
      {(organizersLoading || organizers.length > 0 || !hasListings) && (
        <section className="host-desk__organizers" aria-labelledby="host-organizers">
          <h2 id="host-organizers" className="desk__measure-title">
            Your organizers
          </h2>
          {!organizersLoading && !membershipsLoading && !organizersError && !membershipsError && (
            <ContextHelp context={{
              surface: "host-desk",
              hasOrganizerAccess: organizers.length > 0,
              canCreateEvents: canCreate,
              hasListings,
            }} />
          )}

          {organizersLoading ? (
            <DeskSkeleton rows={2} />
          ) : organizers.length > 0 ? (
            <ul className="desk__list" role="list">
              {organizers.map((organizer) => (
                <li key={organizer.organizerId} className="host-desk__organizer">
                  <Building2 size={16} aria-hidden />
                  <span className="host-desk__organizer-name">{organizer.organizerName}</span>
                  <span className="host-desk__organizer-role">
                    {ROLE_LABELS[organizer.memberRole]}
                  </span>
                  {organizer.organizerStatus === "active" &&
                    (organizer.memberRole === "owner" || organizer.memberRole === "manager") && (
                      <Link to="/host/events/new" className="host-desk__row-action">
                        Create event
                      </Link>
                    )}
                </li>
              ))}
            </ul>
          ) : organizersError ? (
            <DeskError
              message="We couldn't load your organizers."
              onRetry={() => void refetchOrganizers()}
            />
          ) : isAdmin || isModerator ? (
            <p className="host-desk__note">
              No organizer memberships on this account. Platform tools live in{" "}
              <Link to="/admin">Admin</Link>.
            </p>
          ) : membershipsError ? null : (
            <p className="host-desk__note">
              No organizer access yet. Organizer access is granted by the Salsa Segura team once an
              organizer request is approved. <Link to="/contact">Contact Salsa Segura</Link> to get
              started.
            </p>
          )}
        </section>
      )}
      </div>
    </Desk>
  );
}

const HOST_STATE: Record<DatabaseEvent["status"], DeskState> = {
  draft: "standing",
  pending: "unset",
  approved: "set",
  rejected: "killed",
  cancelled: "killed",
  archived: "killed",
};

function toHostListing(event: DatabaseEvent, now: Date): DeskListing {
  const state = HOST_STATE[event.status];
  const timeZone = deskEventZone(event);
  const isTonight = state === "set" && isDeskTonight(event.event_date, now, timeZone);

  return {
    id: event.id,
    title: event.title,
    date: event.event_date,
    timeZone,
    venue: event.location,
    state: isTonight ? "tonight" : state,
    to: `/host/events/${event.id}`,
    flyerUrl: event.image_url,
  };
}
