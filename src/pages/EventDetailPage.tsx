import { useEffect, useId, useMemo, useRef, useState } from "react";
import { posthog } from "../shared/analytics/posthog";
import { useQuery } from "@tanstack/react-query";
import {
  CalendarDays,
  CalendarPlus,
  Clock3,
  ExternalLink,
  LinkIcon,
  MapPin,
  MessageCircle,
  Share2,
  Users,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { RelatedEventsStrip } from "../features/events/components/RelatedEventsStrip";
import {
  fetchApprovedEventById,
  fetchApprovedEvents,
  recordEventTouch,
} from "../features/events/api/eventsRepo";
import InstagramStoryShare from "../features/events/components/InstagramStoryShare";
import VenueMapCard from "../features/events/components/VenueMapCard";
import { useEventViewTouch } from "../features/events/hooks/useEventViewTouch";
import { databaseEventToScheduleX } from "../features/events/model/convert";
import { selectRelatedEvents } from "../features/events/model/relatedEvents";
import { EVENT_TYPE_LABELS, getEventTypes } from "../features/events/model/types";
import EventEntityLinks from "../features/events/components/EventEntityLinks";
import EventLineup from "../features/events/components/EventLineup";
import PersonalCreditRequest from "../features/events/components/PersonalCreditRequest";
import { entityHref } from "../features/entities/model";
import { useActiveMetros, useMetroName } from "../features/metros/hooks/useMetros";
import { neighborhoodLabel } from "../features/metros/model/neighborhood";
import {
  buildEventInvite,
  buildPublicEventUrl,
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
import { canonicalUrl, generateEventStructuredData, injectStructuredData } from "../utils/seo";

import "./EventDetailPage.css";

function formatDate(start: string): string {
  const [date] = start.split(" ");
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
}

function formatTime(start: string): string {
  const [, time = "00:00"] = start.split(" ");
  const [hour, minute] = time.split(":").map(Number);
  return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(
    new Date(2000, 0, 1, hour, minute)
  );
}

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

export default function EventDetailPage() {
  const metroName = useMetroName();
  const { activeMetros } = useActiveMetros();
  const { id } = useParams<{ id: string }>();
  const {
    data: event,
    isLoading,
    error,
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

  useEventViewTouch(event?.id ?? null, event?.city, event?.public_entities?.organizer?.id);

  // The UUID and slug forms of a night both canonicalise to the one sitemap URL.
  const canonicalPath = event ? eventPublicPath(event) : null;
  useDocumentMeta({
    title: event?.title ?? (!isLoading && !error ? "Event not found" : "Dance event"),
    description:
      event?.description ??
      "Find salsa, bachata, and Latin dance events by city on Salsa Segura.",
    canonical: canonicalPath ? canonicalUrl(canonicalPath) : undefined,
    image: event?.image_url ?? event?.poster_image_url,
    robots: canonicalPath ? "index, follow" : "noindex, follow",
  });

  useEffect(() => {
    if (!event) return;
    injectStructuredData(generateEventStructuredData(event), "event-detail-data");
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

  const focusTab = (index: number) => {
    const tabs: Array<"about" | "album"> = ["about", "album"];
    const next = ((index % tabs.length) + tabs.length) % tabs.length;
    tabRefs.current[next]?.focus();
    setTab(tabs[next]);
  };
  const [copied, setCopied] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<{
    kind: "status" | "error";
    message: string;
  } | null>(null);

  if (isLoading) return <EventPageStatus>Loading event…</EventPageStatus>;
  if (error) {
    return (
      <EventPageStatus tone="alert">
        We couldn&apos;t load this event. Please try again.
      </EventPageStatus>
    );
  }
  if (!event || !scheduleEvent) return <NotFoundPage />;

  // The metro landing is indexed only while the city has approved upcoming
  // events, so link it only for a metro that is actually published.
  const metroLandingHref = activeMetros.some((metro) => metro.slug === event.city)
    ? `/events/${event.city}`
    : null;

  const relatedSelection = relatedEventsQuery.data
    ? selectRelatedEvents(event, relatedEventsQuery.data)
    : { events: [], hasStrictWindowEvents: false };

  const mapHref = mapsUrl(scheduleEvent);
  const styles = event.taxonomy_terms.filter((term) => term.category === "dance_style");
  const attributes = event.taxonomy_terms.filter((term) => term.category === "event_attribute");
  const neighborhood = neighborhoodLabel(event.neighborhood);
  const price =
    event.price_type === "free"
      ? "Free"
      : event.price_type === "paid" && event.price_amount != null
        ? `$${event.price_amount}`
        : null;
  const { weekday, day, month } = chipParts(scheduleEvent.start);
  const shareUrl = buildPublicEventUrl(event.slug || event.id);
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
    value = shareUrl,
    successMessage = "Event link copied.",
    failureMessage = "Could not copy event link.",
    track = true
  ) => {
    if (track) void recordEventTouch(event.id, "share", event.city);
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(value);
      if (value === shareUrl) setCopied(true);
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
      <div
        className="event-page__cover"
        {...(flyerPager.count > 1 && {
          role: "group",
          "aria-roledescription": "carousel",
          "aria-label": "Event cover",
          tabIndex: 0,
          onKeyDown: flyerPager.onKeyDown,
        })}
      >
        <img
          className="event-page__cover-img"
          src={flyerPager.url}
          alt=""
          loading="eager"
          fetchPriority="high"
          width={400}
          height={500}
          onError={flyerPager.onImageError}
        />
        <div className="event-page__cover-art" />
        <div className="event-page__cover-bar">
          <Link to="/calendar" className="event-page__back">
            ← The calendar
          </Link>
        </div>
        {flyerPager.count > 1 && (
          <div className="event-page__cover-flyers">
            <FlyerPagerControls pager={flyerPager} />
          </div>
        )}
        <div className="event-page__cover-body" role="group" aria-label="Event facts">
          <div className="event-page__chips">
            {getEventTypes(event).map((type) => (
              <span key={type} className="event-page__badge">
                {EVENT_TYPE_LABELS[type]}
              </span>
            ))}
            {attributes.map((term) => (
              <Link key={term.id} to={`/styles/${encodeURIComponent(term.slug)}`} className="event-page__badge event-page__badge--warn">{term.name}</Link>
            ))}
          </div>
          <h1 className="event-page__title">{event.title}</h1>
          <div className="event-page__facts">
            <span>
              <Clock3 size={16} aria-hidden="true" /> {formatDate(scheduleEvent.start)} ·{" "}
              {formatTime(scheduleEvent.start)}
            </span>
            {event.location && (
              <span>
                <MapPin size={16} aria-hidden="true" />{" "}
                {event.public_entities?.venue
                  ? <Link to={entityHref(event.public_entities.venue)}>{event.public_entities.venue.name}</Link>
                  : event.location}
              </span>
            )}
            {neighborhood && <span>{neighborhood}</span>}
            {price !== null && <span>{price}</span>}
            {metroLandingHref && (
              <span>
                <CalendarDays size={16} aria-hidden="true" />{" "}
                <Link to={metroLandingHref}>{metroName(event.city)} events</Link>
              </span>
            )}
            {event.host && (
              <span>
                <Users size={16} aria-hidden="true" />{" "}
                {event.public_entities?.organizer
                  ? <Link to={entityHref(event.public_entities.organizer)}>{event.public_entities.organizer.name}</Link>
                  : event.host}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="event-page__body">
        <div className="event-page__strip">
          <div className="event-page__datechip">
            <span className="event-page__datechip-weekday">{weekday}</span>
            <span className="event-page__datechip-day">{day}</span>
            <span className="event-page__datechip-month">{month}</span>
          </div>
          <div className="event-page__strip-body">
            {event.address && <div className="event-page__muted">{event.address}</div>}
          </div>
          <div className="event-page__strip-actions">
            {event.artist_id && event.rsvp_enabled ? (
              <ButtonLink to={`/events/${event.id}/rsvp`}>RSVP on Salsa Segura</ButtonLink>
            ) : event.rsvp_link && (
              <ButtonLink
                href={event.rsvp_link}
                external
                onClick={() => {
                  void recordEventTouch(event.id, event.price_type === "paid" ? "ticket_click" : "rsvp_click", event.city);
                  posthog.capture("event_rsvp_clicked", {
                    ...eventProperties,
                    attendance_type: event.price_type === "paid" ? "ticket" : "rsvp",
                  });
                }}
              >
                RSVP <ExternalLink size={15} aria-hidden="true" />
              </ButtonLink>
            )}
            <Button variant="ghost" onClick={() => {
              downloadIcs(scheduleEvent);
              posthog.capture("event_calendar_downloaded", eventProperties);
            }}>
              <CalendarPlus size={16} aria-hidden="true" /> Add to calendar
            </Button>
          </div>
        </div>
        <EventEntityLinks entities={event.public_entities} />
        <EventLineup eventId={event.id} />
        <PersonalCreditRequest eventId={event.id} />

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
              if (e.key === "ArrowRight") {
                e.preventDefault();
                focusTab(0);
              } else if (e.key === "ArrowLeft") {
                e.preventDefault();
                focusTab(0);
              } else if (e.key === "Home") {
                e.preventDefault();
                focusTab(0);
              } else if (e.key === "End") {
                e.preventDefault();
                focusTab(1);
              }
            }}
          >
            Photo album
            {event.gallery?.length ? (
              <span className="event-page__tab-count">{event.gallery.length}</span>
            ) : null}
          </button>
        </nav>

        {tab === "about" ? (
          <div
            id={aboutPanelId}
            role="tabpanel"
            aria-labelledby={aboutTabId}
            className="event-page__columns"
          >
            <div className="event-page__main">
              <section>
                <h2 className="event-page__h2">About the night</h2>
                {event.description && <p className="event-page__desc">{event.description}</p>}
                {styles.length > 0 && (
                  <div className="event-page__chips event-page__styles">
                    {styles.map((term) => (
                      <Link to={`/styles/${encodeURIComponent(term.slug)}`} className="event-page__badge event-page__badge--chip" key={term.id}>
                        {term.name}
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            </div>

            <aside className="event-page__aside">
              {event.host && (
                <div className="event-page__card event-page__hostcard">
                  <div className="event-page__aside-label">Hosted by</div>
                  <div className="event-page__host">
                    <span className="event-page__avatar event-page__host-avatar">
                      {event.host.charAt(0)}
                    </span>
                    {event.public_entities?.organizer
                      ? <Link className="event-page__host-name" to={entityHref(event.public_entities.organizer)}>{event.public_entities.organizer.name}</Link>
                      : <span className="event-page__host-name">{event.host}</span>}
                  </div>
                </div>
              )}

              <VenueMapCard
                venueName={event.location}
                streetAddress={event.address}
                cityLabel={metroName(event.city)}
                directionsHref={mapHref}
                venuePageHref={event.public_entities?.venue ? entityHref(event.public_entities.venue) : undefined}
                cityPageHref={event.public_entities?.city ? entityHref(event.public_entities.city) : undefined}
              />

              <div className="event-page__card">
                <div className="event-page__aside-label">Share this night</div>
                <div className="event-page__share">
                  <Button variant="ghost" size="compact" onClick={() => void handleCopyLink()}>
                    <LinkIcon size={14} aria-hidden="true" /> {copied ? "Copied" : "Copy link"}
                  </Button>
                  <Button variant="ghost" size="compact" onClick={handleShare}>
                    <Share2 size={14} aria-hidden="true" /> Invite a friend
                  </Button>
                  <ButtonLink href={whatsappHref} external variant="ghost" size="compact" onClick={() => {
                    void recordEventTouch(event.id, "share", event.city);
                    captureShare("whatsapp");
                  }}>
                    <MessageCircle size={14} aria-hidden="true" /> WhatsApp
                  </ButtonLink>
                </div>
                <InstagramStoryShare
                  event={scheduleEvent}
                  flyerUrl={event.image_url}
                  cachedFlyerUrl={event.poster_image_url ?? null}
                  shareUrl={shareUrl}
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
            </aside>
          </div>
        ) : (
          <section
            id={albumPanelId}
            role="tabpanel"
            aria-labelledby={albumTabId}
            className="event-page__album"
          >
            <div className="event-page__album-head">
              <h2 className="event-page__album-title">Photo album</h2>
            </div>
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
              <p className="event-page__muted">No photos yet.</p>
            )}
          </section>
        )}

        <RelatedEventsStrip
          events={relatedSelection.events}
          city={event.city}
          hasStrictWindowEvents={relatedSelection.hasStrictWindowEvents}
        />
      </div>
    </div>
  );
}
