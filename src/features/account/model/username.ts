// Username rules shared by onboarding and the profile editor. The database
// enforces the same shape through check_username_available and the profiles
// username constraints (supabase/migrations/20260917000000_onboarding.sql).
export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 24;
export const USERNAME_RE = /^[A-Za-z0-9_]{3,24}$/;
export const USERNAME_FORMAT_MESSAGE = "3-24 letters, numbers, or underscores.";

/**
 * Addresses already served by the public router, so a username cannot take
 * one of them at /u/<username> without shadowing a real page.
 */
export const RESERVED_USERNAMES: ReadonlySet<string> = new Set([
  "admin",
  "moderator",
  "organizer",
  "salsa",
  "bachata",
  "salsasegura",
  "submit",
  "calendar",
  "profile",
  "account",
  "signin",
  "auth",
  "api",
  "about",
  "contact",
  "events",
]);

/** Strips every character the username rule does not allow, and caps length. */
export function sanitizeUsername(value: string): string {
  return value.replace(/[^A-Za-z0-9_]/g, "").slice(0, USERNAME_MAX_LENGTH);
}

/** Null while the value is empty or valid; the rule text when it is not. */
export function usernameFormatError(value: string): string | null {
  if (value.length === 0) return null;
  return USERNAME_RE.test(value) ? null : USERNAME_FORMAT_MESSAGE;
}

export function isReservedUsername(value: string): boolean {
  return RESERVED_USERNAMES.has(value.toLowerCase());
}
