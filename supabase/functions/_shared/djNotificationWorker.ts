import { djNotificationEmail, type DjNotificationEmailKind, type DjNotificationFacts } from "./djNotificationEmail.ts";
import { classifyResendFailure, type EmailContent, type ResendResult } from "./emailLayout.ts";
import { matchesSecret } from "./schedulerSecret.ts";

export interface DjNotificationClaim {
  id: string; token: string; kind: DjNotificationEmailKind; recipient_email: string;
  facts: DjNotificationFacts; idempotency_key: string;
}
export type DjNotificationMail = EmailContent & { to: string; from: string };
export type DjNotificationFailure = "transient" | "ambiguous" | "permanent" | "configuration" | "exhausted" | "superseded";
export interface DjNotificationWorkerDependencies {
  secret: string; siteUrl: string; from: string;
  due: (limit: number) => Promise<string[]>;
  claim: (id: string) => Promise<DjNotificationClaim | null>;
  allowed: (id: string) => Promise<boolean>;
  finish: (id: string, token: string, status: "sent" | "failed" | "suppressed", providerId: string | null, failure: DjNotificationFailure | null) => Promise<boolean>;
  send: (email: DjNotificationMail, key: string) => Promise<ResendResult & { httpStatus?: number }>;
  now: () => number; sleep: (milliseconds: number) => Promise<void>;
  log: (id: string, category: string) => void;
}

/**
 * Scheduler-only worker for the optional follower and comment emails (the artist RSVP
 * worker's pattern). The database decides recipients and consent; the request body is ignored.
 */
export function createDjNotificationWorker(deps: DjNotificationWorkerDependencies) {
  return async (request: Request): Promise<Response> => {
    if (request.method !== "POST") return Response.json({ error: "Use POST" }, { status: 405, headers: { Allow: "POST" } });
    if (!deps.secret || deps.secret.length < 32) return Response.json({ error: "Notification worker unavailable" }, { status: 503 });
    if (!await matchesSecret(request.headers.get("x-dj-notification-scheduler-secret") ?? "", deps.secret)) return Response.json({ error: "Unauthorized" }, { status: 401 });
    if (!deps.siteUrl || !deps.from) return Response.json({ error: "Notification worker unavailable" }, { status: 503 });
    const totals = { sent: 0, failed: 0, suppressed: 0 };
    let nextSendAt = 0;
    let ids: string[];
    try { ids = (await deps.due(20)).slice(0, 20); }
    catch { return Response.json({ error: "Notification worker unavailable" }, { status: 503 }); }
    for (const id of ids) {
      let claim: DjNotificationClaim | null = null;
      try {
        claim = await deps.claim(id);
        if (!claim) continue;
        let email: DjNotificationMail;
        try { email = { ...djNotificationEmail(claim.kind, claim.facts, deps.siteUrl), to: claim.recipient_email, from: deps.from }; }
        catch { await deps.finish(id, claim.token, "failed", null, "configuration"); totals.failed++; deps.log(id, "configuration"); continue; }
        const delay = nextSendAt - deps.now();
        if (delay > 0) await deps.sleep(delay);
        // Consent can change while earlier emails in this batch were sending.
        if (!await deps.allowed(id)) { await deps.finish(id, claim.token, "suppressed", null, "superseded"); totals.suppressed++; continue; }
        nextSendAt = deps.now() + 1000;
        let result: (ResendResult & { httpStatus?: number }) | null = null;
        let thrown: unknown;
        try { result = await deps.send(email, claim.idempotency_key); }
        catch (error) { thrown = error; }
        if (result?.data?.id && !result.error) {
          const finished = await deps.finish(id, claim.token, "sent", result.data.id, null);
          if (finished) totals.sent++; else deps.log(id, "ambiguous");
        } else {
          const category = classifyResendFailure(result, thrown);
          const status = result?.httpStatus ?? 0;
          const failure: DjNotificationFailure = thrown ? "ambiguous"
            : category === "rate_limited" || status >= 500 ? "transient"
            : category === "invalid_sender" ? "configuration"
            : category === "invalid_recipient" || (status >= 400 && status < 500) ? "permanent" : "ambiguous";
          await deps.finish(id, claim.token, "failed", null, failure);
          totals.failed++; deps.log(id, failure);
        }
      } catch { deps.log(claim?.id ?? id, "ambiguous"); }
    }
    return Response.json(totals, { headers: { "Cache-Control": "no-store" } });
  };
}
