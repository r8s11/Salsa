import {
  memberEngagementEmail,
  type MemberEngagementCategory,
  type MemberEngagementFacts,
} from "./memberEngagementEmail.ts";
import { classifyResendFailure, type EmailContent, type ResendResult } from "./emailLayout.ts";
import { matchesSecret } from "./schedulerSecret.ts";

export const MEMBER_ENGAGEMENT_MAX_ATTEMPTS = 5;
export const MEMBER_ENGAGEMENT_EXHAUST_AFTER_HOURS = 23;

export interface MemberEngagementRow {
  id: string;
  category: MemberEngagementCategory;
  facts: MemberEngagementFacts;
  attempts: number;
  created_at: string;
}

export interface MemberEngagementClaim {
  id: string;
  token: string;
  category: MemberEngagementCategory;
  recipient_email: string;
  facts: MemberEngagementFacts;
  unsubscribe_token: string;
}
export type MemberEngagementMail = EmailContent & {
  to: string;
  from: string;
  headers: Record<string, string>;
};
export type MemberEngagementFailure =
  | "transient"
  | "ambiguous"
  | "permanent"
  | "configuration"
  | "exhausted"
  | "superseded";

export interface MemberEngagementWorkerDependencies {
  secret: string;
  siteUrl: string;
  unsubscribeUrl: string;
  from: string;
  due: (now: string, limit: number) => Promise<MemberEngagementRow[]>;
  claim: (id: string) => Promise<MemberEngagementClaim | null>;
  allowed: (id: string, token: string) => Promise<boolean>;
  finish: (
    id: string,
    token: string,
    status: "sent" | "failed" | "suppressed",
    providerId: string | null,
    failure: MemberEngagementFailure | null,
  ) => Promise<boolean>;
  send: (
    email: MemberEngagementMail,
    key: string,
  ) => Promise<ResendResult & { httpStatus?: number }>;
  now: () => number;
  sleep: (milliseconds: number) => Promise<void>;
  log: (id: string, category: string) => void;
}

const failureOf = (
  result: ResendResult | null,
  thrown: unknown,
  httpStatus?: number,
): MemberEngagementFailure => {
  const category = classifyResendFailure(result, thrown);
  if (category === "network_error") return "ambiguous";
  if (category === "provider_error") {
    return httpStatus === 429 || (httpStatus ?? 0) >= 500
      ? "transient"
      : "permanent";
  }
  return "configuration";
};

/**
 * Scheduler-only sender for optional engagement email. The database alone
 * decides consent, authority and the opt-out token; this worker just renders
 * one claimed row and reports the provider outcome. Every send reuses the
 * row's idempotency key (category + change id + recipient), so a retry cannot
 * deliver twice.
 */
export function createMemberEngagementWorker(
  deps: MemberEngagementWorkerDependencies,
) {
  return async (request: Request): Promise<Response> => {
    if (request.method !== "POST") {
      return Response.json({ error: "Use POST" }, { status: 405, headers: { Allow: "POST" } });
    }
    if (!deps.secret || deps.secret.length < 32) {
      return Response.json({ error: "Engagement email unavailable" }, { status: 503 });
    }
    if (
      !await matchesSecret(
        request.headers.get("x-member-engagement-scheduler-secret") ?? "",
        deps.secret,
      )
    ) return Response.json({ error: "Unauthorized" }, { status: 401 });
    let site: URL, unsubscribe: URL;
    try {
      site = new URL(deps.siteUrl);
      unsubscribe = new URL(deps.unsubscribeUrl);
      if (
        site.protocol !== "https:" || site.username || site.password ||
        unsubscribe.protocol !== "https:" || unsubscribe.username ||
        unsubscribe.password || !deps.from.trim()
      ) throw Error("Invalid configuration");
    } catch {
      return Response.json({ error: "Engagement email unavailable" }, { status: 503 });
    }
    const totals = { sent: 0, failed: 0, suppressed: 0 };
    let nextSendAt = 0;
    let rows: MemberEngagementRow[];
    try {
      rows = (await deps.due(new Date(deps.now()).toISOString(), 20)).slice(0, 20);
    } catch {
      return Response.json({ error: "Engagement email unavailable" }, { status: 503 });
    }
    for (const row of rows) {
      let claim: MemberEngagementClaim | null = null;
      try {
        claim = await deps.claim(row.id);
        if (!claim) continue;
        if (!await deps.allowed(row.id, claim.token)) {
          if (await deps.finish(row.id, claim.token, "suppressed", null, null)) totals.suppressed++;
          continue;
        }
        // Keep provider calls inside the rate window.
        const waitFor = nextSendAt - deps.now();
        if (waitFor > 0) await deps.sleep(waitFor);
        nextSendAt = deps.now() + 250;
        unsubscribe.searchParams.set("t", claim.unsubscribe_token);
        const content = memberEngagementEmail(
          claim.category,
          claim.facts,
          site.origin,
          unsubscribe.href,
        );
        const result = await deps.send(
          { ...content, to: claim.recipient_email, from: deps.from },
          `${claim.category}:${row.id}`,
        );
        if (result.error || !result.data?.id) {
          const failure = failureOf(result, null, result.httpStatus);
          const exhausted = row.attempts + 1 >= MEMBER_ENGAGEMENT_MAX_ATTEMPTS ||
            deps.now() - Date.parse(row.created_at) >
              MEMBER_ENGAGEMENT_EXHAUST_AFTER_HOURS * 3600_000;
          if (await deps.finish(
            row.id,
            claim.token,
            "failed",
            null,
            exhausted ? "exhausted" : failure,
          )) totals.failed++;
          deps.log(row.id, "failed");
        } else if (
          await deps.finish(row.id, claim.token, "sent", result.data.id, null)
        ) {
          totals.sent++;
        }
      } catch (thrown) {
        if (claim) {
          try {
            await deps.finish(row.id, claim.token, "failed", null, failureOf(null, thrown));
          } catch { /* the lease expires and the retry is idempotent */ }
        }
        totals.failed++;
        deps.log(row.id, "error");
      }
    }
    return Response.json(totals);
  };
}
