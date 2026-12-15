import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCalendarApp, ScheduleXCalendar } from "@schedule-x/react";
import {
  createViewDay,
  createViewWeek,
  createViewMonthGrid,
  createViewMonthAgenda,
  createViewList,
} from "@schedule-x/calendar";
import { createEventsServicePlugin } from "@schedule-x/events-service";
import { createCalendarControlsPlugin } from "@schedule-x/calendar-controls";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import "temporal-polyfill/global";
import "./Calendar.css";
import "./Calendar.responsive.css";
import "@schedule-x/theme-default/dist/index.css";
import { ScheduleXEvent, CALENDARS_CONFIG, EventType, EVENT_TYPES, EVENT_TYPE_LABELS } from "../../types/events";
import { filterEventsByPrice, filterEventsByType, PriceFilter, TypeFilter } from "../../utils/filterEvents";
import { resolveSeriesOccurrences } from "../../utils/series";
import { useQuery } from "@tanstack/react-query";
import { fetchPublicSchoolClasses } from "../workspaces/api/workspacesRepo";
import { schoolClassesToCalendarEvents } from "./model/schoolClasses";
import { timeZoneForDisplay } from "../../shared/utils/timezone";
import { useCity } from "../../contexts/useCity";
import { useActiveMetros, useMetroName } from "../metros/hooks/useMetros";
import EventModal from "../events/components/event-modal/EventModal";
import EventCard from "../events/components/EventCard";
import CalendarListView from "./components/CalendarListView";
import { EventManager, type CalendarView } from "../../components/ui/event-manager";
import RubberSegment from "../../components/ui/RubberSegment";
import CalendarSubmissionDialog from "./components/CalendarSubmissionDialog";
import { useEvents } from "../events/hooks/useEvent";
import {
  canonicalUrl,
  generateEventsListStructuredData,
  injectStructuredData,
} from "../../utils/seo";
import { useDocumentMeta } from "../../shared/seo/useDocumentMeta";
import { filterCombinationRobots } from "../../shared/seo/filterCombinationRobots";
import routeMeta from "../../shared/seo/routeMeta.json";
import { useEventDeepLink } from "./hooks/useEventDeepLink";
import { usePeriodTravel } from "./hooks/usePeriodTravel";
import CalendarStatus from "./components/CalendarStatus";
import CalendarSidebar from "./components/CalendarSidebar";
import {
  calendarPeriodRange,
  formatPeriodLabel,
  countEventsByType,
  availableDanceStyles,
  filterEventsByDanceStyle,
  countEventsInRange,
  eventCountLabel as formatEventCountLabel,
} from "./model/calendarSidebar";
import { clampEndToStartDay, monthGridEventHtml } from "./model/eventSpan";
import { sortCalendarEvents } from "./model/calendarEvents";
import {
  eventsInWindow,
  nextPopulatedDate,
  type CalendarWindow,
} from "./model/calendarWindow";

const TYPE_OPTIONS: { value: TypeFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "live-music", label: "Live bands & concerts" },
  ...EVENT_TYPES.map((type) => ({ value: type, label: EVENT_TYPE_LABELS[type] })),
];

// The compact list/cards switch (Schedule-X list view + toolbar) and the
// desktop filter sidebar are separate breakpoints: between them (tablet
// widths) the calendar grid still needs its full width, so filtering stays
// in the compact toolbar instead of a stacked full-width sidebar.
const COMPACT_QUERY =
  "(max-width: 768px), (max-width: 1023px) and (max-height: 500px) and (pointer: coarse)";
const SIDEBAR_QUERY = "(min-width: 1024px)";

type CalendarOccurrence = ScheduleXEvent & { sourceEventId?: ScheduleXEvent["id"] };

// Case- and accent-insensitive: "salon" finds "Salón", "música" finds "Musica".
function foldForSearch(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase();
}

export default function Calendar() {
  const { activeMetros } = useActiveMetros();
  const [initialCompact] = useState(() => window.matchMedia(COMPACT_QUERY).matches);
  const [hasSidebar, setHasSidebar] = useState(() => window.matchMedia(SIDEBAR_QUERY).matches);
  const pageRef = useRef<HTMLDivElement>(null);
  const [selectedEvent, setSelectedEvent] = useState<ScheduleXEvent | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedType = searchParams.get("type");
  const selectedType = TYPE_OPTIONS.find(({ value }) => value === requestedType);
  const typeFilter = selectedType?.value ?? "all";
  const setTypeFilter = (next: TypeFilter) => setSearchParams((params) => {
    const updated = new URLSearchParams(params);
    if (next === "all") updated.delete("type");
    else updated.set("type", next);
    return updated;
  });
  // "/calendar?window=tonight|weekend" is a stable, shareable view. The value is
  // read from the URL, so back/forward and pasted links both work.
  const requestedWindow = searchParams.get("window");
  const windowFilter: CalendarWindow | null =
    requestedWindow === "tonight" || requestedWindow === "weekend" ? requestedWindow : null;
  const setWindowFilter = (next: CalendarWindow | null) =>
    setSearchParams((params) => {
      const updated = new URLSearchParams(params);
      if (next) updated.set("window", next);
      else updated.delete("window");
      return updated;
    });
  // Style and price live in the URL beside type/window, so a shared link opens
  // the same discovery view (session 372). Only public filter choices travel;
  // no identity, notes or coordination state is ever written.
  const styleFilter = searchParams.get("style") ?? "all";
  const priceFilter: PriceFilter = searchParams.get("price") === "free" ? "free" : "all";
  const setFilterParam = (key: "style" | "price", next: string | null) =>
    setSearchParams((params) => {
      const updated = new URLSearchParams(params);
      if (next && next !== "all") updated.set(key, next);
      else updated.delete(key);
      return updated;
    });
  const setStyleFilter = (next: string) => setFilterParam("style", next);
  const setPriceFilter = (next: PriceFilter) => setFilterParam("price", next);
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get("q") ?? "");
  const [submissionOpen, setSubmissionOpen] = useState(false);
  const [isCompact, setIsCompact] = useState(initialCompact);
  const [activeView, setActiveView] = useState<CalendarView>(
    typeFilter === "live-music" ? "cards" : initialCompact ? "list" : "month-grid"
  );
  const [visibleDate, setVisibleDate] = useState<Temporal.PlainDate>(() => {
    // Deep links (e.g. the homepage week answer) open on their week.
    const week = searchParams.get("week");
    if (week) {
      try {
        return Temporal.PlainDate.from(week);
      } catch {
        // Malformed week keeps the current week.
      }
    }
    return Temporal.Now.plainDateISO();
  });
  const navigate = useNavigate();
  const { city, setCity } = useCity();
  const {
    events: eventList,
    loading,
    fetching,
    error,
    loadFailed,
    refetch,
  } = useEvents();
  const { data: schoolClasses = [] } = useQuery({
    queryKey: ["public-school-classes", city],
    queryFn: () => fetchPublicSchoolClasses(city!),
    enabled: city !== null,
  });
  const metroName = useMetroName();

  // The raw driver message is for us, not for dancers: log it, never render it.
  useEffect(() => {
    if (error) console.warn(`Calendar feed failed to load (${city}):`, error);
  }, [error, city]);

  useEffect(() => {
    document.body.classList.add("calendar-page-open");
    return () => document.body.classList.remove("calendar-page-open");
  }, []);
  const eventListRef = useRef<CalendarOccurrence[]>(eventList);
  const [eventsService] = useState(() => createEventsServicePlugin());
  const [calendarControls] = useState(() => createCalendarControlsPlugin());
  const filteredEvents = useMemo(() => {
    const query = foldForSearch(searchQuery.trim());
    return filterEventsByPrice(
      filterEventsByDanceStyle(filterEventsByType(eventList, typeFilter), styleFilter),
      priceFilter,
    ).filter(
      (event) =>
        !query ||
        [event.title, event.location, event.description, ...(event.danceStyles ?? [])].some(
          (value) => value && foldForSearch(value).includes(query)
        )
    );
  }, [eventList, typeFilter, styleFilter, priceFilter, searchQuery]);

  const schoolClassEvents = useMemo<CalendarOccurrence[]>(() => {
    if (priceFilter === "free" || typeFilter === "live-music") return [];
    const query = foldForSearch(searchQuery.trim());
    return schoolClassesToCalendarEvents(schoolClasses, Temporal.Now.plainDateISO()).filter(
      (event) =>
        !query ||
        [event.title, event.location].some(
          (value) => value && foldForSearch(value).includes(query)
        )
    );
  }, [schoolClasses, priceFilter, searchQuery, typeFilter]);
  const expandedEvents = useMemo(() => {
    const now = Temporal.Now.instant();
    const cutoff = now.add({ hours: 12 * 7 * 24 });
    const expanded: CalendarOccurrence[] = [...schoolClassEvents];

    for (const event of filteredEvents) {
      expanded.push(event);

      if (event.recurrence !== "weekly") continue;

      const originalStart = Temporal.PlainDateTime.from(event.start.replace(" ", "T"));
      const originalEnd = Temporal.PlainDateTime.from(event.end.replace(" ", "T"));
      const durationMinutes = originalEnd.since(originalStart).total({ unit: "minutes" });
      const zone = timeZoneForDisplay({ event: event.timeZone, metro: event.city });
      // Exceptions (a skipped or moved week) are applied here, so the calendar
      // shows what the series actually runs, not just its base pattern.
      const upcomingDates = resolveSeriesOccurrences(event.start, zone, 12, "weekly", {
        exceptions: event.seriesExceptions,
      }).map((occurrence) => occurrence.local);

      for (const [index, futureDate] of upcomingDates.entries()) {
        const futureInstant = futureDate.toZonedDateTime(zone).toInstant();
        if (Temporal.Instant.compare(futureInstant, cutoff) > 0) break;

        const endDate = futureDate.add({ minutes: Math.round(durationMinutes) });

        expanded.push({
          ...event,
          // Never a ":" in an id: Schedule-X rejects it. The index is stable
          // within this projection and the source id is kept for selection.
          id: `${event.id}-w${index + 1}`,
          sourceEventId: event.id,
          timeZone: zone,
          start: futureDate.toString().replace("T", " "),
          end: endDate.toString().replace("T", " "),
        });
      }
    }

    return expanded;
  }, [filteredEvents, schoolClassEvents]);
  const sortedEvents = useMemo(() => sortCalendarEvents(expandedEvents), [expandedEvents]);
  // "Today" is the display day (the same zone Schedule-X renders in), so the
  // window boundary agrees with the dates a visitor sees.
  const today = useMemo(
    () => Temporal.Now.plainDateISO(timeZoneForDisplay({ metro: city })),
    [city]
  );
  const windowEvents = useMemo(
    () => (windowFilter ? eventsInWindow(expandedEvents, windowFilter, today) : sortedEvents),
    [windowFilter, expandedEvents, sortedEvents, today]
  );
  const nextDate = windowFilter && windowEvents.length === 0
    ? nextPopulatedDate(expandedEvents, windowFilter, today)
    : null;

  useEffect(() => {
    eventListRef.current = expandedEvents;
  }, [expandedEvents]);

  const openOccurrence = useCallback(
    (event: CalendarOccurrence) => {
      if (event.schoolSlug) {
        navigate(`/s/${event.schoolSlug}`);
        return;
      }
      setSelectedEvent({ ...event, id: event.sourceEventId ?? event.id });
    },
    [navigate]
  );

  const calendar = useCalendarApp({
    views: [
      createViewDay(),
      createViewWeek(),
      createViewMonthGrid(),
      createViewMonthAgenda(),
      createViewList(),
    ],
    defaultView: initialCompact ? "list" : "month-grid",
    events: [],
    calendars: CALENDARS_CONFIG,
    plugins: [eventsService, calendarControls],
    selectedDate: Temporal.Now.plainDateISO(),
    isDark: true,
    locale: "en-US",
    timezone: "America/New_York",
    theme: "shadcn",
    firstDayOfWeek: 1,
    // Period travel is owned by usePeriodTravel: Schedule-X's own slide also
    // fires on view switches (same date) and ignores reduced motion.
    skipAnimations: true,
    callbacks: {
      onEventClick(calendarEvent) {
        const fullEvent = eventListRef.current.find(
          (item) => String(item.id) === String(calendarEvent.id)
        );
        if (fullEvent) openOccurrence(fullEvent);
      },
    },
  });

  useEffect(() => {
    const mediaQuery = window.matchMedia(COMPACT_QUERY);
    const handleChange = (event: MediaQueryListEvent) => {
      const nextView: CalendarView = event.matches ? "list" : "month-grid";
      setIsCompact(event.matches);
      setActiveView(nextView);
      calendarControls.setView(nextView);
    };

    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, [calendarControls]);

  useEffect(() => {
    const mediaQuery = window.matchMedia(SIDEBAR_QUERY);
    const handleChange = (event: MediaQueryListEvent) => setHasSidebar(event.matches);
    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    eventsService.set(
      expandedEvents.map((event) => {
        const zone = timeZoneForDisplay({ event: event.timeZone });
        const start = Temporal.PlainDateTime.from(event.start.replace(" ", "T"));
        const end = Temporal.PlainDateTime.from(event.end.replace(" ", "T"));
        const zonedStart = start.toZonedDateTime(zone);
        return {
          ...event,
          start: zonedStart,
          end: clampEndToStartDay(start, end).toZonedDateTime(zone),
          _customContent: { monthGrid: monthGridEventHtml(event.title, zonedStart) },
        };
      })
    );
  }, [eventsService, expandedEvents]);

  useEffect(() => {
    injectStructuredData(generateEventsListStructuredData(eventList), "events-list-data");
  }, [eventList]);

  const handleClosedModal = useCallback(() => {
    setSelectedEvent(null);
    if (searchParams.has("event")) {
      setSearchParams((current) => {
        const next = new URLSearchParams(current);
        next.delete("event");
        return next;
      }, { replace: true });
    }
  }, [setSearchParams, searchParams]);

  const navigatePeriod = (direction: -1 | 0 | 1) => {
    const next =
      direction === 0
        ? Temporal.Now.plainDateISO()
        : activeView === "week"
          ? visibleDate.add({ weeks: direction })
          : visibleDate.add({ months: direction });
    setVisibleDate(next);
    calendarControls.setDate(next);
  };

  const handleViewChange = (view: CalendarView) => {
    setActiveView(view);
    if (view !== "cards") {
      calendarControls.setView(view);
    }
  };

  // Filters live in the URL, so a crawler can reach them by stacking. Only one
  // named view stays indexable; the rest are noindex, follow (see
  // filterCombinationRobots).
  useDocumentMeta({
    ...routeMeta.calendar,
    canonical: canonicalUrl(routeMeta.calendar.path),
    robots: filterCombinationRobots(searchParams),
  });
  useEventDeepLink(eventList, setSelectedEvent);

  const cityLabel = city ? metroName(city) : null;
  const monthTitle = visibleDate.toLocaleString("en-US", { month: "long", year: "numeric" });
  // A failed background refresh keeps the last good feed on screen; only a
  // load with nothing to show blocks the calendar.
  const ready = !loading && !loadFailed;
  const isEmpty = ready && eventList.length === 0;
  const hasNoMatches = ready && eventList.length > 0 && filteredEvents.length === 0;
  const windowEmpty = ready && windowFilter !== null && windowEvents.length === 0;
  const showCalendar =
    ready &&
    expandedEvents.length > 0 &&
    activeView !== "cards" &&
    activeView !== "list";
  const showList = ready && expandedEvents.length > 0 && activeView === "list";
  const showCards = ready && expandedEvents.length > 0 && activeView === "cards";
  const periodRange = calendarPeriodRange(
    visibleDate,
    activeView === "cards" ? "month-grid" : activeView,
    today
  );
  const periodLabel = formatPeriodLabel(periodRange);
  const isFeedView = activeView === "list" || activeView === "cards";
  const periodTitle = isFeedView
    ? "Upcoming events"
    : activeView === "week" ? periodLabel : monthTitle;
  usePeriodTravel(pageRef, visibleDate, periodTitle);
  const eventsInStyleContext = filterEventsByDanceStyle(eventList, styleFilter);
  const typeCountsInStyleContext = countEventsByType(eventsInStyleContext);
  const sidebarTypeOptions = TYPE_OPTIONS.filter((option) => option.value !== "all" && option.value !== "live-music").map(
    (option) => ({
      value: option.value as EventType,
      label: option.label,
      count: typeCountsInStyleContext[option.value as EventType] ?? 0,
    })
  );
  const sidebarStyleOptions = availableDanceStyles(eventList);
  // A style in the URL that matches no available option is ignored, so an
  // invalid shared link behaves like no filter (session 372).
  const effectiveStyleFilter = sidebarStyleOptions.includes(styleFilter) ? styleFilter : "all";
  // A style in the URL that matches no available option is ignored, so an
  // invalid shared link behaves like no filter (session 372).
  const weekEventCount = countEventsInRange(expandedEvents, today, today.add({ days: 6 }));
  const sidebarEventCountLabel = formatEventCountLabel(weekEventCount);
  const FilterPanel = isCompact ? "details" : "div";
  const filterSummary = [
    typeFilter !== "all" && selectedType?.label,
    priceFilter === "free" && "Free",
    styleFilter !== "all" && styleFilter,
  ].filter(Boolean).join(" · ");
  // The empty state names exactly what is narrowing the feed, and each entry
  // can be undone alone (session 356). Nothing is removed without a click.
  const activeFilters = [
    windowFilter !== null && windowFilter,
    typeFilter !== "all" && (selectedType?.label ?? typeFilter),
    priceFilter === "free" && "Free",
    styleFilter !== "all" && styleFilter,
    searchQuery.trim() && `“${searchQuery.trim()}”`,
  ].filter((label): label is string => Boolean(label));
  const removeFilters = [
    windowFilter !== null && { label: String(windowFilter), remove: () => setWindowFilter(null) },
    typeFilter !== "all" && { label: selectedType?.label ?? typeFilter, remove: () => setTypeFilter("all") },
    priceFilter === "free" && { label: "Free", remove: () => setPriceFilter("all") },
    styleFilter !== "all" && { label: styleFilter, remove: () => setStyleFilter("all") },
    searchQuery.trim() && { label: `“${searchQuery.trim()}”`, remove: () => setSearchQuery("") },
  ].filter((action): action is { label: string; remove: () => void } => Boolean(action));

  return (
    <div className="calendar-page" ref={pageRef}>
      <header className="stage-header">
        <div className="stage-inner">
          <div className="stage-left">
            <h1 className="stage-title">
              Dance calendar<span className="calendar-title-dot">.</span>
            </h1>
            <p className="stage-accent">salsa &amp; bachata, <span lang="es">hasta la madrugada</span></p>
          </div>
          <div className="stage-controls">
            <RubberSegment
              className="pill-group calendar-city-switch"
              role="group"
              aria-label="City"
              items={activeMetros.map((metro) => metro.slug)}
              value={city ?? undefined}
              itemSelector=".pill"
              fitHeight
            >
              {activeMetros.map((option) => (
                <button
                  type="button"
                  key={option.slug}
                  className={`pill ${city === option.slug ? "pill-active-city" : ""}`}
                  aria-pressed={city === option.slug}
                  onClick={() => setCity(option.slug)}
                >
                  {option.name}
                </button>
              ))}
            </RubberSegment>
          </div>
        </div>
      </header>

      <div className="calendar-body">
        {hasSidebar && (
          <CalendarSidebar
            periodLabel={isFeedView ? "Upcoming events" : periodLabel}
            typeOptions={sidebarTypeOptions}
            totalCount={eventsInStyleContext.length}
            typeFilter={typeFilter}
            onTypeFilterChange={setTypeFilter}
            styleOptions={sidebarStyleOptions}
            styleFilter={effectiveStyleFilter}
            onStyleFilterChange={setStyleFilter}
            priceFilter={priceFilter}
            onPriceFilterChange={setPriceFilter}
            eventCountLabel={sidebarEventCountLabel}
          />
        )}
        <div className="calendar-content">
          <EventManager
            title={periodTitle}
            view={activeView}
            compact={isCompact}
            onViewChange={handleViewChange}
            onNavigate={navigatePeriod}
            onEventCreate={() => setSubmissionOpen(true)}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            filters={
              !hasSidebar && (
                <FilterPanel className="calendar-filter-panel">
                  {isCompact && (
                    <summary className="calendar-filter-toggle">
                      <SlidersHorizontal size={18} aria-hidden />
                      <span>Filters</span>
                      <span className="calendar-filter-context">
                        {filterSummary || "All events"}
                      </span>
                      <ChevronDown className="calendar-filter-chevron" size={16} aria-hidden />
                    </summary>
                  )}
                  <div
                    className="pill-group calendar-type-pills"
                    role="group"
                    aria-label="Filter by event type"
                  >
                    {TYPE_OPTIONS.map((option) => (
                      <button
                        type="button"
                        key={option.value}
                        className={`pill ${typeFilter === option.value ? "pill-active-type" : ""}`}
                        aria-pressed={typeFilter === option.value}
                        onClick={() => setTypeFilter(option.value)}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                  <div className="pill-group calendar-price-pills" role="group" aria-label="Filter by price">
                    <button
                      type="button"
                      className={`pill ${priceFilter === "all" ? "pill-active-type" : ""}`}
                      aria-pressed={priceFilter === "all"}
                      onClick={() => setPriceFilter("all")}
                    >
                      Every price
                    </button>
                    <button
                      type="button"
                      className={`pill ${priceFilter === "free" ? "pill-active-type" : ""}`}
                      aria-pressed={priceFilter === "free"}
                      onClick={() => setPriceFilter(priceFilter === "free" ? "all" : "free")}
                    >
                      Free
                    </button>
                  </div>
                  <label className="calendar-style-select">
                    Dance style
                    <select
                      value={styleFilter}
                      onChange={(event) => setStyleFilter(event.target.value)}
                    >
                      <option value="all">Every style</option>
                      {sidebarStyleOptions.map((style) => (
                        <option key={style} value={style}>
                          {style}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="pill-group calendar-window-pills" role="group" aria-label="Filter by date">
                    {([
                      ["tonight", "Tonight"],
                      ["weekend", "This weekend"],
                    ] as const).map(([value, label]) => (
                      <button
                        type="button"
                        key={value}
                        className={`pill ${windowFilter === value ? "pill-active-type" : ""}`}
                        aria-pressed={windowFilter === value}
                        onClick={() => setWindowFilter(windowFilter === value ? null : value)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </FilterPanel>
              )
            }
          >
            <CalendarStatus
              loading={loading}
              loadFailed={loadFailed}
              retrying={fetching}
              isEmpty={isEmpty}
              hasNoMatches={hasNoMatches}
              cityLabel={cityLabel}
              onRetry={() => void refetch()}
              onClearFilter={() => {
                // One URL write: separate writes leave the in-between state
                // (calendar hidden) on screen for a frame.
                setSearchParams((params) => {
                  const updated = new URLSearchParams(params);
                  for (const key of ["window", "type", "style", "price", "q"]) updated.delete(key);
                  return updated;
                });
                setSearchQuery("");
              }}
              activeFilters={activeFilters}
              onRemoveFilters={removeFilters}
              otherCities={activeMetros.map((metro) => ({ slug: metro.slug, name: metro.name }))}
              onChooseCity={(slug) => setCity(slug)}
            />

            {windowEmpty && (
              <div className="calendar-window-empty" role="status">
                <p>
                  {windowFilter === "tonight" ? "No events tonight" : "No events this weekend"}
                  {cityLabel ? ` in ${cityLabel}` : ""}.
                </p>
                {nextDate ? (
                  <p>
                    Next listed date:{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setVisibleDate(nextDate);
                        setWindowFilter(null);
                      }}
                    >
                      {nextDate.toLocaleString("en-US", {
                        weekday: "long",
                        month: "long",
                        day: "numeric",
                      })}
                    </button>
                  </p>
                ) : (
                  <p>No upcoming events are listed for this city.</p>
                )}
              </div>
            )}

            {showCalendar && !windowFilter && (
              <div className="calendar-main">
                <ScheduleXCalendar calendarApp={calendar} />
              </div>
            )}
            {showList && <CalendarListView events={windowEvents} onSelect={openOccurrence} />}
            {windowFilter && !windowEmpty && activeView !== "list" && activeView !== "cards" && (
              <CalendarListView events={windowEvents} onSelect={openOccurrence} />
            )}

            {showCards && (
              <div className="calendar-card-view" aria-label="Events as cards">
                <div className="calendar-card-grid">
                  {windowEvents.map((event) => (
                    <EventCard key={event.id} event={event} onSelect={openOccurrence} />
                  ))}
                </div>
              </div>
            )}
          </EventManager>
        </div>
      </div>

      <EventModal event={selectedEvent} onClose={handleClosedModal} />
      <CalendarSubmissionDialog open={submissionOpen} onOpenChange={setSubmissionOpen} />
    </div>
  );
}
