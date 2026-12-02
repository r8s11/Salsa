import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { entityHref, type DjPerformance } from "../model";
import { formatPerformanceWhen, performancePlace, performanceTypes, performanceWhen } from "../djPerformances";
import { DJ_PERFORMANCE_PAGE_SIZE, useDjPerformances } from "../hooks/useDjPerformances";

type Scope = "upcoming" | "past";

function PerformanceRow({ performance, scope, onEventClick }: { performance: DjPerformance; scope: Scope; onEventClick?: () => void }) {
  const [flyerFailed, setFlyerFailed] = useState(false);
  const when = performanceWhen(performance, scope);
  if (!when) return null;
  const { day, month, line } = formatPerformanceWhen(when, scope);
  const types = performanceTypes(performance);
  return (
    <Link className="dj-gig" to={entityHref({ kind: "event", slug: performance.slug })} onClick={onEventClick}>
      <time className="profile__date" dateTime={when.at.toInstant().toString()}>
        <span className="profile__date-day">{day}</span>
        <span className="profile__date-month">{month}</span>
      </time>
      <span className="dj-gig__copy">
        <strong>{performance.title}</strong>
        <span>{line}</span>
        <span>{performancePlace(performance)}</span>
        {types.length > 0 && <span className="dj-gig__types">{types.join(" · ")}</span>}
      </span>
      {performance.image_url && !flyerFailed && (
        <img className="dj-gig__flyer" src={performance.image_url} alt={`${performance.title} flyer`} loading="lazy" onError={() => setFlyerFailed(true)} />
      )}
    </Link>
  );
}

const COPY: Record<Scope, { title: string; empty: string; newer: string; older: string }> = {
  upcoming: {
    title: "Upcoming performances",
    empty: "No upcoming performances listed yet.",
    newer: "Sooner",
    older: "Later",
  },
  past: {
    title: "Past performances",
    empty: "No past performances on Salsa Segura yet. Only approved events that list this DJ appear here.",
    newer: "Newer",
    older: "Older",
  },
};

/**
 * Approved events linked to the DJ through event_djs, a page at a time. Linking or
 * unlinking a DJ on a published event changes this list on the next read.
 */
export function DjPerformances({ slug, scope, name, onEventClick }: { slug: string; scope: Scope; name: string; onEventClick?: () => void }) {
  const [offset, setOffset] = useState(0);
  const panel = useRef<HTMLElement>(null);
  const { data, isPending, isError, isPlaceholderData, refetch } = useDjPerformances(slug, scope, offset);
  const copy = COPY[scope];
  const headingId = `dj-${scope}-title`;
  const total = data?.total ?? 0;
  const go = (next: number) => {
    setOffset(next);
    panel.current?.scrollIntoView?.({ block: "nearest" });
  };

  return (
    <section ref={panel} className={`dj-retro__panel dj-retro__gigs dj-retro__gigs--${scope}`} aria-labelledby={headingId} id={`dj-${scope}`} aria-busy={isPending || isPlaceholderData}>
      <h2 id={headingId}>
        {copy.title}
        {total > 0 && <span className="dj-retro__count"> · {total}</span>}
      </h2>
      {isPending ? (
        <p className="dj-retro__empty" role="status">Loading {name}&rsquo;s {scope} performances…</p>
      ) : isError ? (
        <div className="dj-retro__empty" role="alert">
          <p>We couldn&rsquo;t load these performances.</p>
          <button type="button" className="dj-retro__button" onClick={() => void refetch()}>Try again</button>
        </div>
      ) : !data || data.items.length === 0 ? (
        <p className="dj-retro__empty">{copy.empty}</p>
      ) : (
        <>
          <ul className="dj-gigs">
            {data.items.map((performance) => (
              <li key={performance.id}>
                <PerformanceRow performance={performance} scope={scope} onEventClick={onEventClick} />
              </li>
            ))}
          </ul>
          {total > DJ_PERFORMANCE_PAGE_SIZE && (
            <nav className="dj-retro__pager" aria-label={`${copy.title} pages`}>
              <button type="button" className="dj-retro__button" disabled={offset === 0 || isPlaceholderData} onClick={() => go(Math.max(0, offset - DJ_PERFORMANCE_PAGE_SIZE))}>
                {copy.newer}
              </button>
              <span>{offset + 1}–{Math.min(offset + DJ_PERFORMANCE_PAGE_SIZE, total)} of {total}</span>
              <button type="button" className="dj-retro__button" disabled={offset + DJ_PERFORMANCE_PAGE_SIZE >= total || isPlaceholderData} onClick={() => go(offset + DJ_PERFORMANCE_PAGE_SIZE)}>
                {copy.older}
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
