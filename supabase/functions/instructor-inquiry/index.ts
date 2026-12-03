import { createInstructorInquiry, type InstructorInquiryDependencies, type InstructorInquirySubmitResult } from "../_shared/instructorInquiry.ts";
import { createInstructorInquiryWorker } from "../_shared/instructorInquiryWorker.ts";
import { runtimeDependencies as notificationDependencies } from "../instructor-inquiry-notifications/index.ts";

export function runtimeDependencies(): InstructorInquiryDependencies {
  const base = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const origins = (Deno.env.get("INSTRUCTOR_INQUIRY_ALLOWED_ORIGINS") ?? "").split(",").map((value) => value.trim()).filter(Boolean);
  if (!base || !serviceKey || origins.some((origin) => { try { const url = new URL(origin); return !["http:", "https:"].includes(url.protocol) || url.origin !== origin; } catch { return true; } })) {
    throw Error("Inquiry configuration unavailable");
  }
  const service = { "Content-Type": "application/json", apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };
  return {
    secret: Deno.env.get("INSTRUCTOR_INQUIRY_RATE_LIMIT_SECRET") ?? "",
    origins,
    // A guest is anonymous, so an unverifiable token is treated as a guest.
    user: async (authorization) => {
      const token = authorization?.match(/^Bearer\s+(\S+)$/i)?.[1];
      if (!token) return null;
      try {
        // Skip the lookup for the project's anon key; only user sessions carry role "authenticated".
        const claims = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
        if (claims?.role !== "authenticated") return null;
        const response = await fetch(`${base}/auth/v1/user`, {
          headers: { apikey: serviceKey, Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10000),
        });
        if (!response.ok) { await response.body?.cancel(); return null; }
        const user = await response.json();
        return typeof user?.id === "string" ? user.id : null;
      } catch { return null; }
    },
    submit: async (input, ipKey, emailKey, userId) => {
      const response = await fetch(`${base}/rest/v1/rpc/instructor_inquiry_submit`, {
        method: "POST", headers: service, signal: AbortSignal.timeout(20000),
        body: JSON.stringify({
          p_slug: input.instructor_slug, p_name: input.name, p_email: input.email, p_service: input.service, p_style_id: input.style_id,
          p_level: input.level, p_participants: input.participants, p_preferred_date: input.preferred_date, p_preferred_time: input.preferred_time,
          p_time_zone: input.time_zone, p_format: input.format, p_location: input.location, p_budget_note: input.budget_note,
          p_details: input.details, p_offer_id: input.offer_id, p_ip_key: ipKey, p_email_key: emailKey, p_user_id: userId,
        }),
      });
      if (!response.ok) {
        // 22023 is the database repeating a field check; anything else is an outage.
        const code = (await response.json().catch(() => null))?.code;
        if (response.status === 400 && code === "22023") return { status: "invalid" };
        throw Error("Inquiry operation unavailable");
      }
      return await response.json() as InstructorInquirySubmitResult;
    },
    // Only this inquiry's pending notices go out, never other due rows; the scheduler keeps the rest.
    dispatch: async (inquiryId) => {
      const response = await fetch(`${base}/rest/v1/instructor_inquiry_notifications?inquiry_id=eq.${encodeURIComponent(inquiryId)}&status=eq.pending&select=id&order=created_at.asc&limit=10`, {
        headers: service, signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) { await response.body?.cancel(); return; }
      const ids = (await response.json() as Array<{ id: string }>).map((row) => row.id);
      if (!ids.length) return;
      const worker = notificationDependencies();
      const sent = await createInstructorInquiryWorker({ ...worker, due: async (limit) => ids.slice(0, limit) })(new Request("https://internal.invalid/", {
        method: "POST", headers: { "x-instructor-inquiry-scheduler-secret": worker.secret },
      }));
      await sent.body?.cancel();
    },
    today: () => new Date().toISOString().slice(0, 10),
  };
}

if (import.meta.main) Deno.serve(async (request) => {
  try { return await createInstructorInquiry(runtimeDependencies())(request); }
  catch { return Response.json({ error: "Inquiries are unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } }); }
});
