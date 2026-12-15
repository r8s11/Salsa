// Purpose: Display the home page event feed — a featured event plus a
// filterable grid of additional upcoming events.
import { useEffect, useMemo, useRef, useState } from "react";
import Button from "../../../components/ui/Button";
import ButtonLink from "../../../components/ui/ButtonLink";
import { useEvents } from "../hooks/useEvent";
import { useNewYorkToday } from "../hooks/useNewYorkToday";
import { nightOf } from "../model/night";
import { featuredEventOf } from "../model/featured";
import { useCity } from "../../../contexts/useCity";
import { useMetroName } from "../../metros/hooks/useMetros";
import MetroExplorer from "../../metros/components/MetroExplorer";
import MetroSuggestions from "../../metros/components/MetroSuggestions";
import EventCard from "./EventCard";
import FeaturedEventCard from "./FeaturedEventCard";
import EventModal from "./event-modal/EventModal";
import EventCompare from "./EventCompare";
import { addToComparison, removeFromComparison } from "../model/eventComparison";
import { filterEventsByType, TypeFilter } from "../../../utils/filterEvents";
import { EVENT_TYPES, EVENT_TYPE_LABELS, type ScheduleXEvent } from "../model/types";
import "./Events.css";

const FILTER_OPTIONS: { value: TypeFilter; label: string }[] = [
  { value: "all", label: "All" },
  ...EVENT_TYPES.map((type) => ({ value: type, label: EVENT_TYPE_LABELS[type] })),
];

function Events() {
  const {
    city,
    source,
    calendarPath = "/calendar",
    activeMetros,
    activeMetrosLoading,
    activeMetrosLoadFailed,
    activeMetrosFetching,
    refetchActiveMetros,
  } = useCity();
  const { events: allEvents, loading, fetching, error, loadFailed, refetch } = useEvents();
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [selectedEvent, setSelectedEvent] = useState<ScheduleXEvent | null>(null);
  // Up to three events compared side by side (session 354); the list stays.
  const [compareEvents, setCompareEvents] = useState<ScheduleXEvent[]>([]);
  const toggleCompare = (event: ScheduleXEvent) =>
    setCompareEvents((current) =>
      current.some((entry) => String(entry.id) === String(event.id))
        ? removeFromComparison(current, event.id)
        : addToComparison(current, event)
    );
  const metroName = useMetroName();
  const cityLabel = city ? metroName(city) : "";
  const today = useNewYorkToday();

  // The raw driver message is for us, not for dancers: log it, never render it.
  useEffect(() => {
    if (error) console.warn(`Events feed failed to load (${city}):`, error);
  }, [error, city]);

  // Retry disables its button while the request runs, which drops keyboard
  // focus to <body>. When the retry settles and the error is still showing,
  // hand focus back so a keyboard user can try again from where they were.
  const retryButtonRef = useRef<HTMLButtonElement>(null);
  const retryPending = useRef(false);
  useEffect(() => {
    if (fetching || !retryPending.current) return;
    retryPending.current = false;
    retryButtonRef.current?.focus();
  }, [fetching]);
  const metroRetryButtonRef = useRef<HTMLButtonElement>(null);
  const metroRetryPending = useRef(false);
  const discoveryHeadingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (activeMetrosFetching || !metroRetryPending.current) return;
    metroRetryPending.current = false;
    if (activeMetrosLoadFailed) metroRetryButtonRef.current?.focus();
    else discoveryHeadingRef.current?.focus();
  }, [activeMetrosFetching, activeMetrosLoadFailed]);
  const retryMetros = () => {
    metroRetryPending.current = true;
    void refetchActiveMetros();
  };

  const retry = () => {
    retryPending.current = true;
    void refetch();
  };

  const upcomingEvents = useMemo(() => {
    const now = new Date();
    return allEvents
      .filter((event) => new Date(event.start.replace(" ", "T")) >= now)
      .sort(
        (a, b) =>
          new Date(a.start.replace(" ", "T")).getTime() -
          new Date(b.start.replace(" ", "T")).getTime()
      );
  }, [allEvents]);

  // An admin-featured event wins the spotlight; otherwise it is the next event.
  const featuredEvent = featuredEventOf(upcomingEvents) ?? null;
  const featuredNight = featuredEvent ? nightOf(featuredEvent.start, today) : null;
  // A featured pick can sit after other nights, so "Next up" is said only of
  // the true next event, and "nothing tonight" only when the whole feed agrees.
  const featuredIsNext = featuredEvent === upcomingEvents[0];
  const quietToday = upcomingEvents.length > 0 && nightOf(upcomingEvents[0].start, today).kind === "later";
  const FeaturedLabel = quietToday ? "p" : "h2";
  // useCity already ranks active metros (by distance when the visitor shared
  // their area, by inventory otherwise); the city on screen is left out.
  const nearestActive = useMemo(
    () => activeMetros.filter((metro) => metro.slug !== city).slice(0, 3),
    [activeMetros, city]
  );
  const feedSource = useMemo(
    () => upcomingEvents.filter((event) => event !== featuredEvent),
    [upcomingEvents, featuredEvent]
  );
  const feedEvents = useMemo(
    () => filterEventsByType(feedSource, typeFilter).slice(0, 6),
    [feedSource, typeFilter]
  );
  const activeFilterLabel =
    FILTER_OPTIONS.find((o) => o.value === typeFilter)?.label.toLowerCase() ?? "";
  if (!city && activeMetrosLoadFailed) {
    return (
      <section id="events" className="events">
        <div className="container">
          <div className="no-events no-events--all no-events--area" role="alert">
            <div>
              <h2 ref={discoveryHeadingRef} tabIndex={-1} className="no-events__title">
                We couldn&apos;t check for dance events.
              </h2>
              <p>City listings didn&apos;t come through. Try again to check what&apos;s happening near you.</p>
            </div>
            <div className="no-events__actions">
              <Button
                ref={metroRetryButtonRef}
                variant="primary"
                loading={activeMetrosFetching}
                loadingLabel="Checking cities…"
                onClick={retryMetros}
              >
                Try again
              </Button>
            </div>
          </div>
        </div>
      </section>
    );
  }
  if (!city && activeMetrosLoading) {
    return (
      <section id="events" className="events">
        <div className="container">
          <div className="no-events no-events--all no-events--area" role="status">
            <p>Checking for cities with upcoming events…</p>
          </div>
        </div>
      </section>
    );
  }


  if (loading && !loadFailed) {
    return (
      <section id="events" className="events">
        <div className="container">
          <div className="events-feed-header">
            <h2 ref={discoveryHeadingRef} tabIndex={-1} className="events-feed-title">Upcoming on the floor</h2>
          </div>
          <div className="events-grid events-skeleton" aria-live="polite" aria-busy="true">
            {[1, 2, 3].map((i) => (
              <div key={i} className="event-card skeleton" aria-hidden />
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (loadFailed) {
    return (
      <section id="events" className="events">
        <div className="container">
          <div className="events-feed-header">
            <h2 ref={discoveryHeadingRef} tabIndex={-1} className="events-feed-title">Upcoming on the floor</h2>
          </div>
          <div className="no-events no-events--all" role="alert">
            <div>
              <h3>We couldn&apos;t load {cityLabel}&apos;s listings.</h3>
              <p>The events didn&apos;t come through this time. Try again, or open the full calendar.</p>
            </div>
            <div className="no-events__actions">
              <Button
                ref={retryButtonRef}
                variant="primary"
                loading={fetching}
                loadingLabel="Trying again…"
                onClick={retry}
              >
                Try again
              </Button>
              <ButtonLink to={calendarPath} variant="secondary">
                Full calendar
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // No metro to show: the visitor's area has no active metro nearby, or no
  // metro has upcoming events at all. Never an empty homepage — say so and
  // hand them the closest cities that do have a floor.
  if (!city) {
    const noneAnywhere = activeMetros.length === 0;
    return (
      <section id="events" className="events">
        <div className="container">
          <div className="no-events no-events--all no-events--area" role="status">
            <div>
              <h2 ref={discoveryHeadingRef} tabIndex={-1} id="events-area-heading" className="no-events__title">
                {noneAnywhere
                  ? "No upcoming Salsa Segura events yet."
                  : source === "none-nearby"
                    ? "No Salsa Segura events near you yet."
                    : "Choose a city to see its events."}
              </h2>
              <p>
                We&apos;re growing city by city.{" "}
                {noneAnywhere
                  ? "Submit an event happening near you."
                  : "Explore events in other cities or submit an event happening near you."}
              </p>
            </div>
            {!noneAnywhere && <MetroSuggestions labelledBy="events-area-heading" />}
            <div className="no-events__actions">
              {!noneAnywhere && <MetroExplorer label="Explore other cities" />}
              <ButtonLink to="/submit" variant="primary">
                Submit an event
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <>
      <section id="events" className="events">
        <div className="container">
          {featuredEvent && featuredNight && (
            <div className="events-featured-wrap">
              {featuredNight.kind === "later" ? (
                <>
                  {quietToday && (
                    <h2 className="events-featured-quiet">Nothing on the floor tonight in {cityLabel}.</h2>
                  )}
                  <FeaturedLabel className="events-eyebrow">
                    {featuredIsNext ? "Next up" : "Featured"} ·{" "}
                    <time dateTime={featuredNight.date}>{featuredNight.label}</time>
                  </FeaturedLabel>
                </>
              ) : (
                <h2 className="events-eyebrow">
                  {featuredNight.kind === "tonight" ? "Featured Tonight" : "Featured Today"}
                </h2>
              )}
              <FeaturedEventCard event={featuredEvent} onSelect={setSelectedEvent} />
            </div>
          )}

          <div className="events-feed-header">
            <h2 ref={discoveryHeadingRef} tabIndex={-1} className="events-feed-title">Upcoming on the floor</h2>
            <div className="feed-filters" role="group" aria-label="Filter by event type">
              {FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  className={`feed-filter ${typeFilter === opt.value ? "feed-filter-active" : ""}`}
                  aria-pressed={typeFilter === opt.value}
                  onClick={() => setTypeFilter(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <EventCompare
            events={compareEvents}
            onRemove={(id) => setCompareEvents((current) => removeFromComparison(current, id))}
            onOpen={setSelectedEvent}
            onClear={() => setCompareEvents([])}
          />

          {upcomingEvents.length === 0 ? (
            <div className="no-events no-events--all no-events--area" role="status">
              <div>
                {/*
                  "No events listed" is what the public can know. A pending
                  submission is visible only to its submitter and moderators,
                  so this page never says nobody has submitted anything: that
                  would be a moderation-state claim it cannot make.
                */}
                <h3 id="events-empty-heading">No {cityLabel} events listed yet.</h3>
                <p>
                  {cityLabel} is a real Salsa Segura city; it just has nothing approved and
                  upcoming right now. If something was submitted recently, it appears here once
                  the Salsa Segura team reviews it.
                </p>
                <p>
                  Help {cityLabel} fill up: submit an event, and ask the schools, studios and
                  venues you know to list themselves too.
                </p>
                {nearestActive.length > 0 && (
                  <p className="no-events__nearby">
                    The closest Salsa Segura cities with upcoming events are listed below; picking
                    one switches the page to it.
                  </p>
                )}
              </div>
              <MetroSuggestions labelledBy="events-empty-heading" />
              <div className="no-events__actions">
                <MetroExplorer label="Explore other cities" />
                <ButtonLink to="/submit" variant="primary">
                  Submit an event
                </ButtonLink>
                <ButtonLink to="/contact" variant="secondary">
                  Suggest a school or venue
                </ButtonLink>
              </div>
            </div>
          ) : feedEvents.length > 0 ? (
            <div className={`events-grid${feedEvents.length < 3 ? " events-grid--thin" : ""}`}>
              {feedEvents.map((event) => (
                <EventCard
                  key={event.id}
                  event={event}
                  onSelect={setSelectedEvent}
                  comparing={compareEvents.some((entry) => String(entry.id) === String(event.id))}
                  onToggleCompare={toggleCompare}
                />
              ))}
            </div>
          ) : (
            <div className="no-events">
              <p>
                {typeFilter === "all"
                  ? `The featured event is the only event coming up in ${cityLabel}.`
                  : `No more ${activeFilterLabel} events in this list. Try another event type.`}
              </p>
            </div>
          )}

          {upcomingEvents.length > 0 && (
            <div className="events-footer">
              <ButtonLink to={calendarPath} variant="secondary">
                Full calendar
              </ButtonLink>
            </div>
          )}
        </div>
      </section>
      <EventModal event={selectedEvent} onClose={() => setSelectedEvent(null)} />
    </>
  );
}

export default Events;
