// Guest access to one private instructor inquiry: link exchange, replacement-link request,
// read, reply, cancel and sign out. Authority is the opaque session token in a request
// header; the database only ever sees SHA-256 hashes and HMAC keys. Nothing here logs.

export class GuestRpcError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
    this.name = "GuestRpcError";
  }
}

type Json = Record<string, unknown>;

export interface InstructorInquiryGuestDependencies {
  secret: string;
  origins: readonly string[];
  exchange: (linkHash: string, sessionHash: string, ipKey: string) => Promise<Json>;
  replace: (email: string, emailKey: string, ipKey: string) => Promise<Json>;
  read: (sessionHash: string, inquiryId: string) => Promise<Json>;
  reply: (sessionHash: string, inquiryId: string, body: string, clientKey: string | null) => Promise<Json>;
  cancel: (sessionHash: string, inquiryId: string) => Promise<Json>;
  signout: (sessionHash: string, inquiryId: string, all: boolean) => Promise<Json>;
}

export const GUEST_SESSION_HEADER = "x-inquiry-session";

const MAX_BYTES = 12288;
const ACTION_KEYS = {
  exchange: ["link_token"],
  replace: ["email"],
  read: ["inquiry_id"],
  reply: ["inquiry_id", "body", "client_key"],
  cancel: ["inquiry_id"],
  signout: ["inquiry_id", "all"],
} as const;
type Action = keyof typeof ACTION_KEYS;

const encoder = new TextEncoder();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Link tokens are 43-character base64url HMACs and session tokens 43-character base64url randoms.
const TOKEN = /^[A-Za-z0-9_-]{32,128}$/;
// eslint-disable-next-line no-control-regex -- refuse control characters in single-line fields
const CONTROL = /[\u0000-\u001f\u007f]/;
// eslint-disable-next-line no-control-regex -- messages may hold line breaks but no other control characters
const MESSAGE_CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
const length = (value: string) => [...value].length;
const hex = (bytes: ArrayBuffer) => Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
const sha256 = async (text: string) => hex(await crypto.subtle.digest("SHA-256", encoder.encode(text)));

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

/** A readable refusal or the clean message body; the database repeats these checks. */
export function parseReplyBody(value: unknown): string | { error: string } {
  const body = typeof value === "string" ? value.replace(/\r\n?/g, "\n").trim() : "";
  if (!body || length(body) > 2000 || MESSAGE_CONTROL.test(body)) return { error: "Write a message of up to 2000 characters." };
  if ((body.match(/https?:\/\/|www\./gi) ?? []).length > 2) return { error: "A message can include at most two links." };
  return body;
}

/** The trimmed, lowercased address or null. */
export function parseEmail(value: unknown): string | null {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  return email && length(email) <= 254 && !CONTROL.test(email) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

export function createInstructorInquiryGuest(deps: InstructorInquiryGuestDependencies) {
  return async (request: Request): Promise<Response> => {
    const origin = request.headers.get("origin");
    const headers = new Headers({ "Cache-Control": "no-store", "Vary": "Origin", "X-Content-Type-Options": "nosniff" });
    const respond = (body: object, status = 200) => Response.json(body, { status, headers });
    const invalid = () => respond({ status: "invalid" });
    if (origin && !deps.origins.includes(origin)) return respond({ error: "Origin not allowed" }, 403);
    if (origin) headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    headers.set("Access-Control-Allow-Headers", `content-type, authorization, apikey, x-client-info, ${GUEST_SESSION_HEADER}`);
    headers.set("Access-Control-Expose-Headers", "Retry-After");
    if (!deps.secret || deps.secret.length < 32 || !deps.origins.length) return respond({ error: "Inquiry access is unavailable" }, 503);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (request.method !== "POST") { headers.set("Allow", "POST, OPTIONS"); return respond({ error: "Use POST" }, 405); }
    if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return respond({ error: "Use application/json" }, 415);
    const declared = request.headers.get("content-length");
    if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > MAX_BYTES)) { await request.body?.cancel(); return respond({ error: "Request too large" }, 413); }
    let parsed: unknown;
    try { parsed = await boundedJson(request); }
    catch (error) { return respond({ error: "Enter valid inquiry details" }, error instanceof Error && error.message === "too_large" ? 413 : 400); }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return respond({ error: "Enter valid inquiry details" }, 400);
    const value = parsed as Json;
    const action = value.action;
    if (typeof action !== "string" || !Object.hasOwn(ACTION_KEYS, action)) return respond({ error: "Enter valid inquiry details" }, 400);
    const allowed: readonly string[] = ACTION_KEYS[action as Action];
    if (Object.keys(value).some((key) => key !== "action" && !allowed.includes(key))) return respond({ error: "Enter valid inquiry details" }, 400);

    const limited = (result: Json) => {
      const wait = Math.max(1, Math.min(3600, Number(result.retry_after) || 600));
      headers.set("Retry-After", String(wait));
      return respond({ status: "rate_limited", retry_after: wait }, 429);
    };
    // A bad session, an unknown inquiry and a session for another inquiry all look the same.
    const session = request.headers.get(GUEST_SESSION_HEADER)?.trim() ?? "";
    const inquiryId = typeof value.inquiry_id === "string" && UUID.test(value.inquiry_id) ? value.inquiry_id.toLowerCase() : null;

    const digest = async (kind: string, text: string) => {
      const key = await crypto.subtle.importKey("raw", encoder.encode(deps.secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      return hex(await crypto.subtle.sign("HMAC", key, encoder.encode(`${kind}:${text}`)));
    };
    // Only the hashed client address reaches the database.
    const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0].trim();
    const ipKey = () => digest("ip", forwarded && forwarded.length <= 256 ? forwarded : "unknown");

    try {
      if (action === "replace") {
        const email = parseEmail(value.email);
        if (!email) return respond({ error: "Enter a valid email address." }, 400);
        const [ip, emailKey] = await Promise.all([ipKey(), digest("email", email)]);
        const result = await deps.replace(email, emailKey, ip);
        if (result.status === "rate_limited") return limited(result);
        // Matched and unmatched addresses get this same body.
        return result.status === "ok" ? respond({ status: "ok" }) : respond({ error: "Inquiry access is unavailable. Please try again." }, 503);
      }

      if (!TOKEN.test(session)) return invalid();
      const sessionHash = await sha256(session);

      if (action === "exchange") {
        const link = typeof value.link_token === "string" ? value.link_token : "";
        if (!TOKEN.test(link)) return invalid();
        const result = await deps.exchange(await sha256(link), sessionHash, await ipKey());
        if (result.status === "rate_limited") return limited(result);
        if (result.status !== "ok" || typeof result.inquiry_id !== "string") return invalid();
        // Named fields only: no token or hash can ride along.
        return respond({
          status: "ok", inquiry_id: result.inquiry_id, instructor_id: result.instructor_id,
          instructor_slug: result.instructor_slug, instructor_name: result.instructor_name,
        });
      }

      if (!inquiryId) return invalid();

      if (action === "signout") {
        if (value.all !== undefined && typeof value.all !== "boolean") return respond({ error: "Enter valid inquiry details" }, 400);
        const result = await deps.signout(sessionHash, inquiryId, value.all === true);
        return result.status === "ok" ? respond({ status: "ok" }) : invalid();
      }

      let result: Json;
      if (action === "read") result = await deps.read(sessionHash, inquiryId);
      else if (action === "cancel") result = await deps.cancel(sessionHash, inquiryId);
      else {
        const body = parseReplyBody(value.body);
        if (typeof body !== "string") return respond(body, 400);
        const clientKey = value.client_key === undefined ? null : typeof value.client_key === "string" && UUID.test(value.client_key) ? value.client_key.toLowerCase() : false;
        if (clientKey === false) return respond({ error: "Enter valid inquiry details" }, 400);
        result = await deps.reply(sessionHash, inquiryId, body, clientKey);
      }
      return typeof result.id === "string" && result.id === inquiryId ? respond(result) : invalid();
    } catch (error) {
      if (error instanceof GuestRpcError) {
        if (error.code === "P0002") return invalid();
        if (error.code === "22023" || error.code === "55000") return respond({ error: error.message }, 400);
      }
      return respond({ error: "Inquiry access is unavailable. Please try again." }, 503);
    }
  };
}
