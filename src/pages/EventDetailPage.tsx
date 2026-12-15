import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { SyntheticEvent } from "react";
import { posthog } from "../shared/analytics/posthog";
import { useQuery } from "@tanstack/react-query";
import {
  Building2,
  CalendarPlus,
  Camera,
  Check,
  ExternalLink,
  LinkIcon,
  MessageCircle,
  Share2,
  X,
} from "lucide-react";
import { Link, Navigate, useParams } from "react-router-dom";
import { RelatedEventsStrip } from "../features/events/components/RelatedEventsStrip";
import {
  fetchApprovedEventById,
  fetchApprovedEvents,
  fetchEventGoneStatus,
  recordEventTouch,
} from "../features/events/api/eventsRepo";
import InstagramStoryShare from "../features/events/components/InstagramStoryShare";
import VenueMapCard from "../features/events/components/VenueMapCard";
import EventDescription from "../features/events/components/EventDescription";
import { useEventViewTouch } from "../features/events/hooks/useEventViewTouch";
import { databaseEventToScheduleX } from "../features/events/model/convert";
import { selectRelatedEvents } from "../features/events/model/relatedEvents";
import { soloConfidence } from "../features/events/model/soloConfidence";
import EventEntityLinks from "../features/events/components/EventEntityLinks";
import EventLineup from "../features/events/components/EventLineup";
import PersonalCreditRequest from "../features/events/components/PersonalCreditRequest";
import { EventProvenance } from "../features/events/components/EventProvenance";
import { entityHref } from "../features/entities/model";
import { useActiveMetros, useMetroName } from "../features/metros/hooks/useMetros";
import { neighborhoodLabel } from "../features/metros/model/neighborhood";
import {
  buildEventInvite,
  buildPublicEventUrl,
  buildTaggedCopyUrl,
} from "../features/events/model/eventSharing";
import { downloadIcs, mapsUrl } from "../utils/ics";
import {
  resolveEventFlyer,
  resolveEventFlyers,
} from "../features/events/components/event-modal/eventModalImage";
import { FlyerPagerControls } from "../features/events/components/event-modal/FlyerPager";
import { useFlyerPager } from "../features/events/components/event-modal/useFlyerPager";
import Button from "../components/ui/Button";
import ButtonLink from "../components/ui/ButtonLink";
import NotFoundPage from "./NotFoundPage";
import EventPageStatus from "../features/events/components/EventPageStatus";
import { useDocumentMeta } from "../shared/seo/useDocumentMeta";
import { eventPublicPath } from "../shared/seo/publicPaths.mjs";
import { eventMetaDescription, eventMetaTitle } from "../shared/seo/pageMeta.mjs";
import { eventRecovery } from "../features/events/model/eventRecovery";
import { canonicalUrl, generateEventStructuredData, injectStructuredData } from "../utils/seo";

import "./EventDetailPage.css";

/** Art flatter than this is cropped as a banner; a taller poster only tints it. */
const BANNER_ASPECT = 1.2;

function chipParts(start: string): { weekday: string; day: string; month: string } {
  const [date] = start.split(" ");
  const [year, month, day] = date.split("-").map(Number);
  const parsed = new Date(year, month - 1, day);
  return {
    weekday: new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(parsed).toUpperCase(),
    day: String(day),
    month: new Intl.DateTimeFormat("en-US", { month: "short" }).format(parsed).toUpperCase(),
  };
}

function formatTime(start: string): string {
  const [, time = "00:00"] = start.split(" ");
  const [hour, minute] = time.split(":").map(Number);
  return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(
    new Date(2000, 0, 1, hour, minute)
  );
}

export default function EventDetailPage() {
  const metroName = useMetroName();
  const { activeMetros } = useActiveMetros();
  const { id } = useParams<{ id: string }>();
  const {
    data: event,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["event", "approved", id],
    queryFn: () => fetchApprovedEventById(id!),
    enabled: Boolean(id),
  });

  const relatedEventsQuery = useQuery({
    queryKey: ["events", "approved", event?.city],
    queryFn: () => fetchApprovedEvents(event!.city),
    enabled: Boolean(event?.city),
  });

  // Only after the approved lookup came back empty: ask whether the record
  // exists but left the public calendar (cancelled or archived), so an old
  // deep link can say the verified reason instead of guessing.
  const settledMissing = !isLoading && !error && !event && Boolean(id);
  const { data: goneStatus } = useQuery({
    queryKey: ["event", "gone-status", id],
    queryFn: () => fetchEventGoneStatus(id!),
    enabled: settledMissing,
  });

  useEventViewTouch(event?.id ?? null, event?.city, event?.public_entities?.organizer?.id);

  // The UUID and slug forms of a night both canonicalise to the one sitemap URL.
  const canonicalPath = event ? eventPublicPath(event) : null;
  // The prerenderer calls the same builders, so the static HTML and the loaded
  // page never disagree on a title or a description.
  useDocumentMeta({
    title: event ? eventMetaTitle(event) : !isLoading && !error ? "Event not found" : "Dance event",
    description: event
      ? eventMetaDescription(event)
      : "Find salsa, bachata, and Latin dance events by city on Salsa Segura.",
    canonical: canonicalPath ? canonicalUrl(canonicalPath) : undefined,
    image: event?.image_url ?? event?.poster_image_url,
    robots: canonicalPath ? "index, follow" : "noindex, follow",
  });

  useEffect(() => {
    if (!event) return;
    // One graph per page: the shared builder replaces the prerendered block
    // instead of adding a second one.
    const graph = generateEventStructuredData(event);
    if (!graph) return;
    injectStructuredData(graph, "event-detail-data");
    return () => document.getElementById("event-detail-data")?.remove();
  }, [event]);

  const scheduleEvent = useMemo(() => (event ? databaseEventToScheduleX(event) : null), [event]);
  const flyerPager = useFlyerPager({
    flyers: scheduleEvent ? resolveEventFlyers(scheduleEvent) : [],
    fallbackUrl: scheduleEvent ? resolveEventFlyer({ ...scheduleEvent, imageUrl: undefined }) : "",
    artKind: scheduleEvent?.imageUrl?.trim() ? "flyer" : "fallback",
    resetKey: event?.id ?? "",
  });

  const tabListId = useId();
  const aboutTabId = `${tabListId}-tab-about`;
  const albumTabId = `${tabListId}-tab-album`;
  const aboutPanelId = `${tabListId}-panel-about`;
  const albumPanelId = `${tabListId}-panel-album`;

  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const [tab, setTab] = useState<"about" | "album">("about");

  // The album tab exists only when there are photos, so the arrow keys move
  // through the tabs the page actually shows.
  const tabOrder = useMemo<Array<"about" | "album">>(() => ["about", "album"], []);

  const focusTab = (index: number) => {
    const next = ((index % tabOrder.length) + tabOrder.length) % tabOrder.length;
    tabRefs.current[next]?.focus();
    setTab(tabOrder[next]);
  };
  const [copied, setCopied] = useState(false);
  const [savedToCalendar, setSavedToCalendar] = useState(false);
  const [posterOpen, setPosterOpen] = useState(false);
  // The flyer URL that measured as taller than the banner, if any.
  const [tallCover, setTallCover] = useState<string | null>(null);
  const posterCloseRef = useRef<HTMLButtonElement | null>(null);
  const [shareFeedback, setShareFeedback] = useState<{
    kind: "status" | "error";
    message: string;
  } | null>(null);

  // A vertical poster is cropped badly by a wide banner, so the banner shows
  // only an atmospheric enlargement of it; the whole poster sits in the card.
  const handleCoverLoad = (loaded: SyntheticEvent<HTMLImageElement>) => {
    const image = loaded.currentTarget;
    if (!image.naturalWidth || !image.naturalHeight) return;
    const isTall = image.naturalWidth / image.naturalHeight < BANNER_ASPECT;
    setTallCover(isTall ? image.getAttribute("src") : null);
  };

  // The lightbox holds the page still and takes focus while it is open.
  useEffect(() => {
    if (!posterOpen) return;
    // The control that opened the dialog takes focus again when it closes.
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    posterCloseRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      if (opener?.isConnected) opener.focus();
    };
  }, [posterOpen]);

  if (isLoading) return <EventPageStatus>Loading event…</EventPageStatus>;
  if (error) {
    return (
      <EventPageStatus
        tone="alert"
        action={
          <Button variant="ghost" onClick={() => void refetch()}>
            Try again
          </Button>
        }
      >
        We couldn&apos;t load this event.
      </EventPageStatus>
    );
  }
  if (!event || !scheduleEvent) {
    // Expired, archived, cancelled or removed: never shown as current. A real
    // successor (series, then city) is preferred over the calendar.
    const recovery = eventRecovery({
      seriesSlug: event?.public_entities?.series?.slug,
      citySlug: event?.city,
    });
    if (recovery.kind === "redirect") return <Navigate to={recovery.to} replace />;
    // Verified cancellation is stated as such; anything unproven keeps the
    // neutral wording so a removal is never mislabeled cancelled.
    const message =
      goneStatus === "cancelled"
        ? "This event was cancelled by its host. Browse current events in the calendar or check the series for other dates."
        : "This event is no longer listed. It may have passed, been cancelled, or been removed.";
    return (
      <NotFoundPage
        recovery={{ to: recovery.calendar, label: recovery.label }}
        message={message}
      />
    );
  }

  const coverIsTall = tallCover !== null && tallCover === flyerPager.url;

  // The metro landing is indexed only while the city has approved upcoming
  // events, so link it only for a metro that is actually published.
  const metroLandingHref = activeMetros.some((metro) => metro.slug === event.city)
    ? `/events/${event.city}`
    : null;

  const relatedSelection = relatedEventsQuery.data
    ? selectRelatedEvents(event, relatedEventsQuery.data)
    : { events: [], hasStrictWindowEvents: false };

  const mapHref = mapsUrl(scheduleEvent);
  // A night with no RSVP route still needs a way forward, so the action bar
  // links the venue page, or the host page when the venue has no page.
  const hasRsvp = Boolean((event.artist_id && event.rsvp_enabled) || event.rsvp_link);
  const fallbackEntity = event.public_entities?.venue ?? event.public_entities?.organizer ?? null;
  const styles = event.taxonomy_terms.filter((term) => term.category === "dance_style");
  const attributes = event.taxonomy_terms.filter((term) => term.category === "event_attribute");
  const neighborhood = neighborhoodLabel(event.neighborhood);
  const price =
    event.price_type === "free"
      ? "Free"
      : event.price_type === "paid" && event.price_amount != null
        ? `$${event.price_amount}`
        : null;
  // Only facts the record carries: an unrecorded fact gets no row, never a guess.
  const practicalFacts = [
    ["Dress", event.dress_code],
    ["Arriving", event.arrival_note],
    ["Accessibility", event.accessibility_note],
    ["Age or ID", event.age_limit],
  ].filter((entry): entry is [string, string] => Boolean(entry[1]));
  const { weekday, day, month } = chipParts(scheduleEvent.start);
  const shareUrl = buildPublicEventUrl(event.slug || event.id);
  const copyShareUrl = buildTaggedCopyUrl(shareUrl);
  const eventProperties = {
    event_id: event.id,
    city: event.city,
    event_type: event.event_type,
    organizer_id: event.public_entities?.organizer?.id ?? null,
  };
  const captureShare = (method: "copy_link" | "native_share" | "whatsapp" | "story") =>
    posthog.capture("event_shared", { ...eventProperties, method });

  const invite = buildEventInvite({
    title: event.title,
    start: scheduleEvent.start,
    city: metroName(event.city),
    venue: event.public_entities?.venue?.name ?? event.location,
    publicUrl: shareUrl,
  });
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(invite.clipboard)}`;

  const handleCopyLink = async (
    value = copyShareUrl,
    successMessage = "Event link copied.",
    failureMessage = "Could not copy event link.",
    track = true
  ) => {
    if (track) void recordEventTouch(event.id, "share", event.city);
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(value);
      if (value === copyShareUrl) setCopied(true);
      captureShare("copy_link");
      setShareFeedback({ kind: "status", message: successMessage });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setShareFeedback({ kind: "error", message: failureMessage });
    }
  };

  // Invite a friend: the native sheet gets the invite sentence and the public
  // link; without one, the invite is copied. Nothing is sent automatically.
  const handleShare = async () => {
    void recordEventTouch(event.id, "share", event.city);
    setShareFeedback(null);
    if (!navigator.share) {
      await handleCopyLink(
        invite.clipboard,
        "Invite copied. Paste it to a friend.",
        "Could not copy the invite. Use Copy link instead.",
        false
      );
      return;
    }

    try {
      await navigator.share({ title: invite.title, text: invite.text, url: invite.url });
      captureShare("native_share");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      await handleCopyLink(
        invite.clipboard,
        "Couldn't open sharing, so the invite was copied. Paste it to a friend.",
        "Couldn't share or copy the invite. Use Copy link instead.",
        false
      );
    }
  };

  return (
    <div className="event-page">
      {/* A short banner, not a poster wall: the poster itself lives in the card
          beside the title, so the top of the page stays a landscape strip. */}
      <div
        className={`event-page__cover${coverIsTall ? " event-page__cover--atmospheric" : ""}`}
        {...(flyerPager.count > 1 && {
          role: "group",
          "aria-roledescription": "carousel",
          "aria-label": "Event cover",
          tabIndex: 0,
          onKeyDown: flyerPager.onKeyDown,
        })}
      >
        <div className="event-page__cover-art" />
        <div
          className="event-page__cover-backdrop"
          aria-hidden="true"
          style={{ backgroundImage: `url("${flyerPager.url}")` }}
        />
        <div className="event-page__cover-stage">
          <img
            className="event-page__cover-img"
            src={flyerPager.url}
            alt=""
            loading="eager"
            fetchPriority="high"
            width={400}
            height={500}
            onLoad={handleCoverLoad}
            onError={flyerPager.onImageError}
          />
        </div>
        <div className="event-page__cover-bar">
          <Link to="/calendar" className="event-page__back">
            ← The calendar
          </Link>
          {flyerPager.count > 1 && (
            <div className="event-page__cover-flyers">
              <FlyerPagerControls pager={flyerPager} />
            </div>
          )}
        </div>
      </div>

      <div className="event-page__body">
        <div className="event-page__split">
          <div className="event-page__col-main">
            <div className="event-page__head">
              {/* The title opens the block; the pills follow it so no label
                  reads as a kicker above the name. */}
              <h1 className="event-page__title">{event.title}</h1>
              <div className="event-page__chips">
                {attributes.map((term) => (
                  <Link
                    key={term.id}
                    to={`/styles/${encodeURIComponent(term.slug)}`}
                    className="event-page__badge event-page__badge--warn"
                  >
                    {term.name}
                  </Link>
                ))}
              </div>
            </div>

            {/* One card answers "where and who": the date, the room, the rest
                of the facts, the ways in, then the people and styles behind
                the night. Every fact lives here once. */}
            <div className="event-page__strip" role="group" aria-label="Event facts">
              <div className="event-page__strip-main">
                <div className="event-page__datechip">
                  <span className="event-page__datechip-weekday">{weekday}</span>
                  <span className="event-page__datechip-day">{day}</span>
                  <span className="event-page__datechip-month">{month}</span>
                </div>
                <div className="event-page__strip-body">
                  <span className="event-page__strip-venue">
                    {event.public_entities?.venue ? (
                      <Link to={entityHref(event.public_entities.venue)}>
                        {event.public_entities.venue.name}
                      </Link>
                    ) : (
                      event.location
                    )}
                  </span>
                  {event.address && (
                    <span className="event-page__strip-address">{event.address}</span>
                  )}
                  <span className="event-page__strip-meta">
                    <time dateTime={event.event_date}>{formatTime(scheduleEvent.start)}</time>
                    {price !== null && <span>{price}</span>}
                    {neighborhood && <span>{neighborhood}</span>}
                    {event.host && (
                      <span>
                        {event.public_entities?.organizer ? (
                          <Link to={entityHref(event.public_entities.organizer)}>
                            {event.public_entities.organizer.name}
                          </Link>
                        ) : (
                          event.host
                        )}
                      </span>
                    )}
                  </span>
                </div>
                <div className="event-page__strip-actions">
                  {event.artist_id && event.rsvp_enabled ? (
                    <ButtonLink to={`/events/${event.id}/rsvp`}>RSVP on Salsa Segura</ButtonLink>
                  ) : (
                    event.rsvp_link && (
                      <ButtonLink
                        href={event.rsvp_link}
                        external
                        onClick={() => {
                          void recordEventTouch(
                            event.id,
                            event.price_type === "paid" ? "ticket_click" : "rsvp_click",
                            event.city
                          );
                          posthog.capture("event_rsvp_clicked", {
                            ...eventProperties,
                            attendance_type: event.price_type === "paid" ? "ticket" : "rsvp",
                          });
                        }}
                      >
                        RSVP <ExternalLink size={15} aria-hidden="true" />
                      </ButtonLink>
                    )
                  )}
                  {!hasRsvp && fallbackEntity && (
                    <ButtonLink to={entityHref(fallbackEntity)} variant="ghost">
                      See {fallbackEntity.name}
                    </ButtonLink>
                  )}
                  <Button
                    variant="ghost"
                    className={savedToCalendar ? "event-page__calendar-saved" : undefined}
                    onClick={() => {
                      downloadIcs(scheduleEvent);
                      posthog.capture("event_calendar_downloaded", eventProperties);
                      setSavedToCalendar(true);
                    }}
                  >
                    {savedToCalendar ? (
                      <Check size={16} aria-hidden="true" />
                    ) : (
                      <CalendarPlus size={16} aria-hidden="true" />
                    )}
                    {savedToCalendar ? "In your calendar" : "Add to calendar"}
                  </Button>
                  {savedToCalendar && (
                    <p className="event-page__status" role="status">
                      Added to your calendar.
                    </p>
                  )}
                </div>
              </div>

              <div className="event-page__entities">
                {/* The venue and the host already link above, in the card's
                    top row: the row below names the rest of the night. */}
                <EventEntityLinks
                  entities={event.public_entities}
                  omit={event.host ? ["venue", "organizer"] : ["venue"]}
                />
                <EventLineup eventId={event.id} />
              </div>
            </div>

            {metroLandingHref && (
              <p className="event-page__citylink">
                <Building2 size={16} aria-hidden="true" />
                <Link to={metroLandingHref}>All {metroName(event.city)} events</Link>
              </p>
            )}

            {(() => {
              const cues = soloConfidence(scheduleEvent);
              const known = cues.filter((cue) => cue.state !== "not_listed");
              if (known.length === 0) return null;
              return (
                <section className="event-page__solo" aria-labelledby="solo-heading">
                  <h2 id="solo-heading" className="event-page__solo-title">Coming alone?</h2>
                  <ul className="event-page__solo-list">
                    {cues.map((cue) => (
                      <li key={cue.id} data-state={cue.state}>
                        <span>{cue.label}</span>{" "}
                        <strong>{cue.value}</strong>
                      </li>
                    ))}
                  </ul>
                  <Link to="/help/dancing-alone">Read the guide to dancing alone</Link>
                </section>
              );
            })()}

            {practicalFacts.length > 0 && (
              <dl className="event-page__practical" aria-label="Practical details">
                {practicalFacts.map(([label, value]) => (
                  <div key={label} className="event-page__practical-row">
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            )}

            <nav className="event-page__tabs" aria-label="Sections" role="tablist">
              <button
                type="button"
                role="tab"
                id={aboutTabId}
                aria-controls={aboutPanelId}
                aria-selected={tab === "about"}
                tabIndex={tab === "about" ? 0 : -1}
                className="event-page__tab"
                ref={(el) => {
                  tabRefs.current[0] = el;
                }}
                onClick={() => setTab("about")}
                onKeyDown={(e) => {
                  if (e.key === "ArrowRight") {
                    e.preventDefault();
                    focusTab(1);
                  } else if (e.key === "ArrowLeft") {
                    e.preventDefault();
                    focusTab(1);
                  } else if (e.key === "Home") {
                    e.preventDefault();
                    focusTab(0);
                  } else if (e.key === "End") {
                    e.preventDefault();
                    focusTab(1);
                  }
                }}
              >
                About the night
              </button>
              <button
                type="button"
                role="tab"
                id={albumTabId}
                aria-controls={albumPanelId}
                aria-selected={tab === "album"}
                tabIndex={tab === "album" ? 0 : -1}
                className="event-page__tab"
                ref={(el) => {
                  tabRefs.current[1] = el;
                }}
                onClick={() => setTab("album")}
                onKeyDown={(e) => {
                  if (e.key === "ArrowRight" || e.key === "ArrowLeft" || e.key === "Home") {
                    e.preventDefault();
                    focusTab(0);
                  } else if (e.key === "End") {
                    e.preventDefault();
                    focusTab(1);
                  }
                }}
              >
                Photo album
              </button>
            </nav>

            <div
              id={aboutPanelId}
              role="tabpanel"
              aria-labelledby={aboutTabId}
              className="event-page__panel"
              hidden={tab !== "about"}
            >
              <section>
                <h2 className="event-page__h2">About the night</h2>
                {event.description && (
                  <EventDescription text={event.description} className="event-page__desc" />
                )}
                {styles.length > 0 && (
                  <div className="event-page__chips event-page__styles">
                    {styles.map((term) => (
                      <Link
                        to={`/styles/${encodeURIComponent(term.slug)}`}
                        className="event-page__badge event-page__badge--chip"
                        key={term.id}
                      >
                        {term.name}
                      </Link>
                    ))}
                  </div>
                )}
              </section>

              {event.host && (
                <div className="event-page__card event-page__hostcard">
                  <div className="event-page__aside-label">Hosted by</div>
                  <div className="event-page__host">
                    <span className="event-page__avatar event-page__host-avatar">
                      {event.host.charAt(0)}
                    </span>
                    {event.public_entities?.organizer ? (
                      <Link
                        className="event-page__host-name"
                        to={entityHref(event.public_entities.organizer)}
                      >
                        {event.public_entities.organizer.name}
                      </Link>
                    ) : (
                      <span className="event-page__host-name">{event.host}</span>
                    )}
                  </div>
                </div>
              )}

              <EventProvenance event={event} />
            </div>

            <section
              id={albumPanelId}
              role="tabpanel"
              aria-labelledby={albumTabId}
              className="event-page__panel event-page__album"
              hidden={tab !== "album"}
            >
              {event.gallery?.length ? (
                <div className="event-page__gallery">
                  {event.gallery.map((url, index) => (
                    <img
                      key={url}
                      className="event-page__shot"
                      src={url}
                      alt={`${event.title} gallery image ${index + 1}`}
                      loading="lazy"
                    />
                  ))}
                </div>
              ) : (
                <div className="event-page__album-empty">
                  <Camera size={26} aria-hidden="true" />
                  <p className="event-page__muted">No photos yet.</p>
                </div>
              )}
            </section>
          </div>

          <aside className="event-page__col-side" aria-label="Poster, venue and sharing">
            <figure className="event-page__poster-card">
              {/* The print is the control: no labelled bar covers the art, and
                  a click still opens the poster full size. */}
              <button
                type="button"
                className="event-page__poster-open"
                aria-label="View poster full size"
                onClick={() => setPosterOpen(true)}
              >
                <img
                  className="event-page__poster"
                  src={flyerPager.url}
                  alt={`${event.title} poster`}
                  width={850}
                  height={1100}
                  onError={flyerPager.onImageError}
                />
              </button>
            </figure>

            {/* One column: the poster, the venue, the ways to share and, last,
                the way to join the night. */}
            <div className="event-page__side-map">
              <VenueMapCard
                venueName={event.location}
                streetAddress={event.address}
                cityLabel={metroName(event.city)}
                directionsHref={mapHref}
                onDirectionsClick={() => void recordEventTouch(event.id, "directions_click", event.city)}
                venuePageHref={
                  event.public_entities?.venue ? entityHref(event.public_entities.venue) : undefined
                }
                cityPageHref={
                  event.public_entities?.city ? entityHref(event.public_entities.city) : undefined
                }
              />
            </div>

            <div className="event-page__card event-page__share-card">
              <div className="event-page__aside-label">Share this night</div>
              <div className="event-page__share">
                <Button variant="ghost" size="compact" onClick={() => void handleCopyLink()}>
                  {copied ? (
                    <Check size={14} aria-hidden="true" />
                  ) : (
                    <LinkIcon size={14} aria-hidden="true" />
                  )}{" "}
                  {copied ? "Copied" : "Copy link"}
                </Button>
                <Button variant="ghost" size="compact" onClick={handleShare}>
                  <Share2 size={14} aria-hidden="true" /> Invite a friend
                </Button>
                <ButtonLink
                  href={whatsappHref}
                  external
                  variant="ghost"
                  size="compact"
                  onClick={() => {
                    void recordEventTouch(event.id, "share", event.city);
                    captureShare("whatsapp");
                  }}
                >
                  <MessageCircle size={14} aria-hidden="true" /> WhatsApp
                </ButtonLink>
              </div>
              <InstagramStoryShare
                event={scheduleEvent}
                flyerUrl={event.image_url}
                cachedFlyerUrl={event.poster_image_url ?? null}
                shareUrl={copyShareUrl}
                shareText={invite.clipboard}
                onShareAction={() => {
                  void recordEventTouch(event.id, "share", event.city);
                  captureShare("story");
                }}
              />
              {shareFeedback && (
                <p role={shareFeedback.kind === "error" ? "alert" : "status"}>
                  {shareFeedback.message}
                </p>
              )}
            </div>

            <PersonalCreditRequest eventId={event.id} />
          </aside>
        </div>

        <RelatedEventsStrip
          events={relatedSelection.events}
          city={event.city}
          hasStrictWindowEvents={relatedSelection.hasStrictWindowEvents}
        />
      </div>

      {posterOpen && (
        <div
          className="event-page__lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="Event poster"
          onClick={() => setPosterOpen(false)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setPosterOpen(false);
            // One control sits inside, so Tab stays on it.
            else if (e.key === "Tab") {
              e.preventDefault();
              posterCloseRef.current?.focus();
            }
          }}
        >
          <div className="event-page__lightbox-card" onClick={(e) => e.stopPropagation()}>
            <div className="event-page__lightbox-bar">
              <span className="event-page__aside-label">Event poster</span>
              <button
                type="button"
                className="event-page__lightbox-close"
                aria-label="Close poster"
                ref={posterCloseRef}
                onClick={() => setPosterOpen(false)}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <img
              className="event-page__lightbox-img"
              src={flyerPager.url}
              alt={`${event.title} poster`}
            />
          </div>
        </div>
      )}
    </div>
  );
}
