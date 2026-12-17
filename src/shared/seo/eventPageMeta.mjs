// One head for a public event page: the title, description, canonical URL,
// robots directive, social image and answer summary, all from the same
// canonical facts. The client page and the build-time prerenderer both call
// this, so the loaded page and the static HTML cannot disagree.
import { isPastEvent, publicEventPath } from "./publicPaths.mjs";
import { resolveEventZone } from "./eventReadiness.mjs";
import { eventAnswerSummary } from "./eventAnswers.mjs";
import { eventMetaDescription, eventMetaTitle } from "./pageMeta.mjs";
import { STRUCTURED_DATA_ORIGIN, eventFlyerUrls } from "./eventStructuredData.mjs";

/**
 * The page's head values for one event.
 *
 * The display zone is the event's own (event, series, venue, then metro), the
 * same resolution the page uses, so a Los Angeles night is titled with its Los
 * Angeles date instead of an Eastern one. An event with no routable URL, or a
 * one-off night that has passed, is `noindex, follow` exactly as the build
 * leaves it out of the sitemap.
 */
export function eventPageHead(event, { now = Date.now() } = {}) {
  const path = publicEventPath(event);
  const zone = resolveEventZone(event).value ?? undefined;
  const image = eventFlyerUrls(event)[0] ?? eventPosterUrl(event);
  return {
    path,
    title: eventMetaTitle(event, zone),
    description: eventMetaDescription(event, zone),
    canonical: path ? `${STRUCTURED_DATA_ORIGIN}${path}` : undefined,
    robots: path && !isPastEvent(event, now) ? "index, follow" : "noindex, follow",
    image,
    answerSummary: eventAnswerSummary(event),
  };
}

/** The poster is a social image only; it is never listed as one of the event's flyers. */
function eventPosterUrl(event) {
  try {
    const url = new URL(typeof event?.poster_image_url === "string" ? event.poster_image_url.trim() : "");
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : undefined;
  } catch {
    return undefined;
  }
}
