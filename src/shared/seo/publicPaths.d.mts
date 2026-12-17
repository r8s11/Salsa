export const SAFE_SLUG: RegExp;
export const EVENT_ID: RegExp;

export function isSafeSlug(value: unknown): boolean;
export function isEventId(value: unknown): boolean;
export function eventPublicPath(
  event: { id?: string | null; slug?: string | null } | null | undefined
): string | null;
export function publicEventPath(
  event: { id?: string | null; slug?: string | null; status?: string | null } | null | undefined
): string | null;
export function entityPublicPath(prefix: string, slug: string | null | undefined): string | null;
export function isPastEvent(
  event: { event_date?: string | null; recurrence?: string | null } | null | undefined,
  now?: number
): boolean;
export function canonicalSlugSegment(value: string | null | undefined): string;
