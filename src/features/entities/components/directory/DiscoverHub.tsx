import { useQueries, type UseQueryResult } from "@tanstack/react-query";
import { Icon } from "@iconify/react";
import calendarDateIcon from "@iconify-icons/solar/calendar-date-bold-duotone";
import bookIcon from "@iconify-icons/solar/book-bold-duotone";
import mapPointIcon from "@iconify-icons/solar/map-point-bold-duotone";
import compassIcon from "@iconify-icons/solar/compass-big-bold-duotone";
import globalIcon from "@iconify-icons/solar/global-bold-duotone";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import Button from "../../../../components/ui/Button";
import { useCity } from "../../../../contexts/useCity";
import { useActiveMetros, useMetros } from "../../../metros/hooks/useMetros";
import { subLocationLabel } from "../../../metros/model/sublocation";
import { metroLabelFromSlug, resolveMetroSlug, type Metro } from "../../../metros/model/metro";
import { initials } from "@/shared/utils/initials";
import { fetchEntityDirectory } from "../../api/entitiesRepo";
import { cityLabel as cityName, ENTITY_COLLECTIONS, ENTITY_DIRECTORY_PATHS, ENTITY_LABELS, entityHref, type PublicEntityKind, type PublicEntityRef } from "../../model";
import { VisuallyHidden } from "./EntityDirectoryState";
import "./DiscoverHub.css";

// One directory page per kind: the RPC's ceiling, enough to pick a city's share client-side.
const PAGE = 50;

const SCENE_KINDS = ["school", "venue", "instructor", "organizer", "series", "dj", "artist"] as const;
type SceneKind = (typeof SCENE_KINDS)[number];
const EVERYWHERE_KINDS: PublicEntityKind[] = [...SCENE_KINDS, "style"];

type Shelf = { entities: PublicEntityRef[]; pending: boolean; failed: boolean; retry: () => void };
type DirectoryResult = UseQueryResult<PublicEntityRef[]>;

function directoryQuery(kind: PublicEntityKind, city: string | null) {
  return {
    queryKey: ["public-entity-directory", kind, "", city, PAGE, 0],
    queryFn: () => fetchEntityDirectory({ kind, city: city ?? undefined, limit: PAGE }),
  };
}

// Photographed entries lead so the first row reads as faces and rooms, then alphabetical.
function photoFirst(a: PublicEntityRef, b: PublicEntityRef) {
  return Number(Boolean(b.image_url)) - Number(Boolean(a.image_url)) || a.name.localeCompare(b.name);
}

/**
 * A city's share of one kind. The server's city filter matches entities that
 * host or teach nights in the metro; the free-text `city` column ("Cambridge",
 * "Brooklyn") is folded into the metro client-side, so a studio with nothing
 * on the calendar yet still shows up in its own scene.
 */
function toShelf(everywhere: DirectoryResult, nearby: DirectoryResult | undefined, metro: string | null, metros: Metro[]): Shelf {
  const retry = () => {
    void everywhere.refetch();
    void nearby?.refetch();
  };
  if (!metro || !nearby) {
    return { entities: [...(everywhere.data ?? [])].sort(photoFirst), pending: everywhere.isPending, failed: Boolean(everywhere.error), retry };
  }
  const local = new Map<string, PublicEntityRef>();
  for (const entity of nearby.data ?? []) local.set(entity.id, entity);
  for (const entity of everywhere.data ?? []) {
    if (resolveMetroSlug(entity.city, metros) === metro) local.set(entity.id, entity);
  }
  return {
    entities: [...local.values()].sort(photoFirst),
    pending: everywhere.isPending || nearby.isPending,
    failed: Boolean(everywhere.error || nearby.error),
    retry,
  };
}

function combineShelves(shelves: Shelf[], limit: number): Shelf {
  const entities: PublicEntityRef[] = [];
  // Alternate kinds so one busy directory cannot fill the entire preview.
  for (let index = 0; index < limit && entities.length < limit; index++) {
    for (const shelf of shelves) {
      const entity = shelf.entities[index];
      if (entity && entities.length < limit) entities.push(entity);
    }
  }
  return {
    entities,
    pending: shelves.some((shelf) => shelf.pending),
    failed: shelves.some((shelf) => shelf.failed),
    retry: () => shelves.forEach((shelf) => { if (shelf.failed) shelf.retry(); }),
  };
}

function stagger(index: number) {
  return { "--i": index } as CSSProperties;
}

function usePhoto(url: string | null) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  return { src: url && url !== failedUrl ? url : null, onError: () => setFailedUrl(url) };
}

/** The dashed box a chapter shows for a failed, partial or empty shelf. */
function ChapterState({ message, onRetry, action, tone = "error" }: {
  message: string;
  onRetry?: () => void;
  action?: ReactNode;
  tone?: "error" | "empty";
}) {
  return (
    <div className={`discover-chapter__state${tone === "empty" ? " discover-chapter__state--empty" : ""}`} role={tone === "error" ? "alert" : undefined}>
      <p>{message}</p>
      {onRetry && <button type="button" className="ui-button ui-button--secondary" onClick={onRetry}>Try again</button>}
      {action}
    </div>
  );
}

/** The placeholder rows under a loading chapter or styles shelf. */
function SkeletonList({ variant, count, label }: { variant: Layout | "pills"; count: number; label?: string }) {
  return (
    <>
      {label && <VisuallyHidden role="status">{label}</VisuallyHidden>}
      <ul className={`discover-skeletons discover-skeletons--${variant}`} aria-hidden="true">
        {Array.from({ length: count }, (_, index) => <li key={index} className="discover-skeleton" />)}
      </ul>
    </>
  );
}

/** The "All X →" link that closes a chapter header or the styles shelf. */
function AllLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link className="discover-chapter__all" to={to}>
      {children}
      <ArrowRight aria-hidden="true" size={16} />
    </Link>
  );
}

function PlaceCard({ entity }: { entity: PublicEntityRef }) {
  const photo = usePhoto(entity.image_url);
  const where = [entity.borough ? subLocationLabel(entity.borough) : null, entity.address, cityName(entity.city)].filter(Boolean).join(" · ");
  return (
    <Link className="discover-place" to={entityHref(entity)}>
      {photo.src && <img src={photo.src} alt="" loading="lazy" decoding="async" onError={photo.onError} />}
      <span className="discover-place__body">
        <span className="discover-place__kind">{ENTITY_LABELS[entity.kind]}</span>
        <span className="discover-place__name">{entity.name}</span>
        {where && <span className="discover-place__where">{where}</span>}
        {entity.description && <span className="discover-place__desc">{entity.description}</span>}
      </span>
    </Link>
  );
}

function PlaceGrid({ entities }: { entities: PublicEntityRef[] }) {
  return (
    <ul className="discover-places">
      {entities.map((entity, index) => <li key={`${entity.kind}:${entity.id}`} style={stagger(index)}><PlaceCard entity={entity} /></li>)}
    </ul>
  );
}

function ArtistCard({ entity }: { entity: PublicEntityRef }) {
  const photo = usePhoto(entity.image_url);
  return (
    <Link className="discover-artist" to={entityHref(entity)}>
      <span className="discover-artist__photo" aria-hidden="true">
        {photo.src ? <img src={photo.src} alt="" loading="lazy" decoding="async" onError={photo.onError} /> : initials(entity.name)}
      </span>
      <span className="discover-artist__name">{entity.name}</span>
      <span className="discover-artist__kind">{ENTITY_LABELS[entity.kind]}</span>
    </Link>
  );
}

function ArtistRail({ entities }: { entities: PublicEntityRef[] }) {
  return (
    <ul className="discover-artists">
      {entities.map((entity, index) => <li key={`${entity.kind}:${entity.id}`} style={stagger(index)}><ArtistCard entity={entity} /></li>)}
    </ul>
  );
}

function CompactList({ entities }: { entities: PublicEntityRef[] }) {
  return (
    <ul className="discover-compact">
      {entities.map((entity) => <li key={entity.id}><CompactRow entity={entity} /></li>)}
    </ul>
  );
}

function CompactRow({ entity }: { entity: PublicEntityRef }) {
  const where = cityName(entity.city);
  return (
    <Link className="discover-compact__item" to={entityHref(entity)}>
      <span className="discover-compact__name">{entity.name}</span>
      {where && <span className="discover-compact__city">{where}</span>}
    </Link>
  );
}

type Layout = "places" | "artists" | "compact";
type ChapterKind = PublicEntityKind | "local-artists" | "places";

const SKELETON_COUNT: Record<Layout, number> = { places: 4, artists: 6, compact: 3 };

type ChapterProps = {
  kind: ChapterKind;
  title: string;
  note: string;
  layout: Layout;
  limit: number;
  shelf: Shelf;
  metroName: string | null;
  choosing: boolean;
  onShowEverywhere: () => void;
  children: (entities: PublicEntityRef[]) => ReactNode;
};

function Chapter({ kind, title, note, layout, limit, shelf, metroName, choosing, onShowEverywhere, children }: ChapterProps) {
  const collection = kind === "local-artists" ? "local artists" : kind === "places" ? "schools or venues" : ENTITY_COLLECTIONS[kind];
  const browse: PublicEntityKind[] = kind === "local-artists" ? ["artist"] : kind === "places" ? ["school", "venue"] : [kind];
  const pending = choosing || shelf.pending;
  const empty = !pending && !shelf.failed && shelf.entities.length === 0;
  // With no city chosen an empty kind has nothing to say; inside a city, its absence is the news.
  if (empty && !metroName) return null;
  const headingId = `discover-${kind}`;
  return (
    <section className={`discover-chapter discover-chapter--${layout}`} aria-labelledby={headingId} aria-busy={pending}>
      <header className="discover-chapter__head">
        <h3 id={headingId} className="discover-chapter__title">{title}</h3>
        <p className="discover-chapter__note">{note}</p>
        <div className="discover-chapter__links">
          {browse.map((item) => (
            <AllLink key={item} to={ENTITY_DIRECTORY_PATHS[item]}>All {ENTITY_COLLECTIONS[item]}</AllLink>
          ))}
        </div>
      </header>
      {pending ? (
        <SkeletonList variant={layout} count={SKELETON_COUNT[layout]} label={`Loading ${collection}…`} />
      ) : shelf.failed && shelf.entities.length === 0 ? (
        <ChapterState message={`We couldn’t load ${collection}.`} onRetry={shelf.retry} />
      ) : empty ? (
        <ChapterState tone="empty" message={`No ${collection} listed in ${metroName} yet.`} action={
          <button type="button" className="ui-button ui-button--ghost" onClick={onShowEverywhere}>See {collection} in every city</button>
        } />
      ) : (
        <>
          {children(shelf.entities.slice(0, limit))}
          {shelf.failed && <ChapterState message="Some listings couldn’t load." onRetry={shelf.retry} />}
        </>
      )}
    </section>
  );
}

/** `focus`: the kind chosen in the search chips; the hub then shows only that kind. */
export function DiscoverHub({ focus }: { focus?: PublicEntityKind }) {
  const { city, resolving, setCity } = useCity();
  const { metros } = useMetros();
  const activeCities = useActiveMetros();
  const [everywhereChosen, setEverywhereChosen] = useState(false);
  const metro = everywhereChosen ? null : city;
  const choosing = !everywhereChosen && resolving;
  const cityRetryRef = useRef<HTMLButtonElement>(null);
  const cityRetryPending = useRef(false);
  const sceneHeadingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (activeCities.fetching || !cityRetryPending.current) return;
    cityRetryPending.current = false;
    if (activeCities.error || activeCities.loadFailed) cityRetryRef.current?.focus();
    else sceneHeadingRef.current?.focus();
  }, [activeCities.fetching, activeCities.error, activeCities.loadFailed]);
  const retryCities = () => {
    cityRetryPending.current = true;
    void activeCities.refetch();
  };

  const everywhere = useQueries({ queries: EVERYWHERE_KINDS.map((kind) => directoryQuery(kind, null)) });
  const nearby = useQueries({ queries: metro ? SCENE_KINDS.map((kind) => directoryQuery(kind, metro)) : [] });
  // A chosen kind without its own chapter (events, DJs, cities…) gets a plain list of its own.
  const extraKind = focus && focus !== "style" && !SCENE_KINDS.includes(focus as SceneKind) ? focus : null;
  const extraQueries = extraKind ? [directoryQuery(extraKind, null), ...(metro ? [directoryQuery(extraKind, metro)] : [])] : [];
  const extra: DirectoryResult[] = useQueries({ queries: extraQueries });
  const show = (kind: PublicEntityKind) => !focus || focus === kind;

  const visibleQueries = extraKind ? extra : everywhere;
  const settled = visibleQueries.every((query) => !query.isPending);
  const musicNav = (
    <nav className="discover-scene__music" aria-label="Music discovery">
      <Link className="discover-scene__nights" to={`/calendar?${new URLSearchParams(metro ? { city: metro, type: "live-music" } : { type: "live-music" })}`}>
        Live bands &amp; concerts <ArrowUpRight aria-hidden="true" size={16} />
      </Link>
      <Link className="discover-scene__nights" to={metro ? `/djs?${new URLSearchParams({ metro })}` : "/djs"}>
        Find DJs <ArrowUpRight aria-hidden="true" size={16} />
      </Link>
    </nav>
  );
  if (settled && visibleQueries.every((query) => !query.error && (query.data?.length ?? 0) === 0)) {
    return (
      <>
        <p className="discover-hub__empty">
          Nothing is listed in the directory yet. The <Link className="pf-link" to="/calendar">calendar</Link> has every approved night.
        </p>
        {!focus && musicNav}
      </>
    );
  }

  const shelves = Object.fromEntries(
    SCENE_KINDS.map((kind, index) => [kind, toShelf(everywhere[index], nearby[index], metro, metros)]),
  ) as Record<SceneKind, Shelf>;
  const styles = everywhere[EVERYWHERE_KINDS.indexOf("style")];
  const metroName = metro ? (metros.find((entry) => entry.slug === metro)?.name ?? metroLabelFromSlug(metro)) : null;
  const showEverywhere = () => setEverywhereChosen(true);
  const shared = { metroName, choosing, onShowEverywhere: showEverywhere };

  function chooseMetro(slug: string) {
    setEverywhereChosen(false);
    setCity(slug);
  }

  return (
    <div className="discover-hub">
      <section className="discover-scene" aria-labelledby="discover-scene-title">
        <header className="discover-scene__head">
          <h2 ref={sceneHeadingRef} tabIndex={-1} id="discover-scene-title" className={focus ? "discover-scene__title discover-scene__title--compact" : "discover-scene__title"} aria-live="polite">
            {choosing ? "Finding your city…" : (metroName ?? "All cities")}
          </h2>
          <Link className="discover-scene__nights" to={metro ? entityHref({ kind: "city", slug: metro }) : "/calendar"}>
            {metroName ? `Upcoming nights in ${metroName}` : "Open the calendar"}
            <ArrowUpRight aria-hidden="true" size={16} />
          </Link>
        </header>
        {!focus && musicNav}
        {!focus && (
          // Three intent-based starts (session 353). Each links an existing
          // public destination; Browse everything is the unrestricted way out.
          <nav className="discover-intent" aria-label="Start by what you want to do">
            <span className="discover-intent__lead">Start with:</span>
            <Link className="discover-intent__choice" to="/calendar">
              <Icon icon={calendarDateIcon} aria-hidden="true" className="discover-intent__icon" />
              <strong>Going out</strong>
              <span>Tonight&apos;s socials and live music</span>
            </Link>
            <Link className="discover-intent__choice" to="/instructors">
              <Icon icon={bookIcon} aria-hidden="true" className="discover-intent__icon" />
              <strong>Learning</strong>
              <span>Classes, private lessons and schools</span>
            </Link>
            <Link className="discover-intent__choice" to={metro ? entityHref({ kind: "city", slug: metro }) : "/discover"}>
              <Icon icon={mapPointIcon} aria-hidden="true" className="discover-intent__icon" />
              <strong>Finding a community</strong>
              <span>{metroName ? `People and places in ${metroName}` : "People and places near you"}</span>
            </Link>
            <Link className="discover-intent__browse" to="/discover">
              <Icon icon={compassIcon} aria-hidden="true" className="discover-intent__icon" />
              Browse everything
              <ArrowRight aria-hidden="true" size={16} />
            </Link>
          </nav>
        )}
        <div className="discover-scene__picker" role="group" aria-label="Show the scene for a city">
          <span className="discover-scene__picker-lead">Browse now:</span>
          {activeCities.activeMetros.map((entry) => (
            <button key={entry.slug} type="button" className="discover-chip" aria-pressed={entry.slug === metro} onClick={() => chooseMetro(entry.slug)}>
              {entry.slug === metro && <Icon icon={mapPointIcon} aria-hidden="true" className="discover-chip__icon" />}
              {entry.name}
            </button>
          ))}
          <button type="button" className="discover-chip" aria-pressed={!metro && !choosing} onClick={showEverywhere}>
            {!metro && !choosing && <Icon icon={globalIcon} aria-hidden="true" className="discover-chip__icon" />}
            All cities
          </button>
        </div>
        {(activeCities.error || activeCities.loadFailed) ? (
          <div className="discover-chapter__state" role="alert">
            <p>We couldn’t load cities with upcoming nights.</p>
            <Button ref={cityRetryRef} variant="secondary" loading={activeCities.fetching} loadingLabel="Trying again…" onClick={retryCities}>
              Try again
            </Button>
          </div>
        ) : activeCities.loading ? (
          <p role="status">Loading cities with upcoming nights…</p>
        ) : activeCities.activeMetros.length === 0 ? (
          <p role="status">No cities have upcoming nights right now. You can still browse the directory.</p>
        ) : null}

        <div className="discover-scene__chapters" key={`${choosing ? "choosing" : (metro ?? "everywhere")}:${focus ?? "all"}`}>
          {!focus ? (
            <>
              <Chapter kind="local-artists" title="Local artists" note="Instructors, DJs, and performers." layout="artists" limit={6}
                shelf={combineShelves([shelves.instructor, shelves.dj, shelves.artist], 6)} {...shared}>
                {(entities) => <ArtistRail entities={entities} />}
              </Chapter>
              <Chapter kind="places" title="Schools & venues" note="Find somewhere to learn or dance." layout="places" limit={8}
                shelf={combineShelves([shelves.school, shelves.venue], 8)} {...shared}>
                {(entities) => <PlaceGrid entities={entities} />}
              </Chapter>
            </>
          ) : (focus === "school" || focus === "venue") ? (
            <Chapter kind={focus} title={focus === "school" ? "Schools" : "Venues"}
              note={focus === "school" ? "Studios with classes, levels, and bootcamps." : "The rooms where the socials happen."}
              layout="places" limit={8} shelf={shelves[focus]} {...shared}>
              {(entities) => <PlaceGrid entities={entities} />}
            </Chapter>
          ) : (focus === "instructor" || focus === "dj" || focus === "artist") ? (
            <Chapter kind={focus} title={ENTITY_LABELS[focus]} note={`Browse listed ${ENTITY_COLLECTIONS[focus]}.`}
              layout="artists" limit={12} shelf={shelves[focus]} {...shared}>
              {(entities) => <ArtistRail entities={entities} />}
            </Chapter>
          ) : null}

          {(show("organizer") || show("series")) && <div className="discover-scene__hosts">
            {show("organizer") && <Chapter kind="organizer" title="Organizers" note="The people who put the nights on." layout="compact" limit={6} shelf={shelves.organizer} {...shared}>
              {(entities) => <CompactList entities={entities} />}
            </Chapter>}
            {show("series") && <Chapter kind="series" title="Series" note="Nights that come back." layout="compact" limit={6} shelf={shelves.series} {...shared}>
              {(entities) => <CompactList entities={entities} />}
            </Chapter>}
          </div>}

          {extraKind && extra[0] && (
            <Chapter kind={extraKind} title={ENTITY_LABELS[extraKind]} note={`Every listed ${ENTITY_COLLECTIONS[extraKind]}.`} layout="compact" limit={24} shelf={toShelf(extra[0], extra[1], metro, metros)} {...shared}>
              {(entities) => <CompactList entities={entities} />}
            </Chapter>
          )}
        </div>
      </section>

      {show("style") && (styles.isPending || styles.error || (styles.data?.length ?? 0) > 0) && (
        <section className="discover-styles" aria-labelledby="discover-styles-title" aria-busy={styles.isPending}>
          <header className="discover-styles__head">
            <h2 id="discover-styles-title" className="discover-styles__title">Browse by style</h2>
            <AllLink to={ENTITY_DIRECTORY_PATHS.style}>All dance styles</AllLink>
          </header>
          {styles.isPending ? (
            <SkeletonList variant="pills" count={6} />
          ) : styles.error ? (
            <ChapterState message="We couldn’t load dance styles." onRetry={() => void styles.refetch()} />
          ) : (
            <ul className="discover-pills">
              {styles.data?.map((entity) => <li key={entity.id}><Link className="discover-pill" to={entityHref(entity)}>{entity.name}</Link></li>)}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
