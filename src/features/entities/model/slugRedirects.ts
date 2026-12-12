// Historical public entity slugs that should still reach their page.
//
// A rename changes an entity's slug and every backlink to the old one breaks.
// This registry recovers them with a one-hop permanent redirect, but only from
// an authoritative mapping: a rename proven by the same entity id before and
// after (an admin record or a migration that renamed the slug). Never add an
// entry by guessing which page an old URL "probably" meant.
//
// Rules:
// - One hop only. A target that is itself a key is rejected, so a chain can
//   never loop or redirect twice.
// - Old and new slugs are lowercase, like the database.
// - A withdrawn entity keeps its 404: the mapping sends the visitor to the
//   canonical URL, and the target page decides whether the entity is public.
//
// Prefixes are the public ones in ENTITY_PATHS (src/features/entities/model).
export const SLUG_REDIRECTS: Readonly<Record<string, string>> = {
  // "venue:old-slug": "new-slug",
};
// The dev database has no record of any entity rename (no slug-history table or
// column, checked 2026-12-12), so no entry is added without an authoritative one.

/**
 * The current slug for a historical one, or null when there is no mapping.
 * `kind` is the directory kind ("venue", "instructor", ...).
 */
export function resolveSlugRedirect(kind: string, slug: string): string | null {
  const key = `${kind}:${slug.toLowerCase()}`;
  const target = SLUG_REDIRECTS[key];
  if (!target) return null;
  // One hop: refuse a target that would redirect again.
  if (SLUG_REDIRECTS[`${kind}:${target.toLowerCase()}`]) return null;
  return target;
}

/**
 * Problems in the registry, for a test instead of a runtime surprise. Empty
 * means every entry is a single, lowercase hop.
 */
export function slugRedirectProblems(
  registry: Readonly<Record<string, string>> = SLUG_REDIRECTS
): string[] {
  const problems: string[] = [];
  const keys = new Set(Object.keys(registry));
  for (const [key, target] of Object.entries(registry)) {
    const [kind, slug] = key.split(":");
    if (!kind || !slug) problems.push(`${key}: expected "kind:slug"`);
    if (key !== key.toLowerCase() || target !== target.toLowerCase()) problems.push(`${key}: not lowercase`);
    if (slug === target) problems.push(`${key}: redirects to itself`);
    if (keys.has(`${kind}:${target}`)) problems.push(`${key}: chains to ${kind}:${target} (one hop only)`);
  }
  return problems;
}
