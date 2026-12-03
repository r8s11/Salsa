import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BadgeCheck } from "lucide-react";
import { fetchVenueResidentDjs } from "../../api/entitiesRepo";
import { entityHref, type PublicEntityRef } from "../../model";

/**
 * DJs a venue or organizer page links to: resident DJs a venue's DJs reported (verified
 * ones marked), then DJs linked to this listing's approved events. Each is the canonical
 * /dj/:slug profile; nothing here is inferred from names.
 */
export function EntityDjLinks({ kind, slug, djs }: { kind: "venue" | "organizer"; slug: string; djs: PublicEntityRef[] }) {
  const residents = useQuery({
    queryKey: ["venue-resident-djs", slug],
    queryFn: () => fetchVenueResidentDjs(slug),
    enabled: kind === "venue",
  });
  const residentList = residents.data ?? [];
  const residentIds = new Set(residentList.map((dj) => dj.id));
  const played = djs.filter((dj) => !residentIds.has(dj.id));
  if (residentList.length === 0 && played.length === 0) return null;
  return (
    <section className="public-entity-page__djs" aria-labelledby="entity-djs-title">
      <h2 id="entity-djs-title">DJs</h2>
      {residentList.length > 0 && (
        <>
          <h3>Residencies</h3>
          <ul className="public-entity-page__related-list">
            {residentList.map((dj) => (
              <li key={dj.id}>
                <Link to={entityHref(dj)}>
                  {dj.display_name ?? dj.name}
                  <span>
                    {dj.verified && <BadgeCheck size={14} aria-hidden="true" />}
                    {[dj.status === "ongoing" ? "Resident DJ" : "Former resident", dj.schedule_note, dj.verified ? "verified" : "reported by the DJ"].filter(Boolean).join(" · ")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      {played.length > 0 && (
        <>
          <h3>{kind === "venue" ? "Played here" : "Played their events"}</h3>
          <ul className="public-entity-page__related-list">
            {played.map((dj) => (
              <li key={dj.id}>
                <Link to={entityHref(dj)}>{dj.name}<span>DJ</span></Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
