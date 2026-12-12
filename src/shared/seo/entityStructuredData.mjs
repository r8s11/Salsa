// A venue is a performing-arts space; the subtype is still a Place, so the
// place-only fields (containedInPlace) stay correct. The playbook allows either.
const KINDS = {
  venue: { prefix: "v", type: "PerformingArtsTheater", place: true },
  school: { prefix: "s", type: "EducationalOrganization" },
  instructor: { prefix: "i", type: "Person" },
  dj: { prefix: "dj", type: "Person" },
  artist: { prefix: "a", type: "Person" },
};
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const text = (value) => typeof value === "string" ? value.trim() : "";

function httpUrl(value) {
  try {
    const url = new URL(text(value));
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

function originUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.origin : null;
  } catch {
    return null;
  }
}

/** Builds structured data solely from the public entity detail projection. */
export function buildEntityStructuredData(detail, origin) {
  const base = originUrl(origin);
  if (!base) return null;
  const entity = detail?.entity;
  const kind = Object.hasOwn(KINDS, entity?.kind) ? KINDS[entity.kind] : null;
  const name = text(entity?.kind === "dj" && detail.dj_profile?.display_name) || text(entity?.name);
  if (!kind || !SLUG.test(entity.slug ?? "") || !name) return null;

  const profile = entity.kind === "dj" ? detail.dj_profile : null;
  const url = `${base}/${kind.prefix}/${encodeURIComponent(entity.slug)}`;
  const image = httpUrl(entity.image_url) ?? httpUrl(profile?.cover_image_url);
  const description = text(profile?.tagline) || text(entity.description);
  const sameAs = [...new Set([entity.website, entity.instagram, ...Object.values(profile?.social_links ?? {})].map(httpUrl).filter(Boolean))];
  const city = text(entity.city);
  const metro = city ? {
    "@type": "Place", name: city,
    ...(SLUG.test(entity.metro_slug ?? "") && { url: `${base}/events/${entity.metro_slug}` }),
  } : null;
  const address = {
    "@type": "PostalAddress",

    ...(text(entity.address) && { streetAddress: text(entity.address) }),
    ...(city && { addressLocality: city }),
    ...(text(entity.state_region) && { addressRegion: text(entity.state_region) }),
    ...(text(entity.country) && { addressCountry: text(entity.country) }),
  };
  const upcoming = (Array.isArray(detail.upcoming) ? detail.upcoming : []).filter((event) =>
    (event.status == null || event.status === "approved") && UUID.test(event.id ?? "") &&
    text(event.title) && Number.isFinite(Date.parse(event.event_date)) && Date.parse(event.event_date) >= Date.now(),
  ).slice(0, 10).map((event) => ({
    "@type": "DanceEvent", name: text(event.title), startDate: event.event_date,
    url: `${base}/events/${SLUG.test(event.slug ?? "") ? event.slug : event.id}`,
    ...(text(event.location) && { location: { "@type": "Place", name: text(event.location) } }),
  }));

  return {
    "@context": "https://schema.org", "@type": kind.type, name, url,
    ...(entity.kind === "dj" && name !== text(entity.name) && { alternateName: text(entity.name) }),
    ...(entity.kind === "dj" && { jobTitle: "DJ" }),
    ...(description && { description }),
    ...(image && { image }),
    ...(sameAs.length && { sameAs }),
    ...(Object.keys(address).length > 1 && { address }),
    ...(metro && (kind.type === "Person" ? { homeLocation: metro } : kind.place ? { containedInPlace: metro } : { location: metro })),
    ...(upcoming.length && (kind.type === "Person" ? { performerIn: upcoming } : { event: upcoming })),
  };
}
