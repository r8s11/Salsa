import { instructorInquiryEmail, type InstructorInquiryFacts, type InstructorInquiryNotificationKind, type InstructorInquiryTarget } from "./instructorInquiryEmail.ts";
import { classifyResendFailure, type EmailContent, type ResendResult } from "./emailLayout.ts";
import { matchesSecret } from "./schedulerSecret.ts";

export const INSTRUCTOR_INQUIRY_LINK_LIFETIME_HOURS = 48;
export const INSTRUCTOR_INQUIRY_MAX_ATTEMPTS = 5;
export const INSTRUCTOR_INQUIRY_EXHAUST_AFTER_HOURS = 23;
export interface InstructorInquiryClaim {
  id: string;
  token: string;
  kind: InstructorInquiryNotificationKind;
  recipient_email: string;
  target_type: InstructorInquiryTarget;
  facts: InstructorInquiryFacts;
  links: Array<{ inquiry_id: string; token_hash: string; expires_at: string }>;
  idempotency_key: string;
}
export type InstructorInquiryMail = EmailContent & { to: string; from: string };
export type InstructorInquiryFailure = "transient" | "ambiguous" | "permanent" | "configuration" | "exhausted" | "superseded";
export interface InstructorInquiryWorkerDependencies {
  secret: string;
  linkSecret: string;
  siteUrl: string;
  from: string;
  due: (limit: number) => Promise<string[]>;
  link_inquiries: (id: string) => Promise<Array<{ inquiry_id: string; replacement: boolean }>>;
  claim: (id: string, links: Array<{ inquiry_id: string; token_hash: string }>) => Promise<InstructorInquiryClaim | null>;
  allowed: (id: string) => Promise<boolean>;
  finish: (id: string, token: string, status: "sent" | "failed" | "suppressed", providerId: string | null, failure: InstructorInquiryFailure | null) => Promise<boolean>;
  send: (email: InstructorInquiryMail, key: string) => Promise<ResendResult & { httpStatus?: number }>;
  now: () => number;
  sleep: (milliseconds: number) => Promise<void>;
  log: (id: string, category: string) => void;
}
const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/g, "");
export async function instructorInquiryLinkToken(linkSecret: string, notificationId: string, inquiryId?: string): Promise<string> {
  if (linkSecret.length < 32) throw Error("Inquiry link configuration unavailable");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(linkSecret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const message = `link:${notificationId}${inquiryId ? `:${inquiryId}` : ""}`;
  return base64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message))));
}

/** Scheduler-only, retry-stable sender. The database alone resolves consent, authority and token hashes. */
export function createInstructorInquiryWorker(deps: InstructorInquiryWorkerDependencies) {
  return async (request: Request): Promise<Response> => {
    if (request.method !== "POST") return Response.json({ error: "Use POST" }, { status: 405, headers: { Allow: "POST" } });
    if (!deps.secret || deps.secret.length < 32) return Response.json({ error: "Inquiry notification worker unavailable" }, { status: 503 });
    const authorized = await matchesSecret(request.headers.get("x-instructor-inquiry-scheduler-secret") ?? "", deps.secret);
    if (!authorized) return Response.json({ error: "Unauthorized" }, { status: 401 });
    if (!deps.siteUrl || !deps.from) return Response.json({ error: "Inquiry notification worker unavailable" }, { status: 503 });
    const totals = { sent: 0, failed: 0, suppressed: 0 };
    let nextSendAt = 0;
    let ids: string[];
    try {
      ids = (await deps.due(20)).slice(0, 20);
    } catch {
      return Response.json({ error: "Inquiry notification worker unavailable" }, { status: 503 });
    }
    for (const id of ids) {
      let claim: InstructorInquiryClaim | null = null;
      try {
        const sourceLinks = await deps.link_inquiries(id);
        const links = await Promise.all(sourceLinks.map(async (link) => {
          const token = await instructorInquiryLinkToken(deps.linkSecret, id, link.replacement ? link.inquiry_id : undefined);
          const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)));
          return { inquiry_id: link.inquiry_id, token_hash: Array.from(hash, (byte) => byte.toString(16).padStart(2, "0")).join("") };
        }));
        claim = await deps.claim(id, links);
        if (!claim) continue;
        const current = claim;
        const tokens = current.links.map((link) => instructorInquiryLinkToken(deps.linkSecret, id, current.kind === "guest_replacement" ? link.inquiry_id : undefined));
        const resolvedTokens = await Promise.all(tokens);
        let email: InstructorInquiryMail;
        try {
          email = { ...instructorInquiryEmail(current.kind, current.facts, deps.siteUrl, resolvedTokens, current.target_type), to: current.recipient_email, from: deps.from };
        } catch {
          await deps.finish(id, current.token, "failed", null, "configuration");
          totals.failed++;
          deps.log(id, "configuration");
          continue;
        }
        const delay = nextSendAt - deps.now();
        if (delay > 0) await deps.sleep(delay);
        // Consent and authority can change while earlier emails in this batch were sending.
        if (!await deps.allowed(id)) {
          await deps.finish(id, current.token, "suppressed", null, "superseded");
          totals.suppressed++;
          continue;
        }
        nextSendAt = deps.now() + 1000;
        let result: (ResendResult & { httpStatus?: number }) | null = null;
        let thrown: unknown;
        try {
          result = await deps.send(email, current.idempotency_key);
        } catch (error) {
          thrown = error;
        }
        if (result?.data?.id && !result.error) {
          if (await deps.finish(id, current.token, "sent", result.data.id, null)) totals.sent++;
          else deps.log(id, "ambiguous");
        } else {
          const category = classifyResendFailure(result, thrown);
          const status = result?.httpStatus ?? 0;
          const failure: InstructorInquiryFailure = thrown ? "ambiguous"
            : category === "rate_limited" || status >= 500 ? "transient"
            : category === "invalid_sender" ? "configuration"
            : category === "invalid_recipient" || (status >= 400 && status < 500) ? "permanent" : "ambiguous";
          await deps.finish(id, current.token, "failed", null, failure);
          totals.failed++;
          deps.log(id, failure);
        }
      } catch {
        deps.log(claim?.id ?? id, "ambiguous");
      }
    }
    return Response.json(totals, { headers: { "Cache-Control": "no-store" } });
  };
}