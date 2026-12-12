// Which query-string combinations deserve an index entry.
//
// A crawler can reach an unbounded number of URLs by stacking filters, and
// every one of them would be a near-duplicate of the page it filters. The
// policy: a page with no filters is indexable; a small, named set of
// combinations that people share on purpose stays indexable; anything that
// multiplies (free-text search, several filters at once, a filter page crossed
// with a theme) is `noindex, follow` so its links are still crawled.
//
// This only ever adds `noindex`; it never hides a page from visitors and never
// blocks a canonical URL, which carries no query string at all.
//
// Callers decide which parameters exist on their page and pass them in.

/** Calendar params that name a shareable view on their own. */
const CALENDAR_VIEW = new Set(["type", "window", "week", "event"]);

/**
 * @param params the page's search params
 * @param options.directory true on /discover and the entity directories, where
 *   `city` alone is a plain browse and any other filter is a search
 */
export function filterCombinationRobots(
  params: URLSearchParams,
  { directory = false }: { directory?: boolean } = {}
): string | undefined {
  const entries = [...params.entries()].filter(([, value]) => value !== "");
  if (entries.length === 0) return undefined;

  const keys = new Set(entries.map(([key]) => key));
  // Free text is an unbounded space: never indexed, on any page.
  if (keys.has("q")) return "noindex, follow";

  if (directory) {
    // A plain city (or kind) browse is one page per city; a second filter
    // (borough, teaching criteria, style) is a combination.
    const browseOnly = [...keys].every((key) => key === "city" || key === "kind");
    return browseOnly ? undefined : "noindex, follow";
  }

  // Calendar: one named view is shareable, several stacked are not.
  if ([...keys].every((key) => CALENDAR_VIEW.has(key)) && keys.size === 1) return undefined;
  return "noindex, follow";
}
