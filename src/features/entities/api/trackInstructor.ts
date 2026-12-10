import { supabase } from "../../../lib/supabase";
import { hasPrivacySignal } from "../../../shared/analytics/privacySignal";

type InstructorMetric = "view" | "appearance" | "book_click";
type SourceCategory =
  | "direct_or_unknown"
  | "directory"
  | "school_page"
  | "search_engine"
  | "social"
  | "other_site"
  | "na";


/** Hosts treated as search engines or social sources for source classification. */
const SEARCH_ENGINE_HOSTS = ["google.com", "bing.com", "duckduckgo.com", "yahoo.com", "aol.com", "ask.com"];
const SOCIAL_HOSTS = ["facebook.com", "instagram.com", "x.com", "twitter.com", "tiktok.com", "pinterest.com", "reddit.com"];

/** Last in-app pathname, used to classify the source when there is no external referrer. */
let lastPathname = typeof location !== "undefined" ? location.pathname : "";

/** Classify the source of a profile visit into a closed category. Reads only the
 * document.referrer host and the previous in-app pathname; never query strings,
 * fragments or UTM values. Returns "na" for non-view metrics. */
export function classifySource(referrer: string): SourceCategory {
  if (referrer) {
    try {
      const url = new URL(referrer);
      const host = url.hostname.replace(/^www\./, "");
      if (host === location.hostname) {
        // Same-site referrer: classify by pathname only.
        const path = url.pathname;
        if (path === "/instructors" || path.startsWith("/instructors/")) return "directory";
        if (path.startsWith("/s/")) return "school_page";
        return "other_site";
      }
      // External host: classify by known host.
      if (SEARCH_ENGINE_HOSTS.some((s) => host.endsWith(s))) return "search_engine";
      if (SOCIAL_HOSTS.some((s) => host.endsWith(s))) return "social";
      return "other_site";
    } catch {
      return "other_site";
    }
  }
  // No external referrer: classify from the previous in-app pathname.
  if (lastPathname === "/instructors" || lastPathname.startsWith("/instructors/")) return "directory";
  if (lastPathname.startsWith("/s/")) return "school_page";
  return "direct_or_unknown";
}

/** Remember the current pathname so the next tracking call can classify the source
 * from the in-app previous path. */
export function rememberPathname(pathname: string): void {
  lastPathname = pathname;
}

let instructorClientId: string | undefined;

/** Test-only: reset module-level client id and last pathname between tests. */
export function __resetClientIdForTesting(): void {
  instructorClientId = undefined;
  lastPathname = typeof location !== "undefined" ? location.pathname : "";
}
export function trackInstructor(
  slug: string,
  metric: InstructorMetric,
  source: SourceCategory
): void {
  try {
    if (hasPrivacySignal()) return;
    if (!instructorClientId) {
      const key = "salsa.instructor-visitor";
      instructorClientId = crypto.randomUUID();
      try {
        const saved = localStorage.getItem(key);
        if (saved && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(saved)) {
          instructorClientId = saved;
        } else {
          localStorage.setItem(key, instructorClientId);
        }
      } catch {
        // Keep the ID in memory if storage is disabled.
      }
    }
    void supabase.rpc("instructor_track", {
      p_slug: slug,
      p_metric: metric,
      p_source: source,
      p_client_id: instructorClientId,
    });
  } catch {
    // Metrics must not interfere with the action.
  }
}

/** Track a batch of appearance slugs from one rendered directory results page.
 * Slugs only, at most 50 (matching the directory page size), source always 'na'. */
export function trackInstructorBatch(slugs: string[]): void {
  try {
    if (hasPrivacySignal()) return;
    if (!instructorClientId) {
      const key = "salsa.instructor-visitor";
      instructorClientId = crypto.randomUUID();
      try {
        const saved = localStorage.getItem(key);
        if (saved && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(saved)) {
          instructorClientId = saved;
        } else {
          localStorage.setItem(key, instructorClientId);
        }
      } catch {
        // Keep the ID in memory if storage is disabled.
      }
    }
    void supabase.rpc("instructor_track_batch", {
      p_slugs: slugs,
      p_source: "na",
      p_client_id: instructorClientId,
    });
  } catch {
    // Metrics must not interfere with the action.
  }
}
