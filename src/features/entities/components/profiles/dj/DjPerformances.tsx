import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { History } from "lucide-react";
import { entityHref, type DjPerformance, type DjResidency } from "../../../model";
import { formatPerformanceWhen, performancePlace, performanceTypes, performanceWhen } from "../../../model/dj/djPerformances";
import { DJ_PERFORMANCE_PAGE_SIZE, useDjPerformances } from "../../../hooks/useDjPerformances";
import CardLabel from "../../../profile-kit/CardLabel";
import EmptyBlock from "../../../profile-kit/EmptyBlock";
import EmptyNote from "../../../profile-kit/EmptyNote";
import ProfileCard from "../../../profile-kit/ProfileCard";
import ProfileSection from "../../../profile-kit/ProfileSection";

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

/** Approved events linked to the DJ through event_djs, a page at a time. Linking or
 * unlinking a DJ on a published event changes this list on the next read. */
export function DjUpcoming({ slug, name, onEventClick }: { slug: string; name: string; onEventClick?: () => void }) {
  const { data, isPending, isError, refetch } = useDjPerformances(slug, "upcoming");
  const items = data?.items ?? [];
  return (
    <ProfileCard as="section" labelledBy="dj-upcoming" className="pf-upcoming">
      <div className="pf-upcoming__head">
        <CardLabel id="dj-upcoming">Catch me next</CardLabel>
        <span className="pf-muted pf-upcoming__note">{data?.total ? `${data.total} listed` : "From linked events"}</span>
      </div>
      {isPending ? (
        <p className="dj-retro__empty" role="status">Loading {name}&rsquo;s upcoming performances…</p>
      ) : isError ? (
        <div className="dj-retro__empty" role="alert">
          <p>We couldn&rsquo;t load these performances.</p>
          <button type="button" className="dj-retro__button" onClick={() => void refetch()}>Try again</button>
        </div>
      ) : items.length === 0 ? (
        <EmptyNote title="No upcoming shows" text="When an organizer lists this DJ on an event, it shows up here." />
      ) : (
        <ul className="dj-gigs">
          {items.map((performance) => (
            <li key={performance.id}>
              <PerformanceRow performance={performance} scope="upcoming" onEventClick={onEventClick} />
            </li>
          ))}
        </ul>
      )}
      <Link className="pf-more pf-upcoming__more" to="/calendar">Full calendar →</Link>
    </ProfileCard>
  );
}

function ResidencyRow({ residency }: { residency: DjResidency }) {
  const where = residency.venue.city?.replace(/-/g, " ");
  return (
    <li>
      <a className="pf-rows__row" href={entityHref(residency.venue)}>
        <span className="pf-rows__dot pf-rows__dot--accent" />
        <span className="pf-rows__body">
          <strong>{residency.venue.name}</strong>
          <span className="pf-muted">{[residency.schedule_note, where].filter(Boolean).join(" · ")}</span>
        </span>
        <span className="pf-rows__when">{residency.status === "ongoing" ? "Ongoing" : "Former"}</span>
      </a>
    </li>
  );
}

export function DjPastShows({
  slug,
  name,
  residencies,
  onEventClick,
}: {
  slug: string;
  name: string;
  residencies: DjResidency[];
  onEventClick?: () => void;
}) {
  const [offset, setOffset] = useState(0);
  const panel = useRef<HTMLElement>(null);
  const { data, isPending, isError, isPlaceholderData, refetch } = useDjPerformances(slug, "past", offset);
  const total = data?.total ?? 0;
  const go = (next: number) => {
    setOffset(next);
    panel.current?.scrollIntoView?.({ block: "nearest" });
  };
  const verified = residencies.filter((item) => item.verified);
  const reported = residencies.filter((item) => !item.verified);

  if (!isPending && !isError && !data?.items.length && residencies.length === 0) {
    return (
      <ProfileSection id="dj-past" title="Past shows & residencies">
        <EmptyBlock icon={<History size={20} />} title="No past shows yet" text="Past shows and residencies appear when they're linked to this DJ." />
      </ProfileSection>
    );
  }

  return (
    <ProfileSection id="dj-past" title="Past shows & residencies" className="dj-past">
      {residencies.length > 0 && (
        <div className="dj-residencies__group">
          <h3>Residencies</h3>
          {verified.length > 0 && (
            <ul className="pf-rows" aria-label="Verified residencies">
              {verified.map((item) => <ResidencyRow key={item.id} residency={item} />)}
            </ul>
          )}
          {reported.length > 0 && (
            <ul className="pf-rows" aria-label="Reported residencies">
              {reported.map((item) => <ResidencyRow key={item.id} residency={item} />)}
            </ul>
          )}
        </div>
      )}
      <section ref={panel} id="dj-past-shows" aria-busy={isPending || isPlaceholderData}>
        <h3>Past shows{total > 0 && <span className="dj-retro__count"> · {total}</span>}</h3>
        {isPending ? (
          <p className="dj-retro__empty" role="status">Loading {name}&rsquo;s past performances…</p>
        ) : isError ? (
          <div className="dj-retro__empty" role="alert">
            <p>We couldn&rsquo;t load these performances.</p>
            <button type="button" className="dj-retro__button" onClick={() => void refetch()}>Try again</button>
          </div>
        ) : !data || data.items.length === 0 ? (
          <p className="dj-retro__empty">No past performances on Salsa Segura yet. Only approved events that list this DJ appear here.</p>
        ) : (
          <>
            <ul className="dj-gigs">
              {data.items.map((performance) => (
                <li key={performance.id}>
                  <PerformanceRow performance={performance} scope="past" onEventClick={onEventClick} />
                </li>
              ))}
            </ul>
            {total > DJ_PERFORMANCE_PAGE_SIZE && (
              <nav className="dj-retro__pager" aria-label="Past performances pages">
                <button type="button" className="dj-retro__button" disabled={offset === 0 || isPlaceholderData} onClick={() => go(Math.max(0, offset - DJ_PERFORMANCE_PAGE_SIZE))}>
                  Newer
                </button>
                <span>{offset + 1}–{Math.min(offset + DJ_PERFORMANCE_PAGE_SIZE, total)} of {total}</span>
                <button type="button" className="dj-retro__button" disabled={offset + DJ_PERFORMANCE_PAGE_SIZE >= total || isPlaceholderData} onClick={() => go(offset + DJ_PERFORMANCE_PAGE_SIZE)}>
                  Older
                </button>
              </nav>
            )}
          </>
        )}
      </section>
    </ProfileSection>
  );
}
