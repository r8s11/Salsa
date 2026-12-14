// First-touch attribution for this tab, held in memory only (no cookie or
// browser storage). It is persisted server-side only when the visitor signs up
// (profiles.first_touch) or submits an event (event_submissions.first_touch).
// Only campaign parameters, the referring host and the landing path are kept:
// never the full referrer URL or other query parameters, which can carry PII.

import { hasPrivacySignal } from "./privacySignal";

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;
const MAX_LENGTH = 100;

export type FirstTouch = Partial<Record<(typeof UTM_KEYS)[number], string>> & {
  referrer_host?: string;
  landing_path: string;
  captured_at: string;
};

function clean(value: string | null): string | undefined {
  const trimmed = value?.trim().slice(0, MAX_LENGTH);
  return trimmed || undefined;
}

function externalHost(referrer: string, siteHost: string): string | undefined {
  try {
    const host = new URL(referrer).host;
    return host && host !== siteHost ? clean(host) : undefined;
  } catch {
    return undefined;
  }
}

export function parseFirstTouch(url: URL, referrer: string, now = new Date()): FirstTouch | null {
  const touch: Partial<FirstTouch> = {};
  for (const key of UTM_KEYS) {
    const value = clean(url.searchParams.get(key));
    if (value) touch[key] = value;
  }
  const referrerHost = externalHost(referrer, url.host);
  if (referrerHost) touch.referrer_host = referrerHost;
  if (Object.keys(touch).length === 0) return null;
  return {
    ...touch,
    landing_path: url.pathname.slice(0, MAX_LENGTH),
    captured_at: now.toISOString(),
  };
}

/** PostHog property names for a first touch (`first_utm_source`, ...). */
export function firstTouchProperties(touch: FirstTouch | null): Record<string, string> {
  return Object.fromEntries(Object.entries(touch ?? {}).map(([key, value]) => [`first_${key}`, value]));
}

let current: FirstTouch | null = null;

/**
 * Read the landing URL once at startup, before routing can rewrite it.
 * Nothing is kept when the browser sends Do Not Track or Global Privacy Control.
 */
export function captureFirstTouch(): FirstTouch | null {
  current = hasPrivacySignal() ? null : parseFirstTouch(new URL(window.location.href), document.referrer);
  return current;
}

export function getFirstTouch(): FirstTouch | null {
  return current;
}

// ── Share-link tagging ────────────────────────────────────────────────────
//
// One convention for every link we hand out. `utm_medium` says which channel
// the link travels in, `utm_source` who sends it, `utm_campaign` the content it
// points at, and `utm_content` the exact surface. Values are lowercase slugs so
// a report groups them without cleanup. The parameters are only ever added to
// links people share: canonical URLs and the sitemap never carry them.

export const SHARE_MEDIUMS = ["share", "partner", "email"] as const;
export type ShareMedium = (typeof SHARE_MEDIUMS)[number];

export type ShareTag = {
  medium: ShareMedium;
  source: string;
  campaign: string;
  content?: string;
};

const slug = (value: string): string =>
  value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, MAX_LENGTH);

/**
 * Adds the convention's parameters to a public link. The origin, path and any
 * existing non-UTM parameters are kept; an invalid URL is returned unchanged,
 * because a broken share link is worse than an untagged one.
 */
export function tagShareUrl(publicUrl: string, tag: ShareTag): string {
  let url: URL;
  try {
    url = new URL(publicUrl);
  } catch {
    return publicUrl;
  }
  const params = url.searchParams;
  for (const key of UTM_KEYS) params.delete(key);
  params.set("utm_medium", slug(tag.medium));
  params.set("utm_source", slug(tag.source));
  params.set("utm_campaign", slug(tag.campaign));
  if (tag.content) params.set("utm_content", slug(tag.content));
  return url.toString();
}

/** The landing source of a visit, for the analytics report: first touch, named. */
export function landingSource(touch: FirstTouch | null): string {
  if (!touch) return "direct";
  return touch.utm_source ?? touch.referrer_host ?? "direct";
}

// ── AI-referrer classification (session 347) ──────────────────────────────
//
// Classifies the stored first-touch `referrer_host` only; no new collection.
// AI referral sessions and AI citations (manual AEO log) are distinct metrics
// and are never merged. A missing referrer is `direct_unknown`, never AI:
// absence of evidence is not evidence of AI origin. Lookalike hosts (the
// allowlisted name as a prefix label or a suffix of another domain) classify
// as `other` because matching requires equality or a `.`-boundary suffix.

export const AI_REFERRAL_HOSTS = [
  "chatgpt.com",
  "claude.ai",
  "perplexity.ai",
  "gemini.google.com",
  "copilot.microsoft.com",
  "meta.ai",
  "you.com",
  "kagi.com",
  "poe.com",
] as const;

/** Hosts that also serve ordinary web results; reported apart from pure AI. */
export const AI_SEARCH_HYBRID_HOSTS = ["duckduckgo.com", "search.brave.com"] as const;

const SEARCH_HOSTS = ["google.com", "bing.com", "yahoo.com", "yandex.com", "baidu.com", "ecosia.org", "startpage.com"] as const;
const SOCIAL_HOSTS = ["instagram.com", "facebook.com", "fb.com", "twitter.com", "x.com", "linkedin.com", "youtube.com", "tiktok.com", "l.instagram.com"] as const;
const INTERNAL_HOST = "salsasegura.com";

export type ReferrerClass =
  | "ai_referral"
  | "ai_search_hybrid"
  | "other_search"
  | "other_social"
  | "other_internal"
  | "other"
  | "direct_unknown";

function matchesHost(normalized: string, allowlisted: readonly string[]): boolean {
  return allowlisted.some((host) => normalized === host || normalized.endsWith(`.${host}`));
}

/**
 * Buckets a stored referring host. Normalizes case, surrounding whitespace,
 * a trailing dot and one leading `www.`. AI hosts win over search/social so
 * `gemini.google.com` stays `ai_referral`, never `other_search`.
 */
export function classifyReferrerHost(host: string | null | undefined): ReferrerClass {
  if (!host?.trim()) return "direct_unknown";
  let normalized = host.trim().toLowerCase().replace(/\.+$/, "");
  if (normalized.startsWith("www.")) normalized = normalized.slice(4);
  if (!normalized) return "direct_unknown";
  if (matchesHost(normalized, [INTERNAL_HOST])) return "other_internal";
  if (matchesHost(normalized, AI_REFERRAL_HOSTS)) return "ai_referral";
  if (matchesHost(normalized, AI_SEARCH_HYBRID_HOSTS)) return "ai_search_hybrid";
  if (/^google\.[a-z]{2,}(\.[a-z]{2})?$/.test(normalized) || matchesHost(normalized, SEARCH_HOSTS)) return "other_search";
  if (matchesHost(normalized, SOCIAL_HOSTS)) return "other_social";
  return "other";
}

/** Classifies a first touch by its stored referrer host; no touch is direct. */
export function classifyFirstTouch(touch: FirstTouch | null): ReferrerClass {
  return classifyReferrerHost(touch?.referrer_host);
}
