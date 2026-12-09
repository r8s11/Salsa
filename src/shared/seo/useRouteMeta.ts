import { useDocumentMeta } from "./useDocumentMeta";
import { canonicalUrl } from "../../utils/seo";
import routeMeta from "./routeMeta.json";

type RouteMetaMap = typeof routeMeta;

/** routeMeta.json keys that name a single page; the rest are per-metro lists. */
type StaticRouteKey = {
  [Key in keyof RouteMetaMap]: RouteMetaMap[Key] extends { path: string } ? Key : never;
}[keyof RouteMetaMap];

/**
 * Title, description and canonical for a static public route, read from
 * routeMeta.json. Pages with per-record metadata keep calling useDocumentMeta
 * directly.
 */
export function useRouteMeta(page: StaticRouteKey) {
  const meta = routeMeta[page];
  useDocumentMeta({ ...meta, canonical: canonicalUrl(meta.path) });
}
