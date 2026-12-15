import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { ENTITY_DIRECTORY_PATHS, ENTITY_LABELS, entityHref } from "../../features/entities/model";
import { LANDING_ENTITY_KINDS, useLandingEntities } from "../../features/metros/hooks/useLandingEntities";
import { useMetroName } from "../../features/metros/hooks/useMetros";
import "./MetroEntityStrip.css";

/**
 * City landing page: the approved schools, instructors, DJs and venues of one
 * metro, a few each, with a link into the full directory.
 *
 * It renders nothing when the city has no approved entity of any kind, so an
 * empty metro never becomes a thin page with headings and no content, and
 * each kind's block appears only when it has something in it.
 */
export default function MetroEntityStrip({ city }: { city: string }) {
  const { data, isLoading, error } = useLandingEntities(city);
  const metroName = useMetroName();
  const name = metroName(city) ?? "this city";
  if (isLoading || error || !data) return null;
  const kinds = LANDING_ENTITY_KINDS.filter((kind) => data[kind]?.length);
  if (kinds.length === 0) return null;

  return (
    <section className="metro-entities" aria-labelledby="metro-entities-title">
      <div className="container">
        <h2 id="metro-entities-title" className="metro-entities__title">
          Salsa in {name}: who you’ll find
        </h2>
        <div className="metro-entities__grid">
          {kinds.map((kind) => {
            const rows = data[kind] ?? [];
            return (
              <div key={kind} className="metro-entities__group">
                <h3 className="metro-entities__group-title">
                  <Link to={`${ENTITY_DIRECTORY_PATHS[kind]}?city=${encodeURIComponent(city)}`}>
                    {ENTITY_LABELS[kind]}s <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </h3>
                <ul>
                  {rows.map((entity) => (
                    <li key={entity.id}>
                      <Link to={entityHref(entity)}>{entity.name}</Link>
                      {entity.description && <span className="metro-entities__description">{entity.description}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
