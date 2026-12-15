import { registrationEmail, type RegistrationFacts, type RegistrationNotificationKind } from "./registrationEmail.ts";
import { classifyResendFailure, type EmailContent, type ResendResult } from "./emailLayout.ts";
import { matchesSecret } from "./schedulerSecret.ts";

export interface RegistrationClaim {
  id: string;
  token: string;
  kind: RegistrationNotificationKind;
  registration_id: string;
  recipient_email: string;
  event_id: string;
  facts: RegistrationFacts;
  idempotency_key: string;
}

export type RegistrationMail = EmailContent & { to: string; from: string };
export type RegistrationFailure = "transient" | "ambiguous" | "permanent" | "configuration" | "exhausted" | "superseded";

export interface RegistrationWorkerDependencies {
  secret: string;
  siteUrl: string;
  from: string;
  due: (limit: number) => Promise<string[]>;
  claim: (id: string) => Promise<RegistrationClaim | null>;
  finish: (
    id: string,
    token: string,
    status: "sent" | "failed" | "suppressed",
    providerId: string | null,
    failure: RegistrationFailure | null,
  ) => Promise<boolean>;
  send: (email: RegistrationMail, key: string) => Promise<ResendResult & { httpStatus?: number }>;
  now: () => number;
  sleep: (milliseconds: number) => Promise<void>;
  log: (id: string, category: string) => void;
}

/**
 * Delivers queued registration confirmations.
 *
 * Same shape as the artist RSVP worker: the request body never selects a
 * recipient or a template. Each row is claimed with a lease, checked for a
 * current registration, sent with an idempotency key, and its outcome recorded.
 * Delivery trouble never reverses a confirmed registration.
 */
export function createRegistrationWorker(deps: RegistrationWorkerDependencies) {
  return async (request: Request): Promise<Response> => {
    if (request.method !== "POST") {
      return Response.json({ error: "Use POST" }, { status: 405, headers: { Allow: "POST" } });
    }
    if (!deps.secret || deps.secret.length < 32) {
      return Response.json({ error: "Registration worker unavailable" }, { status: 503 });
    }
    if (!(await matchesSecret(request.headers.get("x-rsvp-scheduler-secret") ?? "", deps.secret))) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!deps.siteUrl || !deps.from) {
      return Response.json({ error: "Registration worker unavailable" }, { status: 503 });
    }
    const totals = { sent: 0, failed: 0, suppressed: 0 };
    let nextSendAt = 0;
    let ids: string[];
    try {
      ids = (await deps.due(20)).slice(0, 20);
    } catch {
      return Response.json({ error: "Registration worker unavailable" }, { status: 503 });
    }
    for (const id of ids) {
      let claim: RegistrationClaim | null = null;
      try {
        claim = await deps.claim(id);
        if (!claim) continue;
        let email: RegistrationMail;
        try {
          email = { ...registrationEmail(claim.kind, claim.facts, deps.siteUrl), to: claim.recipient_email, from: deps.from };
        } catch {
          await deps.finish(id, claim.token, "failed", null, "configuration");
          totals.failed++;
          deps.log(id, "configuration");
          continue;
        }
        const delay = nextSendAt - deps.now();
        if (delay > 0) await deps.sleep(delay);
        nextSendAt = deps.now() + 1000;
        let result: (ResendResult & { httpStatus?: number }) | null = null;
        let thrown: unknown;
        try {
          result = await deps.send(email, claim.idempotency_key);
        } catch (error) {
          thrown = error;
        }
        if (result?.data?.id && !result.error) {
          if (await deps.finish(id, claim.token, "sent", result.data.id, null)) totals.sent++;
          else deps.log(id, "ambiguous");
        } else {
          const category = classifyResendFailure(result, thrown);
          const failure: RegistrationFailure = thrown
            ? "ambiguous"
            : category === "rate_limited" || (result?.httpStatus ?? 0) >= 500
              ? "transient"
              : category === "invalid_sender"
                ? "configuration"
                : category === "invalid_recipient" || ((result?.httpStatus ?? 0) >= 400 && (result?.httpStatus ?? 0) < 500)
                  ? "permanent"
                  : "ambiguous";
          await deps.finish(id, claim.token, "failed", null, failure);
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
