import {
  createMemberEngagementWorker,
  type MemberEngagementClaim,
  type MemberEngagementRow,
  type MemberEngagementWorkerDependencies,
} from "../_shared/memberEngagementWorker.ts";

function required(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw Error("Engagement email configuration unavailable");
  return value;
}

export function runtimeDependencies(): MemberEngagementWorkerDependencies {
  const base = required("SUPABASE_URL");
  const serviceKey = required("SUPABASE_SERVICE_ROLE_KEY");
  const resendKey = required("RESEND_API_KEY");
  const rpc = async <T>(name: string, args: Record<string, unknown>): Promise<T> => {
    const response = await fetch(`${base}/rest/v1/rpc/${name}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw Error("Engagement email database operation unavailable");
    }
    return await response.json() as T;
  };
  return {
    secret: required("MEMBER_ENGAGEMENT_SCHEDULER_SECRET"),
    siteUrl: required("AUTH_EXTERNAL_URL"),
    unsubscribeUrl: required("MEMBER_EMAIL_UNSUBSCRIBE_URL"),
    from: required("AUTH_EMAIL_FROM"),
    due: (now, limit) => rpc<MemberEngagementRow[]>("member_engagement_due", { p_now: now, p_limit: limit }),
    claim: (id) => rpc<MemberEngagementClaim | null>("member_engagement_claim", { p_id: id, p_lease_seconds: 300 }),
    allowed: (id, token) => rpc<boolean>("member_engagement_allowed", { p_id: id, p_token: token }),
    finish: (id, token, status, providerId, failure) => rpc<boolean>("member_engagement_finish", { p_id: id, p_lease: token, p_status: status, p_provider_id: providerId, p_failure: failure }),
    send: async (email, key) => {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
          "Idempotency-Key": key,
        },
        body: JSON.stringify(email),
        signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) {
        await response.body?.cancel();
        return {
          data: null,
          error: { name: response.status === 429 ? "rate_limited" : response.status === 422 ? "validation_error" : "provider_error" },
          httpStatus: response.status,
        };
      }
      const data = await response.json();
      return { data: typeof data.id === "string" ? { id: data.id } : null, error: null, httpStatus: response.status };
    },
    now: () => Date.now(),
    sleep: (milliseconds) => {
      const { promise, resolve } = Promise.withResolvers<void>();
      setTimeout(resolve, milliseconds);
      return promise;
    },
    log: (id, category) => console.error("member_engagement_delivery", { id, category }),
  };
}

if (import.meta.main) {
  Deno.serve(async (request) => {
    try {
      return await createMemberEngagementWorker(runtimeDependencies())(request);
    } catch {
      return Response.json({ error: "Engagement email worker unavailable" }, { status: 503 });
    }
  });
}
