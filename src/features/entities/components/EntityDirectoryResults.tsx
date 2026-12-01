import "temporal-polyfill/global";
import { Link } from "react-router-dom";
import type { EntityDirectory } from "../hooks/useEntityDirectory";
import { ENTITY_LABELS, entityHref, type PublicEntityRef } from "../model";
import { eventSummaryTimeZone } from "../format";
import { InstructorPortrait } from "./InstructorPortrait";
import { NYC_SUBLOCATIONS, subLocationLabel } from "../../metros/model/sublocation";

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

export function InstructorCard({ entity, heading: Heading = "h2" }: { entity: PublicEntityRef; heading?: "h2" | "h3" }) {
  return (
    <Link className="entity-directory__teacher" to={entityHref(entity)}>
      <InstructorPortrait name={entity.name} imageUrl={entity.image_url} />
      <Heading className="entity-directory__teacher-name">{entity.name}</Heading>
      {entity.city && <span className="entity-directory__teacher-city">{entity.city.replace(/-/g, " ")}</span>}
    </Link>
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

export function EntityDirectoryResults({ label, resultLabel, directory }: Props) {
  const { entities: data, isPending, error, offset, pageSize, retry, setOffset } = directory;
  const roster = data.length > 0 && data.every((entity) => entity.kind === "instructor");
  const groupNYCSchools = directory.search.kind === "school" && directory.search.city === "new-york-city" && !directory.search.borough;
  const groups = groupNYCSchools
    ? [...NYC_SUBLOCATIONS.map((borough) => ({ key: borough.slug, label: borough.name, rows: data.filter((entity) => entity.borough === borough.slug) })),
       { key: "unassigned", label: "Borough not assigned", rows: data.filter((entity) => !entity.borough) }].filter((group) => group.rows.length > 0)
    : [];
  return (
    <section className="entity-directory__results" aria-label={label} aria-live="polite" aria-busy={isPending}>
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
        <p className="entity-directory__state">No {resultLabel} found. Try another name or city.</p>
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
                <li key={`${entity.kind}:${entity.id}`}>{roster ? <InstructorCard entity={entity} /> : <EntityCard entity={entity} showKind={false} />}</li>
              ))}
            </ul>
          )}
          <nav className="entity-directory__pagination" aria-label="Directory pages">
            <button type="button" className="ui-button ui-button--secondary" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - pageSize))}>Previous</button>
            <span>Showing {offset + 1}–{offset + data.length}</span>
            <button type="button" className="ui-button ui-button--secondary" disabled={data.length < pageSize} onClick={() => setOffset(offset + pageSize)}>Next</button>
          </nav>
        </>
      )}
    </section>
  );
}
