import type { UserRole } from "../contexts/authContextObject";

export function resolveAuthorizedDestination(role: UserRole | null): string {
  if (role === "organizer") {
    return "/host";
  }
  if (role === "admin" || role === "moderator") {
    return "/admin";
  }
  return "/profile";
}

/**
 * Callback-route destination: prefer a caller-supplied `next` path when it's
 * a safe internal path (see `isSafeInternalPath`), otherwise fall back to the
 * role-appropriate default. Reused by /auth/callback today; the same rule
 * applies to any future auth-completion route (e.g. Founder invitation
 * acceptance) so redirect handling never needs to be re-invented per flow.
 */
export function resolveCallbackDestination(role: UserRole | null, next: unknown): string {
  if (isSafeInternalPath(next)) {
    return next;
  }
  return resolveAuthorizedDestination(role);
}

// First path segments that may receive a post-authentication redirect. Auth
// routes (/auth/*, /signin) and unknown sections fall back to the role default.
const APPROVED_SECTIONS: Record<string, true> = {
  about: true,
  account: true,
  admin: true,
  calendar: true,
  cities: true,
  "community-voice": true,
  contact: true,
  "data-deletion": true,
  discover: true,
  dj: true,
  djs: true,
  e: true,
  events: true,
  founders: true,
  help: true,
  host: true,
  i: true,
  instructors: true,
  itineraries: true,
  lessons: true,
  o: true,
  onboarding: true,
  organizers: true,
  privacy: true,
  profile: true,
  s: true,
  schools: true,
  series: true,
  shop: true,
  styles: true,
  submit: true,
  u: true,
  v: true,
  venues: true,
};

const APP_ORIGIN = "https://app.invalid";

export function isSafeInternalPath(value: unknown): value is string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) {
    return false;
  }
  // Browsers treat a backslash as a slash ("/\evil.com" leaves the site), and
  // URL parsing silently drops tabs and newlines, so reject both outright.
  if (/[\\\s]/.test(value) || value.includes("://")) {
    return false;
  }
  let url: URL;
  try {
    url = new URL(value, APP_ORIGIN);
  } catch {
    return false;
  }
  if (url.origin !== APP_ORIGIN) {
    return false;
  }
  const section = url.pathname.split("/")[1];
  return section === "" || Object.prototype.hasOwnProperty.call(APPROVED_SECTIONS, section);
}
