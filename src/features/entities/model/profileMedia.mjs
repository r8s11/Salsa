// The profile flyer gallery, shared by the app and the prerenderer so the
// anonymous HTML and the loaded page list the same images.
//
// Only the public detail is read (its own upcoming and past events), so an
// unapproved or private flyer cannot appear here. The entity photo is left out
// because it already fills the hero. The caption names the night and its date
// when known, never "flyer" or a file name.

export const STRIP_LIMIT = 5;

const DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** @returns {{src: string, alt: string, to?: string}[]} */
export function profileMedia({ entity, upcoming, past }) {
  const seen = new Set(entity.image_url ? [entity.image_url] : []);
  const media = [];
  for (const event of [...upcoming, ...past]) {
    if (!event.image_url || seen.has(event.image_url)) continue;
    seen.add(event.image_url);
    const when = event.event_date ? DATE.format(new Date(event.event_date)) : "";
    media.push({
      src: event.image_url,
      alt: `${event.title}${when ? `, ${when}` : ""}`,
      to: event.slug ? `/events/${encodeURIComponent(event.slug)}` : undefined,
    });
    if (media.length === STRIP_LIMIT) break;
  }
  return media;
}
