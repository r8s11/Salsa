import { Link, Navigate, useParams } from "react-router-dom";
import { useEventsQuery } from "../features/events/hooks/useEventsQuery";
import { useActiveMetros, useMetroName } from "../features/metros/hooks/useMetros";
import { EVENT_TYPE_LABELS, getEventTypes } from "../features/events/model/types";
import { useDocumentMeta } from "../shared/seo/useDocumentMeta";
import { canonicalUrl } from "../utils/seo";
import routeMeta from "../shared/seo/routeMeta.json";
import NotFoundPage from "./NotFoundPage";
import "./ClassesNearMePage.css";

/** Educational classes and workshops, never a social or a concert. */
const CLASS_TYPES: readonly string[] = ["class", "workshop"];

/**
 * `/events/<metro>/classes` lists a metro's approved upcoming classes and
 * workshops with level and venue. A metro without classes has no page: the
 * build never prerenders it and this renders "not found" rather than an empty
 * indexable list. The empty filter canonicalises to the metro page.
 */
export default function ClassesNearMePage() {
  const { metro = "" } = useParams<{ metro: string }>();
  const metroName = useMetroName();
  const { activeMetros, loading: metrosLoading, loadFailed } = useActiveMetros();
  const { events, loading, loadFailed: feedFailed, error, refetch } = useEventsQuery(metro || null);

  const isActive = activeMetros.some((entry) => entry.slug === metro);
  const classes = events.filter((event) =>
    getEventTypes(event as never).some((type) => CLASS_TYPES.includes(type))
  );
  const name = metroName(metro);
  const hasClasses = classes.length > 0;

  useDocumentMeta({
    title: routeMeta.classesNearMe.title.replace("{city}", name),
    description: routeMeta.classesNearMe.description.replace("{city}", name),
    canonical: canonicalUrl(hasClasses ? `/events/${metro}/classes` : `/events/${metro}`),
    robots: hasClasses ? "index, follow" : "noindex, follow",
  });

  // The inventory is the only source of truth: wait for it, and treat a failed
  // lookup as unknown (keep the page) rather than as "no classes".
  if (metrosLoading || loading) return <div className="page-loading" role="status">Loading classes…</div>;
  if (!metro) return <NotFoundPage />;
  if (!loadFailed && !isActive) return <NotFoundPage />;
  if (feedFailed) {
    return (
      <section className="classes-page container">
        <h1>{routeMeta.classesNearMe.title.replace("{city}", name)}</h1>
        <p role="alert">The class list didn’t load. {error}</p>
        <button type="button" onClick={() => void refetch()}>Try again</button>
      </section>
    );
  }
  // No classes: keep one indexable page per metro instead of an empty filter.
  if (!hasClasses) return <Navigate to={`/events/${metro}`} replace />;

  return (
    <section className="classes-page container">
      <header className="classes-page__header">
        <p className="classes-page__eyebrow">
          <Link to={`/events/${metro}`}>{name}</Link>
        </p>
        <h1>{routeMeta.classesNearMe.title.replace("{city}", name)}</h1>
        <p className="classes-page__lede">{routeMeta.classesNearMe.description.replace("{city}", name)}</p>
      </header>
      <ul className="classes-list">
        {classes.map((event) => {
          const types = getEventTypes(event as never);
          const level = event.eventAttributes?.join(", ");
          const href = event.slug ? `/events/${event.slug}` : `/events/${event.id}`;
          return (
            <li key={event.id} className="classes-list__item">
              <h2 className="classes-list__title">
                <Link to={href}>{event.title}</Link>
              </h2>
              <p className="classes-list__meta">
                <time dateTime={event.start}>{event.start}</time>
                {types.length > 0 && <> · {types.map((type) => EVENT_TYPE_LABELS[type]).join(", ")}</>}
                {level && <> · {level}</>}
                {event.location && <> · {event.location}</>}
              </p>
            </li>
          );
        })}
      </ul>
      <p className="classes-page__footer">
        <Link to={`/events/${metro}`}>All {name} events</Link> · <Link to={`/calendar?city=${metro}&type=class`}>Classes on the calendar</Link>
      </p>
    </section>
  );
}
