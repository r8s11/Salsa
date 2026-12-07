import "temporal-polyfill/global";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ContextHelp } from "../../features/help/ContextHelp";
import { useAuth } from "../../contexts/useAuth";
import { useMySubmissions } from "../../features/account/hooks/useMySubmissions";
import { useMySharedEvents } from "../../features/host/hooks/useMySharedEvents";
import { useOwnProfile } from "../../features/account/hooks/useOwnProfile";
import {
  resolveIdentity,
  isDisplayablePhotoUrl,
} from "../../features/account/model/account";
import {
  profileHostingNext,
  profileRegularVenues,
  profileStyleLabels,
  profileTagline,
} from "../../features/account/model/publicProfile";
import { useMyEntityMemberships } from "../../features/workspaces/hooks/useMyEntityMemberships";
import { MANAGED_KIND_LABELS, workspacePath } from "../../features/workspaces/model";
import { DANCE_STYLES } from "../../features/admin/model/eventsQuery";
import { getEventTypes, type DatabaseEvent } from "../../features/events/model/types";
import { eventTypeLabels } from "../../features/events/model/eventTypeDisplay";
import { ArrowRight, Camera, Pencil } from "lucide-react";
import ButtonLink from "../../components/ui/ButtonLink";
import { initials } from "../../shared/utils/initials";
import "./ProfilePage.css";

function formatEventDate(isoDate: string): string {
  const zdt = Temporal.Instant.from(isoDate).toZonedDateTimeISO("America/New_York");
  return zdt.toLocaleString("en-US", { month: "short", day: "numeric" });
}

function formatEventMonth(isoDate: string): string {
  const zdt = Temporal.Instant.from(isoDate).toZonedDateTimeISO("America/New_York");
  return zdt.toLocaleString("en-US", { month: "short" }).toUpperCase();
}

function formatEventWeekday(isoDate: string): string {
  const zdt = Temporal.Instant.from(isoDate).toZonedDateTimeISO("America/New_York");
  return zdt.toLocaleString("en-US", { weekday: "short" }).toUpperCase();
}

function formatEventDay(isoDate: string): string {
  const zdt = Temporal.Instant.from(isoDate).toZonedDateTimeISO("America/New_York");
  return String(zdt.day);
}

function formatEventTime(event: DatabaseEvent): string {
  if (event.event_time) return event.event_time;
  const zdt = Temporal.Instant.from(event.event_date).toZonedDateTimeISO("America/New_York");
  return zdt.toLocaleString("en-US", { hour: "numeric", minute: "2-digit" });
}

/** Which audience's view of the activity numbers is on screen. */
type StatsAudience = "you" | "everyone";

export default function ProfilePage() {
  const { user, role } = useAuth();
  const { submissions, approvedEvents, isLoading, error, refetch } = useMySubmissions(user?.id);
  const sharedEvents = useMySharedEvents(user?.id).data ?? [];
  const { profile } = useOwnProfile(user?.id);
  // The exact photo URL whose <img> raised onError; a new URL retries.
  const [failedPhotoUrl, setFailedPhotoUrl] = useState<string | null>(null);
  const [failedCoverUrl, setFailedCoverUrl] = useState<string | null>(null);
  const [statsAudience, setStatsAudience] = useState<StatsAudience>("you");

  const allEvents = useMemo(
    () => [...(submissions ?? []), ...(approvedEvents ?? [])],
    [submissions, approvedEvents]
  );

  const stats = useMemo(() => {
    const approved = allEvents.filter((e) => e.status === "approved");
    const pending = allEvents.filter((e) => e.status === "pending");
    return {
      eventsHosted: approved.length,
      pendingSubmissions: pending.length,
      total: allEvents.length,
    };
  }, [allEvents]);

  const hostingNext = useMemo(() => profileHostingNext(approvedEvents ?? []), [approvedEvents]);
  const { data: listings } = useMyEntityMemberships();
  const regularVenues = useMemo(() => profileRegularVenues(approvedEvents ?? []), [approvedEvents]);
  const styleLabels = useMemo(
    () => profileStyleLabels(profile?.dance_styles ?? [], DANCE_STYLES),
    [profile?.dance_styles]
  );

  // The saved profile row is the source of truth for the identity shown
  // here — this is where the editor returns after a save. Only when no
  // profile row exists does the pre-existing auth-metadata fallback apply,
  // so missing-profile accounts keep rendering exactly as before.
  const identity = profile ? resolveIdentity(profile) : null;
  const userName =
    identity?.name ??
    (((user?.user_metadata as Record<string, unknown> | null | undefined)?.full_name as
      string | undefined) ||
      user?.email?.split("@")[0] ||
      "Dancer");

  const userInitial = initials(identity?.name ?? userName);

  const savedPhotoUrl = profile?.avatar_url?.trim() ?? "";
  const showPhoto = isDisplayablePhotoUrl(savedPhotoUrl) && failedPhotoUrl !== savedPhotoUrl;
  const savedCoverUrl = profile?.cover_url?.trim() ?? "";
  const showCover = isDisplayablePhotoUrl(savedCoverUrl) && failedCoverUrl !== savedCoverUrl;
  const memberSince = user?.created_at
    ? new Date(user.created_at).toLocaleDateString("en-US", { month: "short", year: "numeric" })
    : null;
  const isOrganizer = role === "organizer" || role === "admin";
  // This route always renders the signed-in member's own profile. Gating the
  // in-place photo controls on that match keeps them off a future public view.
  const isOwnProfile = Boolean(user?.id) && (profile === null || profile.id === user?.id);
  const tagline = profileTagline(profile?.city ?? null, memberSince);

  // Links are rendered only for values the database's http(s) CHECK
  // constraints admit, so a stored non-http value can never become an href.
  const instagramUrl = profile?.instagram?.trim() ?? "";
  const websiteUrl = profile?.website?.trim() ?? "";
  const showInstagram = /^https?:\/\//i.test(instagramUrl);
  const showWebsite = /^https?:\/\//i.test(websiteUrl);

  // "Everyone" previews the public member page (/u/:username), which shows
  // only the hosted count, and only when the profile and its numbers are public.
  const statsHiddenFromOthers = profile ? !profile.public_profile || !profile.stats_public : false;
  const previewingEveryone = statsAudience === "everyone";
  const statsVisible = !previewingEveryone || !statsHiddenFromOthers;
  const statsVisibilityNote = statsHiddenFromOthers
    ? "Only you can see these"
    : "Events Hosted shows on your public profile";

  if (isLoading) {
    return (
      <main className="profile-page">
        <div className="profile-page-status" role="status">
          Loading profile…
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="profile-page">
        <div className="profile-page-status profile-page-error" role="alert">
          <p>Couldn't load your profile: {error}</p>
          <button type="button" onClick={() => refetch()}>
            Retry
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="profile-page">
      {/* Cover photo. On your own profile the cover is editable in place:
          the control sits on the artwork it changes, not in a button row. */}
      <div className="profile-cover">
        {showCover ? (
          <img
            className="profile-cover-photo"
            src={savedCoverUrl}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setFailedCoverUrl(savedCoverUrl)}
          />
        ) : null}
        <div className="profile-cover-gradient" aria-hidden="true" />
        {isOwnProfile && (
          <Link
            to="/profile/edit?focus=cover"
            className="profile-photo-edit profile-photo-edit--cover"
          >
            <Camera size={15} aria-hidden="true" />
            {showCover ? "Change cover" : "Add a cover"}
          </Link>
        )}
      </div>

      {/* Profile header */}
      <div className="profile-header">
        <div className="profile-avatar-block">
          <div className="profile-avatar-wrapper">
            {showPhoto ? (
              <img
                className="profile-avatar-large profile-avatar-large--photo"
                src={savedPhotoUrl}
                alt=""
                width={128}
                height={128}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => setFailedPhotoUrl(savedPhotoUrl)}
              />
            ) : (
              <div className="profile-avatar-large" aria-hidden="true">
                {userInitial}
              </div>
            )}
          </div>
          {isOwnProfile && (
            <Link
              to="/profile/edit?focus=photo"
              className="profile-photo-edit profile-photo-edit--avatar"
              aria-label={showPhoto ? "Change profile photo" : "Add a profile photo"}
              title={showPhoto ? "Change profile photo" : "Add a profile photo"}
            >
              <Camera size={16} aria-hidden="true" />
            </Link>
          )}
        </div>

        <div className="profile-identity">
          <div className="profile-name-row">
            <h1 className="profile-name">{userName}</h1>
            {isOrganizer && <span className="profile-role-badge">Organizer</span>}
          </div>
          {identity?.usernameLine && <p className="profile-username">{identity.usernameLine}</p>}
          <p className="profile-member-since">{tagline}</p>
        </div>
        {isOwnProfile && (
          <ButtonLink to="/profile/edit" variant="secondary">
            <Pencil size={16} aria-hidden="true" />
            Edit profile
          </ButtonLink>
        )}
      </div>
      {isOwnProfile && <ContextHelp context={{ surface: "profile" }} />}

      {styleLabels.length > 0 && (
        <ul className="profile-style-chips" aria-label="Dance styles">
          {styleLabels.map((label) => (
            <li key={label} className="profile-style-chip">
              {label}
            </li>
          ))}
        </ul>
      )}

      {profile?.bio?.trim() && <p className="profile-bio">{profile.bio}</p>}

      {(showInstagram || showWebsite) && (
        <div className="profile-links">
          {showInstagram && (
            <a href={instagramUrl} target="_blank" rel="noopener noreferrer">
              Instagram
            </a>
          )}
          {showWebsite && (
            <a href={websiteUrl} target="_blank" rel="noopener noreferrer">
              Website
            </a>
          )}
        </div>
      )}

      {/* Activity numbers, with an owner-only preview of the member-facing view */}
      <section className="profile-numbers" aria-labelledby="profile-numbers-heading">
        <div className="profile-numbers-head">
          <h2 id="profile-numbers-heading" className="profile-subsection-title">
            Your numbers
          </h2>
          <div className="profile-numbers-controls">
            <span className="profile-numbers-note">{statsVisibilityNote}</span>
            <div className="profile-audience-toggle" role="group" aria-label="Preview numbers as">
              {(["you", "everyone"] as const).map((audience) => (
                <button
                  key={audience}
                  type="button"
                  className={
                    statsAudience === audience
                      ? "profile-audience-btn profile-audience-btn--active"
                      : "profile-audience-btn"
                  }
                  aria-pressed={statsAudience === audience}
                  onClick={() => setStatsAudience(audience)}
                >
                  {audience === "you" ? "You" : "Everyone"}
                </button>
              ))}
            </div>
          </div>
        </div>

        {statsVisible ? (
          <div className="profile-stats-bar">
            <div className="profile-stat">
              <span className="profile-stat-num">{stats.eventsHosted}</span>
              <span className="profile-stat-label">Events Hosted</span>
            </div>
            {!previewingEveryone && (
              <>
                <div className="profile-stat">
                  <span className="profile-stat-num">{stats.pendingSubmissions}</span>
                  <span className="profile-stat-label">Pending</span>
                </div>
                <div className="profile-stat">
                  <span className="profile-stat-num">{stats.total}</span>
                  <span className="profile-stat-label">Total Submissions</span>
                </div>
              </>
            )}
          </div>
        ) : (
          <p className="profile-numbers-hidden">
            Visitors don't see your numbers. Change this under Privacy in{" "}
            <Link to="/profile/edit">profile settings</Link>.
          </p>
        )}
      </section>

      {!previewingEveryone && listings && listings.length > 0 && (
        <section className="profile-hosting" aria-labelledby="profile-listings-heading">
          <h2 id="profile-listings-heading" className="profile-subsection-title">
            Your listings
          </h2>
          <div className="profile-hosting-list">
            {listings.map((listing) => (
              <Link
                key={`${listing.kind}:${listing.id}`}
                to={workspacePath(listing.kind, listing.id)}
                className="profile-hosting-row"
              >
                <span className="profile-hosting-info">
                  <span className="profile-submission-title">{listing.name}</span>
                  <span className="profile-submission-meta">
                    {MANAGED_KIND_LABELS[listing.kind]} · {listing.member_role}
                  </span>
                </span>
                <span className="profile-hosting-cta">
                  Manage <ArrowRight size={14} aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {hostingNext.length > 0 && (
        <section className="profile-hosting" aria-labelledby="profile-hosting-heading">
          <h2 id="profile-hosting-heading" className="profile-subsection-title">
            Hosting next
          </h2>
          <div className="profile-hosting-list">
            {hostingNext.map((event) => (
              <Link
                key={event.id}
                to={`/calendar?event=${event.id}&city=${event.city}`}
                className="profile-hosting-row"
              >
                <span className="profile-submission-date-block">
                  <span className="profile-submission-day">{formatEventDay(event.event_date)}</span>
                  <span className="profile-submission-month">
                    {formatEventMonth(event.event_date)}
                  </span>
                </span>
                <span className="profile-hosting-info">
                  <span className="profile-submission-title">{event.title}</span>
                  <span className="profile-submission-meta">
                    {formatEventTime(event)}
                    {event.location ? ` · ${event.location}` : ""}
                  </span>
                </span>
                <span className="profile-hosting-cta">
                  Details <ArrowRight size={14} aria-hidden="true" />
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {regularVenues.length > 0 && (
        <section className="profile-venues" aria-labelledby="profile-venues-heading">
          <h2 id="profile-venues-heading" className="profile-subsection-title">
            Regular at
          </h2>
          <ul className="profile-venue-list">
            {regularVenues.map((venue) => (
              <li key={venue} className="profile-venue-pill">
                {venue}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Submission management section */}
      <section className="profile-submissions" aria-labelledby="submissions-heading">
        <div className="profile-submissions-header">
          <h2 id="submissions-heading" className="profile-subsection-title">
            My submissions
          </h2>
        </div>

        {allEvents.length === 0 && !isLoading && (
          <p className="profile-empty">
            You haven't submitted any events yet. <Link to="/submit">Submit one</Link>.
          </p>
        )}

        {allEvents.length > 0 && (
          <div className="profile-submissions-list">
            {allEvents.map((event) => (
              <div key={event.id} className="profile-submission-row">
                <div className="profile-submission-date-block">
                  <span className="profile-submission-day">{formatEventDay(event.event_date)}</span>
                  <span className="profile-submission-month">
                    {formatEventMonth(event.event_date)}
                  </span>
                </div>
                <div className="profile-submission-info">
                  <h3 className="profile-submission-title">{event.title}</h3>
                  <p className="profile-submission-meta">
                    {eventTypeLabels(getEventTypes(event)).join(", ") || "Event"} ·{" "}
                    {formatEventWeekday(event.event_date)},{" "}
                    {formatEventDate(event.event_date)} · {formatEventTime(event)}
                  </p>
                  <p className="profile-submission-location">
                    {event.city.replace(/(^|-)([a-z])/g, (_match, _separator, letter: string) => ` ${letter.toUpperCase()}`).trim()}
                    {event.location ? ` · ${event.location}` : ""}
                  </p>
                </div>
                <div className="profile-submission-right">
                  <span
                    className={`profile-submission-badge profile-submission-badge--${event.status}`}
                  >
                    {event.status}
                  </span>
                  <div className="profile-submission-links">
                    {event.status === "approved" && (
                      <Link
                        to={`/calendar?event=${event.id}&city=${event.city}`}
                        className="profile-submission-link"
                      >
                        View on calendar
                      </Link>
                    )}
                    {(event.status === "pending" || event.status === "rejected") && (
                      <Link to={`/profile/edit/${event.id}`} className="profile-submission-link">
                        Edit
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {sharedEvents.length > 0 && (
        <section className="profile-submissions" aria-labelledby="shared-events-heading">
          <div className="profile-submissions-header">
            <h2 id="shared-events-heading" className="profile-subsection-title">
              Events you can edit
            </h2>
          </div>
          <div className="profile-submissions-list">
            {sharedEvents.map((event) => (
              <div key={event.id} className="profile-submission-row">
                <div className="profile-submission-date-block">
                  <span className="profile-submission-day">{formatEventDay(event.event_date)}</span>
                  <span className="profile-submission-month">
                    {formatEventMonth(event.event_date)}
                  </span>
                </div>
                <div className="profile-submission-info">
                  <h3 className="profile-submission-title">{event.title}</h3>
                  <p className="profile-submission-meta">
                    {formatEventWeekday(event.event_date)}, {formatEventDate(event.event_date)} ·{" "}
                    {formatEventTime(event)}
                    {event.location ? ` · ${event.location}` : ""}
                  </p>
                </div>
                <div className="profile-submission-right">
                  <div className="profile-submission-links">
                    <Link to={`/profile/edit/${event.id}`} className="profile-submission-link">
                      Edit
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
