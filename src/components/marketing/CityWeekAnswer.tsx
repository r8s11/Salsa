import "temporal-polyfill/global";
import { useMemo } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useCity } from "../../contexts/useCity";
import { useMetroName } from "../../features/metros/hooks/useMetros";
import { useEvents } from "../../features/events/hooks/useEvent";
import type { ScheduleXEvent } from "../../features/events/model/types";
import { formatWeekRange, itineraryTimeZone } from "../../features/itineraries/model/week";
import { cityWeekAnswer, startLabel } from "./cityWeekAnswerModel";
import { PLATFORM_DEFAULT_TIME_ZONE } from "../../shared/utils/timezone";
import "./CityWeekAnswer.css";

/**
 * First-screen factual answer for the selected city: how many approved
 * events this dance week holds, and the next few coming up. A quiet week
 * says so and links to the next populated week instead of inventing one.
 * Renders nothing until the approved feed for the city has loaded.
 */
export default function CityWeekAnswer() {
  const { city, calendarPath = "/calendar" } = useCity();
  const metroName = useMetroName();
  const { events, loading, loadFailed } = useEvents();
  const timeZone = city ? itineraryTimeZone(city) : PLATFORM_DEFAULT_TIME_ZONE;
  const answer = useMemo(
    () => (city ? cityWeekAnswer(events, Temporal.Now.instant(), timeZone) : null),
    [city, events, timeZone],
  );
  if (!city || loading || loadFailed || !answer) return null;

  const cityLabel = metroName(city);
  const range = formatWeekRange(answer.weekStart);
  const eventHref = (event: ScheduleXEvent) =>
    `${calendarPath}?event=${encodeURIComponent(String(event.id))}`;

  if (answer.kind === "populated") {
    const noun = answer.count === 1 ? "approved event" : "approved events";
    return (
      <section className="city-week" aria-labelledby="city-week-heading">
        <div className="container city-week__inner">
          <h2 id="city-week-heading" className="city-week__title">
            {answer.count} {noun} ({range}).
          </h2>
          <p className="city-week__location">This week in {cityLabel}</p>
          {answer.next.length > 0 ? (
            <ul className="city-week__list" aria-label="Coming up this week">
              {answer.next.map((event) => (
                <li key={String(event.id)}>
                  <Link to={eventHref(event)} className="city-week__event">
                    {startLabel(event)} — {event.title}
                    {event.location ? ` · ${event.location}` : ""}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="city-week__body">This week&rsquo;s listed nights have already started.</p>
          )}
          <Link to={calendarPath} className="city-week__link">
            Open the calendar <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </section>
    );
  }

  if (answer.kind === "quiet") {
    const first = answer.first;
    return (
      <section className="city-week" aria-labelledby="city-week-heading">
        <div className="container city-week__inner">
          <h2 id="city-week-heading" className="city-week__title">
            No approved events listed this week ({range}).
          </h2>
          <p className="city-week__location">This week in {cityLabel}</p>
          <p className="city-week__body">
            Next listed week: {formatWeekRange(answer.nextWeekStart)} — {startLabel(first)}{" "}
            {first.title}
            {first.location ? ` at ${first.location}` : ""}.
          </p>
          <Link to={`${calendarPath}?week=${answer.nextWeekStart}`} className="city-week__link">
            See that week <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="city-week" aria-labelledby="city-week-heading">
      <div className="container city-week__inner">
        <h2 id="city-week-heading" className="city-week__title">
          No approved events listed this week ({range}).
        </h2>
        <p className="city-week__location">This week in {cityLabel}</p>
        <p className="city-week__body">Nothing upcoming is listed yet.</p>
        <Link to={calendarPath} className="city-week__link">
          Open the calendar <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
