export const INSTRUCTOR_INQUIRY_SERVICES = ["private_lesson", "group_class", "workshop", "corporate_event", "wedding_preparation", "virtual_lesson", "social_instruction", "custom"] as const;
export const INSTRUCTOR_INQUIRY_LEVELS = ["beginner", "intermediate", "advanced", "all_levels"] as const;
export const INSTRUCTOR_INQUIRY_FORMATS = ["in_person", "virtual", "either"] as const;

export type InstructorInquiryInput = {
  instructor_slug: string; name: string; email: string | null; service: string; style_id: string | null; level: string | null;
  participants: number; preferred_date: string | null; preferred_time: string | null; time_zone: string | null; format: string;
  location: string | null; budget_note: string | null; details: string | null; offer_id: string | null;
};
export type InstructorInquirySubmitResult =
  | { status: "received"; deliver: false }
  | { status: "received"; deliver: true; inquiry_id: string }
  | { status: "rate_limited"; retry_after: number }
  | { status: "unavailable" }
  | { status: "invalid" };

export interface InstructorInquiryDependencies {
  secret: string;
  origins: readonly string[];
  /** The verified signed-in sender from the request's bearer token, or null for a guest. */
  user: (authorization: string | null) => Promise<string | null>;
  submit: (input: InstructorInquiryInput, ipKey: string, emailKey: string, userId: string | null) => Promise<InstructorInquirySubmitResult>;
  /** Hands the new inquiry's pending notices to the shared sender once. Whatever stays unsent waits for the scheduler. */
  dispatch: (inquiryId: string) => Promise<void>;
  today: () => string;
  /** Upper bound for the initial dispatch; defaults to INSTRUCTOR_INQUIRY_DISPATCH_MS. */
  dispatchBudgetMs?: number;
}

export const INSTRUCTOR_INQUIRY_DISPATCH_MS = 10000;
const MAX_BYTES = 16384;
const KEYS = ["instructor_slug", "name", "email", "service", "style_id", "level", "participants", "preferred_date", "preferred_time", "time_zone",
  "format", "location", "budget_note", "details", "offer_id", "website", "elapsed_ms"];
// Humans take a few seconds to fill the form; scripted posts arrive immediately.
const MIN_FILL_MS = 3000;
const encoder = new TextEncoder();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// eslint-disable-next-line no-control-regex -- refuse control characters in single-line fields
const CONTROL = /[\u0000-\u001f\u007f]/;
// eslint-disable-next-line no-control-regex -- details may hold line breaks but no other control characters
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
export function parseInstructorInquiryInput(value: Record<string, unknown>, today: string): InstructorInquiryInput | string {
  // undefined: wrong type. null: absent or blank.
  const optional = (key: string): string | null | undefined => {
    const raw = value[key];
    if (raw === undefined || raw === null) return null;
    return typeof raw === "string" ? raw.trim() || null : undefined;
  };
  const slug = optional("instructor_slug"); const name = optional("name"); const rawEmail = optional("email"); const email = rawEmail?.toLowerCase() ?? rawEmail;
  const service = optional("service"); const styleId = optional("style_id"); const level = optional("level");
  const date = optional("preferred_date"); const time = optional("preferred_time"); const zone = optional("time_zone");
  const format = optional("format"); const location = optional("location"); const budget = optional("budget_note"); const offerId = optional("offer_id");
  const rawDetails = value.details;
  const details = rawDetails === undefined || rawDetails === null ? null : typeof rawDetails === "string" ? rawDetails.replace(/\r\n?/g, "\n").trim() || null : undefined;
  const participants = value.participants;

  if (!slug || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || length(slug) > 200) return "This instructor profile is unavailable.";
  if (!name || length(name) > 120 || CONTROL.test(name)) return "Enter your name, up to 120 characters.";
  if (email === undefined || (email !== null && (length(email) > 254 || CONTROL.test(email) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))) return "Enter a valid email address.";
  if (!service || !(INSTRUCTOR_INQUIRY_SERVICES as readonly string[]).includes(service)) return "Choose a type of lesson.";
  if (styleId === undefined || (styleId !== null && !UUID.test(styleId))) return "Choose a dance style from the list.";
  if (level === undefined || (level !== null && !(INSTRUCTOR_INQUIRY_LEVELS as readonly string[]).includes(level))) return "Choose a level from the list.";
  if (typeof participants !== "number" || !Number.isInteger(participants) || participants < 1 || participants > 100) return "Enter 1 to 100 participants.";
  if (date === undefined || (date !== null && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`)) || new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date))) return "Enter a valid preferred date.";
  // `today` is a UTC date; one day of slack accepts "tonight" in every US zone.
  const day = (offset: number) => { const base = new Date(`${today}T00:00:00Z`); base.setUTCDate(base.getUTCDate() + offset); return base.toISOString().slice(0, 10); };
  if (date !== null && (date < day(-1) || date > day(730))) return "Choose a date from today up to two years ahead.";
  if (time === undefined || (time !== null && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))) return "Enter a valid preferred time.";
  if (zone === undefined || (zone !== null && (length(zone) > 64 || !/^[A-Za-z][A-Za-z0-9_+-]*(\/[A-Za-z0-9_+-]+)*$/.test(zone)))) return "Enter a valid time zone.";
  if (time !== null && zone === null) return "Add a time zone with the preferred time.";
  if (!format || !(INSTRUCTOR_INQUIRY_FORMATS as readonly string[]).includes(format)) return "Choose in person, virtual or either.";
  if (location === undefined || (location !== null && (length(location) > 200 || CONTROL.test(location)))) return "Keep the location to 200 characters.";
  if (format !== "virtual" && location === null) return "Enter where the lesson takes place.";
  if (budget === undefined || (budget !== null && (length(budget) > 80 || CONTROL.test(budget)))) return "Keep the budget note to 80 characters.";
  if (offerId === undefined || (offerId !== null && !UUID.test(offerId))) return "Choose an offer from the list.";
  if (details === undefined || (details !== null && (length(details) > 2000 || MESSAGE_CONTROL.test(details)))) return "Keep your message to 2,000 characters.";
  if (details !== null && (details.match(/https?:\/\/|www\./gi) ?? []).length > 2) return "Include at most two links in your message.";
  return {
    instructor_slug: slug, name, email, service, style_id: styleId, level, participants, preferred_date: date, preferred_time: time,
    time_zone: zone, format, location, budget_note: budget, details, offer_id: offerId,
  };
}

export function createInstructorInquiry(deps: InstructorInquiryDependencies) {
  return async (request: Request): Promise<Response> => {
    const origin = request.headers.get("origin");
    const headers = new Headers({ "Cache-Control": "no-store", "Vary": "Origin" });
    const respond = (body: object, status: number) => Response.json(body, { status, headers });
    if (origin && !deps.origins.includes(origin)) return respond({ error: "Origin not allowed" }, 403);
    if (origin) headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "content-type, authorization, apikey, x-client-info");
    headers.set("Access-Control-Expose-Headers", "Retry-After");
    if (!deps.secret || deps.secret.length < 32 || !deps.origins.length) return respond({ error: "Inquiries are unavailable" }, 503);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (request.method !== "POST") { headers.set("Allow", "POST, OPTIONS"); return respond({ error: "Use POST" }, 405); }
    if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return respond({ error: "Use application/json" }, 415);
    const declared = request.headers.get("content-length");
    if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > MAX_BYTES)) { await request.body?.cancel(); return respond({ error: "Request too large" }, 413); }
    let body: unknown;
    try { body = await boundedJson(request); }
    catch (error) { return respond({ error: "Enter valid inquiry details" }, error instanceof Error && error.message === "too_large" ? 413 : 400); }
    if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some((key) => !KEYS.includes(key))) return respond({ error: "Enter valid inquiry details" }, 400);
    const value = body as Record<string, unknown>;
    // Spam traps answer like a success so scripts learn nothing; nothing is stored or sent.
    if ((typeof value.website === "string" && value.website.trim() !== "") || (value.website !== undefined && typeof value.website !== "string")
      || typeof value.elapsed_ms !== "number" || !Number.isFinite(value.elapsed_ms) || value.elapsed_ms < MIN_FILL_MS) {
      return respond({ status: "received" }, 200);
    }
    const parsed = parseInstructorInquiryInput(value, deps.today());
    if (typeof parsed === "string") return respond({ error: parsed }, 400);
    let result: InstructorInquirySubmitResult;
    let userId: string | null;
    try {
      userId = await deps.user(request.headers.get("authorization"));
      // A guest is identified by the address alone.
      if (!userId && !parsed.email) return respond({ error: "Enter a valid email address." }, 400);
      const key = await crypto.subtle.importKey("raw", encoder.encode(deps.secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      const digest = async (kind: string, text: string) => Array.from(new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(`${kind}:${text}`))), (byte) => byte.toString(16).padStart(2, "0")).join("");
      // Only hashed keys reach the database; site and per-instructor ceilings do not trust them.
      const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0].trim();
      const ip = forwarded && forwarded.length <= 256 ? forwarded : "unknown";
      // A member's account supplies the address, so a typed one is neither stored nor keyed.
      const input = userId ? { ...parsed, email: null } : parsed;
      const [ipKey, emailKey] = await Promise.all([digest("ip", ip), digest(userId ? "user" : "email", userId ?? parsed.email!)]);
      result = await deps.submit(input, ipKey, emailKey, userId);
    } catch { return respond({ error: "Inquiries are unavailable. Please try again." }, 503); }
    if (result.status === "invalid") return respond({ error: "Enter valid inquiry details" }, 400);
    if (result.status === "rate_limited") {
      const wait = Math.max(1, Math.min(600, result.retry_after));
      headers.set("Retry-After", String(wait));
      return respond({ status: "rate_limited", retry_after: wait }, 429);
    }
    // The same body for a paused and an unknown instructor.
    if (result.status === "unavailable") return respond({ status: "unavailable" }, 409);
    if (!result.deliver) return respond({ status: "received" }, 200);
    // The inquiry is stored with its notices already queued; sending is only the first attempt.
    const budget = Promise.withResolvers<void>();
    const timer = setTimeout(budget.resolve, deps.dispatchBudgetMs ?? INSTRUCTOR_INQUIRY_DISPATCH_MS);
    try { await Promise.race([deps.dispatch(result.inquiry_id).catch(() => undefined), budget.promise]); }
    catch { /* the scheduler picks the pending notices up */ }
    finally { clearTimeout(timer); }
    return respond(userId ? { status: "received", thread_path: `/account/inquiries/${result.inquiry_id}` } : { status: "received" }, 200);
  };
}
