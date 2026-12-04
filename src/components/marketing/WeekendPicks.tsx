import "temporal-polyfill/global";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useCity } from "../../contexts/useCity";
import { useMetroName } from "../../features/metros/hooks/useMetros";
import { usePublishedItinerary } from "../../features/itineraries/hooks/useItineraryQueries";
import { danceNightOf, formatWeekRange, itineraryTimeZone, weekStartFor } from "../../features/itineraries/model/week";
import { PLATFORM_DEFAULT_TIME_ZONE } from "../../shared/utils/timezone";
import routeMeta from "../../shared/seo/routeMeta.json";
import "./WeekendPicks.css";

/** Fri/Sat/Sun nights, by the metro's dance-night calendar (a 00:30 Sunday start is Saturday night). */
const WEEKEND_NIGHT: Record<number, true> = { 5: true, 6: true, 7: true };

/**
 * Homepage "This weekend" strip. It promises a published itinerary only when that
 * city and dance week have one with an upcoming weekend night still to come;
 * every other case (no city, draft, stale, failed fetch) falls back to the city's
 * upcoming events, so the page never repeats the same promise for two states.
 */
export default function WeekendPicks({ visiting = false }: { visiting?: boolean }) {
  const { city } = useCity();
  const metroName = useMetroName();
  const timeZone = city ? itineraryTimeZone(city) : PLATFORM_DEFAULT_TIME_ZONE;
  const now = Temporal.Now.instant();
  const weekStart = weekStartFor(danceNightOf(now.toString(), timeZone).toString());
  const { itinerary, items, events, loading, error } = usePublishedItinerary(city ?? "", weekStart);

  if (!city) return null;

  const picks = loading || error || !itinerary
    ? []
    : items.filter(({ eventId }) => {
        const event = events.get(eventId);
        if (!event) return false;
        const night = danceNightOf(event.event_date, timeZone);
        return WEEKEND_NIGHT[night.dayOfWeek] && Temporal.Instant.compare(Temporal.Instant.from(event.event_date), now) >= 0;
      });

  const cityName = metroName(city) ?? "your city";
  const visit = visiting ? routeMeta.prerenderedMetros.find(({ slug }) => slug === city) : undefined;
  if (visit) {
    return (
      <section className="weekend-picks">
        <div className="container">
          <div className="weekend-picks__card">
            <h2 className="weekend-picks__title">Visiting {cityName}?</h2>
            <p className="weekend-picks__body">{visit.visitArea}</p>
            <p className="weekend-picks__body">{routeMeta.metroVisitAdvice}</p>
            <div className="flex flex-wrap gap-x-5">
              <Link className="weekend-picks__link" to={`/calendar?city=${city}`}>
                Open the {cityName} calendar <ArrowRight size={18} aria-hidden="true" />
              </Link>
              {itinerary && picks.length > 0 && (
                <Link className="weekend-picks__link" to={`/itineraries/${city}/${weekStart}`}>
                  See the weekend picks <ArrowRight size={18} aria-hidden="true" />
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (!itinerary || picks.length === 0) {
    return (
      <section className="weekend-picks weekend-picks--events" aria-labelledby="weekend-picks-events-title">
        <div className="container weekend-picks__inner">
          <h2 id="weekend-picks-events-title" className="weekend-picks__title">
            This weekend in {cityName}
          </h2>
          <p className="weekend-picks__body">
            No published weekend picks for {cityName} yet. The city calendar still lists every approved
            night.
          </p>
          <Link className="weekend-picks__link" to={`/events/${city}`}>
            See upcoming events <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="weekend-picks" aria-labelledby="weekend-picks-title">
      <div className="container weekend-picks__inner">
        <article className="weekend-picks__card">
          <p className="weekend-picks__eyebrow">
            This weekend · {cityName} · {formatWeekRange(weekStart)}
          </p>
          <h2 id="weekend-picks-title" className="weekend-picks__title">
            {itinerary.title}
          </h2>
          {itinerary.description && <p className="weekend-picks__body">{itinerary.description}</p>}
          <p className="weekend-picks__meta">
            {picks.length} {picks.length === 1 ? "pick" : "picks"} still to come
          </p>
          <Link className="weekend-picks__link" to={`/itineraries/${city}/${weekStart}`}>
            See the weekend picks <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </article>
      </div>
    </section>
  );
}