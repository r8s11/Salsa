import { createInstructorInquiryWorker, type InstructorInquiryClaim, type InstructorInquiryMail, type InstructorInquiryWorkerDependencies } from "../_shared/instructorInquiryWorker.ts";
function required(name: string): string { const value = Deno.env.get(name); if (!value) throw Error("Inquiry notification configuration unavailable"); return value; }
export function runtimeDependencies(): InstructorInquiryWorkerDependencies {
  const base = required("SUPABASE_URL");
  const serviceKey = required("SUPABASE_SERVICE_ROLE_KEY");
  const resendKey = required("RESEND_API_KEY");
  const rpc = async <T>(name: string, args: Record<string, unknown>): Promise<T> => {
    const response = await fetch(`${base}/rest/v1/rpc/${name}`, { method: "POST", headers: { "Content-Type": "application/json", apikey: serviceKey, Authorization: `Bearer ${serviceKey}` }, body: JSON.stringify(args), signal: AbortSignal.timeout(20000) });
    if (!response.ok) { await response.body?.cancel(); throw Error("Inquiry notification database operation unavailable"); }
    return await response.json() as T;
  };
  return {
    secret: required("INSTRUCTOR_INQUIRY_SCHEDULER_SECRET"), linkSecret: required("INSTRUCTOR_INQUIRY_LINK_SECRET"), siteUrl: required("AUTH_EXTERNAL_URL"), from: required("AUTH_EMAIL_FROM"),
    due: (limit) => rpc<string[]>("instructor_inquiry_notifications_due", { p_limit: limit }),
    link_inquiries: (id) => rpc<Array<{ inquiry_id: string; replacement: boolean }>>("instructor_inquiry_notification_link_inquiries", { p_id: id }),
    claim: (id, links) => rpc<InstructorInquiryClaim | null>("instructor_inquiry_notification_claim", { p_id: id, p_links: links }),
    allowed: (id) => rpc<boolean>("instructor_inquiry_notification_allowed", { p_id: id }),
    finish: (id, token, status, providerId, failure) => rpc<boolean>("instructor_inquiry_notification_finish", { p_id: id, p_token: token, p_status: status, p_provider_id: providerId, p_failure: failure }),
    send: async (email, key) => {
      const response = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json", "Idempotency-Key": key }, body: JSON.stringify(email), signal: AbortSignal.timeout(20000) });
      if (!response.ok) { await response.body?.cancel(); return { data: null, error: { name: response.status === 429 ? "rate_limited" : response.status === 422 ? "validation_error" : "provider_error" }, httpStatus: response.status }; }
      const data = await response.json();
      return { data: typeof data.id === "string" ? { id: data.id } : null, error: null, httpStatus: response.status };
    },
    now: () => performance.now(), sleep: (ms) => { const { promise, resolve } = Promise.withResolvers<void>(); setTimeout(resolve, ms); return promise; },
    log: (id, category) => console.error("instructor_inquiry_delivery", { id, category }),
  };
}
if (import.meta.main) Deno.serve(async (request) => {
  try { return await createInstructorInquiryWorker(runtimeDependencies())(request); }
  catch { return Response.json({ error: "Inquiry notification worker unavailable" }, { status: 503 }); }
});