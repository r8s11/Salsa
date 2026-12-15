import { supabase } from "../../lib/supabase";
import {
  ENTITY_KINDS,
  hasEntityCandidates,
  emptyEntityReview,
  normalizeEntityCandidates,
  parseEntityMatches,
  parseEntityReview,
  type EntityCandidates,
  type EntityKind,
  type EntityMatch,
  type EntityReview,
  type EntityReviewItem,
} from "./entityReview";

const RECONCILE_ERROR = "We couldn't match the names on this flyer. Please try again.";
const SEARCH_ERROR = "We couldn't search right now. Please try again.";
const MIN_QUERY_LENGTH = 2;
const MAX_QUERY_LENGTH = 120;

/** Keeps the text the user sent: the server decides matches, never the wording. */
function withSentCandidate(
  received: EntityReviewItem | null,
  sent: EntityCandidates["venue"]
): EntityReviewItem | null {
  return received && sent ? { ...received, candidate: sent } : received;
}

/**
 * Asks the backend (`reconcile_flyer_entities`, the only matcher) how each
 * candidate relates to canonical records. Candidates are normalized first and
 * nothing is sent when none remain. The review comes back with decisions the
 * server could settle deterministically; everything else is `pending`.
 */
export async function reconcileEntities(candidates: EntityCandidates): Promise<EntityReview> {
  const sent = normalizeEntityCandidates(candidates);
  if (!hasEntityCandidates(sent)) return emptyEntityReview();

  let review: EntityReview;
  try {
    const { data, error } = await supabase.rpc("reconcile_flyer_entities", { p_candidates: sent });
    if (error) throw new Error(RECONCILE_ERROR);
    review = parseEntityReview(data);
  } catch {
    throw new Error(RECONCILE_ERROR);
  }

  return {
    venue: withSentCandidate(review.venue, sent.venue),
    organizer: withSentCandidate(review.organizer, sent.organizer),
    instructors:
      review.instructors.length === sent.instructors.length
        ? review.instructors.map((item, index) => ({ ...item, candidate: sent.instructors[index] }))
        : review.instructors,
    school: withSentCandidate(review.school, sent.school),
  };
}

/**
 * Typeahead over canonical entities of one kind (`search_flyer_entities`, public fields only).
 * Identical kind+query asks are shared across every caller (the suggest hook, the review
 * search and the admin composer each ask on their own): one RPC, in flight or settled.
 * Entries expire after 30s so a record just created in the admin is findable again without
 * a reload. Failures are not cached, so a retry asks again. Bounded with FIFO eviction;
 * results are treated as read-only by callers.
 */
const searchCache = new Map<string, { at: number; request: Promise<EntityMatch[]> }>();
const SEARCH_CACHE_MAX = 100;
const SEARCH_CACHE_TTL_MS = 30_000;

export async function searchEntityMatches(kind: EntityKind, query: string): Promise<EntityMatch[]> {
  if (!ENTITY_KINDS.includes(kind)) throw new Error("Unknown entity kind");
  const trimmed = query.trim().slice(0, MAX_QUERY_LENGTH).trim();
  if (trimmed.length < MIN_QUERY_LENGTH) return [];

  const key = `${kind}:${trimmed}`;
  const hit = searchCache.get(key);
  if (hit && Date.now() - hit.at < SEARCH_CACHE_TTL_MS) return hit.request;
  if (hit) searchCache.delete(key);

  const request = (async () => {
    try {
      const { data, error } = await supabase.rpc("search_flyer_entities", {
        p_kind: kind,
        p_query: trimmed,
      });
      if (error) throw new Error(SEARCH_ERROR);
      return parseEntityMatches(data);
    } catch {
      throw new Error(SEARCH_ERROR);
    }
  })();
  searchCache.set(key, { at: Date.now(), request });
  if (searchCache.size > SEARCH_CACHE_MAX) {
    const oldest = searchCache.keys().next().value;
    if (oldest !== undefined && oldest !== key) searchCache.delete(oldest);
  }
  request.catch(() => {
    if (searchCache.get(key)?.request === request) searchCache.delete(key);
  });
  return request;
}
