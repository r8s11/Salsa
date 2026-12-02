import { djBookingEmail, type DjBookingFacts } from "./djBookingEmail.ts";
import type { ResendResult } from "./emailLayout.ts";

export const DJ_BOOKING_EVENT_TYPES = ["social", "workshop", "concert", "festival", "private_party", "wedding", "corporate", "other"] as const;
export type DjBookingEventType = (typeof DJ_BOOKING_EVENT_TYPES)[number];

export type DjBookingInput = {
  dj_slug: string; name: string; email: string; organization: string | null; event_date: string;
  event_location: string; event_type: DjBookingEventType; message: string;
};
export type DjBookingSubmitResult =
  | { status: "received"; deliver: false }
  | { status: "received"; deliver: true; inquiry_id: string; recipient_email: string; dj_name: string; dj_slug: string; dj_id: string }
  | { status: "rate_limited"; retry_after: number }
  | { status: "unavailable" };

export interface DjBookingDependencies {
  secret: string;
  origins: readonly string[];
  siteUrl: string;
  from: string;
  /** The verified signed-in sender from the request's bearer token, or null when anonymous. */
  user: (authorization: string | null) => Promise<string | null>;
  submit: (input: DjBookingInput, ipKey: string, emailKey: string, userId: string | null) => Promise<DjBookingSubmitResult>;
  send: (email: { to: string; from: string; reply_to: string; subject: string; html: string; text: string }, idempotencyKey: string) => Promise<ResendResult>;
  delivered: (inquiryId: string, delivery: "sent" | "failed", providerId: string | null) => Promise<void>;
  today: () => string;
}

const MAX_BYTES = 8192;
const KEYS = ["dj_slug", "name", "email", "organization", "event_date", "event_location", "event_type", "message", "website", "elapsed_ms"];
// Humans take a few seconds to fill seven fields; scripted posts arrive immediately.
const MIN_FILL_MS = 3000;
const encoder = new TextEncoder();
// eslint-disable-next-line no-control-regex -- refuse control characters in single-line fields
const CONTROL = /[\u0000-\u001f\u007f]/;
// eslint-disable-next-line no-control-regex -- messages may hold line breaks but no other control characters
const MESSAGE_CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;

async function boundedJson(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("invalid");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) { await reader.cancel(); throw new Error("too_large"); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
}

const length = (value: string) => [...value].length;

/** Field-level checks; the database repeats them. Returns a readable refusal or the clean input. */
export function parseBookingInput(value: Record<string, unknown>, today: string): DjBookingInput | string {
  const text = (key: string) => (typeof value[key] === "string" ? (value[key] as string).trim() : null);
  const slug = text("dj_slug"); const name = text("name"); const email = text("email")?.toLowerCase() ?? null;
  const organization = value.organization == null ? "" : text("organization");
  const date = text("event_date"); const location = text("event_location"); const type = text("event_type");
  const message = typeof value.message === "string" ? value.message.replace(/\r\n?/g, "\n").trim() : null;
  if (!slug || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || length(slug) > 200) return "This DJ profile is unavailable.";
  if (!name || length(name) > 120 || CONTROL.test(name)) return "Enter your name, up to 120 characters.";
  if (!email || length(email) > 254 || CONTROL.test(email) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Enter a valid email address.";
  if (organization === null || length(organization) > 160 || CONTROL.test(organization)) return "Keep the organization to 160 characters.";
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`)) || new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date) return "Enter the event date.";
  // `today` is a UTC date; one day of slack accepts "tonight" in every US zone.
  const day = (offset: number) => { const value = new Date(`${today}T00:00:00Z`); value.setUTCDate(value.getUTCDate() + offset); return value.toISOString().slice(0, 10); };
  if (date < day(-1) || date > day(730)) return "Choose an event date from today up to two years ahead.";
  if (!location || length(location) < 2 || length(location) > 200 || CONTROL.test(location)) return "Enter where the event takes place.";
  if (!type || !(DJ_BOOKING_EVENT_TYPES as readonly string[]).includes(type)) return "Choose an event type.";
  if (!message || length(message) < 20 || length(message) > 2000 || MESSAGE_CONTROL.test(message)) return "Write a message between 20 and 2,000 characters.";
  if ((message.match(/https?:\/\/|www\./gi) ?? []).length > 2) return "Include at most two links in your message.";
  return { dj_slug: slug, name, email, organization: organization || null, event_date: date, event_location: location, event_type: type as DjBookingEventType, message };
}

export function createDjBookingInquiry(deps: DjBookingDependencies) {
  return async (request: Request): Promise<Response> => {
    const origin = request.headers.get("origin");
    const headers = new Headers({ "Cache-Control": "no-store", "Vary": "Origin" });
    const respond = (body: object, status: number) => Response.json(body, { status, headers });
    if (origin && !deps.origins.includes(origin)) return respond({ error: "Origin not allowed" }, 403);
    if (origin) headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "content-type, authorization, apikey, x-client-info");
    headers.set("Access-Control-Expose-Headers", "Retry-After");
    if (!deps.secret || deps.secret.length < 32 || !deps.origins.length || !deps.siteUrl || !deps.from) return respond({ error: "Booking inquiries are unavailable" }, 503);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (request.method !== "POST") { headers.set("Allow", "POST, OPTIONS"); return respond({ error: "Use POST" }, 405); }
    if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return respond({ error: "Use application/json" }, 415);
    const declared = request.headers.get("content-length");
    if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > MAX_BYTES)) { await request.body?.cancel(); return respond({ error: "Request too large" }, 413); }
    let body: unknown;
    try { body = await boundedJson(request); }
    catch (error) { return respond({ error: "Enter valid booking details" }, error instanceof Error && error.message === "too_large" ? 413 : 400); }
    if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some((key) => !KEYS.includes(key))) return respond({ error: "Enter valid booking details" }, 400);
    const value = body as Record<string, unknown>;
    // Spam traps answer like a success so scripts learn nothing; nothing is stored or sent.
    if ((typeof value.website === "string" && value.website.trim() !== "") || typeof value.elapsed_ms !== "number" || !Number.isFinite(value.elapsed_ms) || value.elapsed_ms < MIN_FILL_MS) {
      return respond({ status: "received" }, 200);
    }
    const input = parseBookingInput(value, deps.today());
    if (typeof input === "string") return respond({ error: input }, 400);
    let result: DjBookingSubmitResult;
    try {
      const key = await crypto.subtle.importKey("raw", encoder.encode(deps.secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      const digest = async (kind: string, text: string) => Array.from(new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(`${kind}:${text}`))), (byte) => byte.toString(16).padStart(2, "0")).join("");
      // Only the hashed client address reaches the database; per-DJ and site ceilings do not trust it.
      const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0].trim();
      const ip = forwarded && forwarded.length <= 256 ? forwarded : "unknown";
      const [ipKey, emailKey, userId] = await Promise.all([digest("ip", ip), digest("email", input.email), deps.user(request.headers.get("authorization"))]);
      result = await deps.submit(input, ipKey, emailKey, userId);
    } catch { return respond({ error: "Booking inquiries are unavailable. Please try again." }, 503); }
    if (result.status === "rate_limited") {
      const wait = Math.max(1, Math.min(600, result.retry_after));
      headers.set("Retry-After", String(wait));
      return respond({ status: "rate_limited", retry_after: wait }, 429);
    }
    if (result.status === "unavailable") return respond({ status: "unavailable" }, 409);
    if (result.deliver) {
      // The inquiry is already in the owner's inbox; email is the notification, not the record.
      let delivery: "sent" | "failed" = "failed";
      let providerId: string | null = null;
      try {
        const facts: DjBookingFacts = { ...input, dj_name: result.dj_name, dj_slug: result.dj_slug, dj_id: result.dj_id };
        const mail = djBookingEmail(facts, deps.siteUrl);
        const sent = await deps.send({ ...mail, to: result.recipient_email, from: deps.from, reply_to: input.email }, `dj-booking:${result.inquiry_id}`);
        if (sent.data?.id && !sent.error) { delivery = "sent"; providerId = sent.data.id; }
      } catch { /* recorded as failed below */ }
      try { await deps.delivered(result.inquiry_id, delivery, providerId); } catch { /* the inbox still holds the inquiry */ }
    }
    return respond({ status: "received" }, 200);
  };
}
