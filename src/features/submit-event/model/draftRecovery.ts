import type { EventFormDraft } from "../../events/components/EventForm/types";

/**
 * Local recovery of an in-progress creation draft.
 *
 * The server keeps partial drafts (520: a partially filled event saved through
 * the organizer/moderator RPCs), but a person who refreshes or comes back has
 * no event row yet to reopen. This keeps the unsaved form too, so returning
 * continues exactly where they left off, with the same field values.
 *
 * It is a cache, not a source of truth: it is written after a change settles,
 * dropped on a successful submit, and expires, so a stale draft never
 * outlives the reason to return. Only organizer-authored form content is kept;
 * nothing about another person's data.
 */

export const DRAFT_STORAGE_KEY = "salsa.event-creation-draft";
/** A draft older than this is stale: the city or event data may have moved on. */
export const DRAFT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export type StoredDraft = { savedAt: number; form: EventFormDraft };

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null; // storage disabled (private mode, policy)
  }
}

/**
 * A draft is worth keeping only once it says something: a blank form is the
 * starting state, not work to recover.
 */
export function isDraftWorthKeeping(form: EventFormDraft): boolean {
  return [form.title, form.description, form.location, form.address, form.event_date].some(
    (value) => typeof value === "string" && value.trim() !== ""
  ) || form.dance_styles.length > 0;
}

export function saveDraft(form: EventFormDraft, now = Date.now()): void {
  const store = storage();
  if (!store) return;
  try {
    if (!isDraftWorthKeeping(form)) {
      store.removeItem(DRAFT_STORAGE_KEY);
      return;
    }
    store.setItem(DRAFT_STORAGE_KEY, JSON.stringify({ savedAt: now, form } satisfies StoredDraft));
  } catch {
    /* quota or disabled: recovery is best effort and never blocks the form */
  }
}

/**
 * The saved draft, merged over the current defaults so a field added to the
 * form since the draft was written still has a value, and a field the draft
 * has wins. An expired or unreadable draft is discarded.
 */
export function loadDraft(
  defaults: EventFormDraft,
  now = Date.now()
): { form: EventFormDraft; savedAt: number } | null {
  const store = storage();
  if (!store) return null;
  try {
    const raw = store.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredDraft>;
    if (
      typeof parsed.savedAt !== "number" ||
      now - parsed.savedAt > DRAFT_MAX_AGE_MS ||
      typeof parsed.form !== "object" ||
      parsed.form === null
    ) {
      store.removeItem(DRAFT_STORAGE_KEY);
      return null;
    }
    return { form: { ...defaults, ...parsed.form }, savedAt: parsed.savedAt };
  } catch {
    return null;
  }
}

export function clearDraft(): void {
  storage()?.removeItem(DRAFT_STORAGE_KEY);
}
