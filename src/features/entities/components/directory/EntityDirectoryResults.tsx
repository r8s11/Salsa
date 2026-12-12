import { useEffect } from "react";
import "temporal-polyfill/global";
import { Link, useLocation } from "react-router-dom";
import type { DirectorySearch, EntityDirectory, TeachingCriterion } from "../../hooks/useEntityDirectory";
import { useDanceStyleOptions } from "../../../workspaces/hooks/useDanceStyleOptions";
import { useMetros } from "../../../metros/hooks/useMetros";
import { NYC_SUBLOCATIONS, subLocationLabel } from "../../../metros/model/sublocation";
import { AUDIENCE_LABELS, LEVEL_LABELS, SERVICE_LABELS, SPECIALTY_LABELS, LANGUAGE_OPTIONS, hasTeachingCriteria, type TeachingCriteria } from "../../model/teaching";
import { ENTITY_LABELS, entityHref, type PublicEntityRef } from "../../model";
import type { InstructorTrustLabels } from "../../model/trustLabels";
import { useInstructorTrustLabels } from "../../hooks/useInstructorTrustLabels";
import TrustLabels from "@/components/profile/TrustLabels";
import { eventSummaryTimeZone } from "../../model/format";
import { InstructorPortrait } from "../profiles/instructor/InstructorPortrait";
import { SaveInstructor } from "../../../instructor-saves/components/SaveInstructor";
import { rememberPathname, trackInstructorBatch } from "../../api/trackInstructor";

/** "Tue, Dec 1" in the event's own zone (metro), never the viewer's. */
function eventDay(value: string, metro: string | null): string | null {
  try {
    return Temporal.Instant.from(value)
      .toZonedDateTimeISO(eventSummaryTimeZone({ city: metro ?? "" }))
      .toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric" });
  } catch {
    return null;
  }
}

/**
 * `teaching` travels to the profile in history state, never in its URL, so the
 * inquiry form can preselect what the student searched for without the search
 * landing in shared links or page-view analytics.
 */
export function InstructorCard({ entity, heading: Heading = "h2", teaching, trust }: { entity: PublicEntityRef; heading?: "h2" | "h3"; teaching?: TeachingCriteria; trust?: InstructorTrustLabels | null }) {
  return (
    <div className="entity-directory__teacher-card">
      <Link className="entity-directory__teacher" to={entityHref(entity)} state={teaching ? { teaching } : undefined}>
        <InstructorPortrait name={entity.name} imageUrl={entity.image_url} />
        <Heading className="entity-directory__teacher-name">{entity.name}</Heading>
        {entity.city && <span className="entity-directory__teacher-city">{entity.city.replace(/-/g, " ")}</span>}
      </Link>
      <TrustLabels labels={trust} className="pf-trust--compact" />
      <SaveInstructor instructorId={entity.id} label="Save instructor" />
    </div>
  );
}

/** `showKind` off on typed directory pages, where every card is the same kind. */
export function EntityCard({ entity, heading: Heading = "h2", showKind = true }: { entity: PublicEntityRef; heading?: "h2" | "h3"; showKind?: boolean }) {
  return (
    <Link className="entity-directory__result-link" to={entityHref(entity)}>
      {entity.image_url && <img src={entity.image_url} alt="" loading="lazy" />}
      <span className="entity-directory__result-copy">
        {showKind && <span className="entity-directory__result-kind">{ENTITY_LABELS[entity.kind]}</span>}
        <Heading className="entity-directory__result-name">{entity.name}</Heading>
        {entity.kind === "event" && entity.event_date && <span className="entity-directory__result-date">{eventDay(entity.event_date, entity.city)}</span>}
        {entity.kind === "school" && entity.borough && <span className="entity-directory__result-city">NYC · {subLocationLabel(entity.borough)}</span>}
        {entity.city && <span className="entity-directory__result-city">{entity.city.replace(/-/g, " ")}</span>}
        {entity.description && <span className="entity-directory__result-description">{entity.description}</span>}
      </span>
    </Link>
  );
}

type Props = {
  label: string;
  resultLabel: string;
  directory: EntityDirectory;
};

/** Each active instructor criterion, in words, for the no-match state. */
function criteriaLabels(search: DirectorySearch, styleName: (slug: string) => string, metroName: (slug: string) => string) {
  const teaching = search.teaching ?? {};
  const rows: { key: TeachingCriterion; label: string }[] = [];
  if (search.query) rows.push({ key: "query", label: `Name: ${search.query}` });
  if (search.city) rows.push({ key: "city", label: `City: ${metroName(search.city)}` });
  if (teaching.school) rows.push({ key: "school", label: `School: ${teaching.school}` });
  if (teaching.service) rows.push({ key: "service", label: `Lesson: ${SERVICE_LABELS[teaching.service]}` });
  if (teaching.style) rows.push({ key: "style", label: `Style: ${styleName(teaching.style)}` });
  if (teaching.specialty) rows.push({ key: "specialty", label: `Specialty: ${SPECIALTY_LABELS[teaching.specialty] ?? teaching.specialty}` });
  if (teaching.level) rows.push({ key: "level", label: `Level: ${LEVEL_LABELS[teaching.level]}` });
  if (teaching.language) rows.push({ key: "language", label: `Language: ${LANGUAGE_OPTIONS.find((l) => l.code === teaching.language)?.name ?? teaching.language}` });
  if (teaching.audience) rows.push({ key: "audience", label: AUDIENCE_LABELS[teaching.audience] });
  if (teaching.delivery) rows.push({ key: "delivery", label: teaching.delivery === "virtual" ? "Virtual" : "In person" });
  if (teaching.date) rows.push({ key: "date", label: `When: ${teaching.date}${teaching.time ? ` at ${teaching.time}` : ""}` });
  if (teaching.accepting) rows.push({ key: "accepting", label: "Accepting new inquiries" });
  return rows;
}

/** No instructor fits every criterion: say which ones are set and let each be removed on its own. */
function ActiveCriteria({ directory }: { directory: EntityDirectory }) {
  const styles = useDanceStyleOptions();
  const { metros } = useMetros();
  const rows = criteriaLabels(
    directory.search,
    (slug) => styles.data?.find((style) => style.slug === slug)?.name ?? slug,
    (slug) => metros.find((metro) => metro.slug === slug)?.name ?? slug,
  );
  return (
    <div className="entity-directory__state entity-directory__nomatch">
      <p>No instructors match every choice. Remove one to see more; the others stay.</p>
      <ul className="entity-directory__criteria" aria-label="Your choices">
        {rows.map(({ key, label }) => (
          <li key={key}>
            <span>{label}</span>
            <button type="button" className="ui-button ui-button--secondary" aria-label={`Remove ${label}`} onClick={(event) => {
              // The button leaves with its criterion; keep keyboard focus on the results.
              const results = event.currentTarget.closest<HTMLElement>(".entity-directory__results");
              directory.removeCriterion(key);
              requestAnimationFrame(() => results?.focus());
            }}>
              Remove
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function EntityDirectoryResults({ label, resultLabel, directory }: Props) {
  const { entities: data, isPending, error, offset, pageSize, retry } = directory;
  // The router's URL with only `from` changed, so filters and page survive a click.
  const { pathname, search } = useLocation();
  const pageHref = (from: number) => {
    const next = new URLSearchParams(search);
    if (from > 0) next.set("from", String(from));
    else next.delete("from");
    const query = next.toString();
    return `${pathname}${query ? `?${query}` : ""}`;
  };
  const roster = data.length > 0 && data.every((entity) => entity.kind === "instructor");
  // One bulk read for the whole page; a non-roster page asks for nothing.
  const { data: trustRows } = useInstructorTrustLabels(roster ? data.map((entity) => entity.slug) : []);
  const trustBySlug = new Map((trustRows ?? []).map((row) => [row.slug, row]));
  const groupNYCSchools = directory.search.kind === "school" && directory.search.city === "new-york-city" && !directory.search.borough;
  const groups = groupNYCSchools
    ? [...NYC_SUBLOCATIONS.map((borough) => ({ key: borough.slug, label: borough.name, rows: data.filter((entity) => entity.borough === borough.slug) })),
       { key: "unassigned", label: "Borough not assigned", rows: data.filter((entity) => !entity.borough) }].filter((group) => group.rows.length > 0)
    : [];

  useEffect(() => {
    if (directory.search.kind === "instructor" && data.length > 0) {
      const slugs = data.filter((e) => e.kind === "instructor").map((e) => e.slug).filter(Boolean);
      if (slugs.length > 0) {
        trackInstructorBatch(slugs);
        rememberPathname(location.pathname);
      }
    }
  }, [directory, data]);

  // One settled summary for screen readers, outside the card list. The region
  // itself is not a live region: it would read every card on each update.
  const settledStatus = isPending || error ? ""
    : data.length === 0 ? `No ${resultLabel} found.`
      : `Showing ${offset + 1}–${offset + data.length}`;

  return (
    <>
    <p className="entity-directory__sr-status" role="status">{settledStatus}</p>
    <section className="entity-directory__results" aria-label={label} aria-busy={isPending} tabIndex={-1}>
      {isPending ? (
        <>
          <p className="entity-directory__loading" role="status">Loading {resultLabel}…</p>
          <ul className="entity-directory__grid" aria-hidden="true">
            {Array.from({ length: 6 }, (_, index) => <li key={index} className="entity-directory__skeleton" />)}
          </ul>
        </>
      ) : error ? (
        <div className="entity-directory__state" role="alert">
          <p>We couldn’t load these {resultLabel}.</p>
          <button type="button" className="ui-button ui-button--secondary" onClick={retry}>Try again</button>
        </div>
      ) : data.length === 0 ? (
        directory.search.kind === "instructor" && hasTeachingCriteria(directory.search.teaching) ? (
          <ActiveCriteria directory={directory} />
        ) : (
          <p className="entity-directory__state">No {resultLabel} found. Try another name or city.</p>
        )
      ) : (
        <>
          {groupNYCSchools ? (
            <div className="entity-directory__borough-groups">
              {groups.map((group) => (
                <section key={group.key} aria-label={group.label}>
                  <h2>{group.label}</h2>
                  <ul className="entity-directory__grid">
                    {group.rows.map((entity) => <li key={entity.id}><EntityCard entity={entity} heading="h3" showKind={false} /></li>)}
                  </ul>
                </section>
              ))}
            </div>
          ) : (
            <ul className={roster ? "entity-directory__roster" : "entity-directory__grid"}>
              {data.map((entity) => (
                <li key={`${entity.kind}:${entity.id}`}>{roster
                  ? <InstructorCard entity={entity} teaching={hasTeachingCriteria(directory.search.teaching) ? directory.search.teaching : undefined} trust={trustBySlug.get(entity.slug) ?? null} />
                  : <EntityCard entity={entity} showKind={false} />}</li>
              ))}
            </ul>
          )}
          {/* Real links, not buttons: a crawler with no JavaScript can follow
              them, and the page lives in the URL (`?from=`). `rel` marks the
              direction; the disabled state is an absent link. */}
          <nav className="entity-directory__pagination" aria-label="Directory pages">
            {offset > 0 ? (
              <Link className="ui-button ui-button--secondary" rel="prev" to={pageHref(Math.max(0, offset - pageSize))}>Previous</Link>
            ) : (
              <span className="ui-button ui-button--secondary" aria-disabled="true">Previous</span>
            )}
            <span>Showing {offset + 1}–{offset + data.length}</span>
            {data.length >= pageSize ? (
              <Link className="ui-button ui-button--secondary" rel="next" to={pageHref(offset + pageSize)}>Next</Link>
            ) : (
              <span className="ui-button ui-button--secondary" aria-disabled="true">Next</span>
            )}
          </nav>
        </>
      )}
    </section>
    </>
  );
}
