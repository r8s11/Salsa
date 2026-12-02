import { createDjBookingInquiry, type DjBookingDependencies, type DjBookingSubmitResult } from "../_shared/djBookingInquiry.ts";

export function runtimeDependencies(): DjBookingDependencies {
  const base = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const resendKey = Deno.env.get("RESEND_API_KEY");
  const origins = (Deno.env.get("DJ_BOOKING_ALLOWED_ORIGINS") ?? "").split(",").map((value) => value.trim()).filter(Boolean);
  if (!base || !serviceKey || !resendKey || origins.some((origin) => { try { const url = new URL(origin); return !["http:", "https:"].includes(url.protocol) || url.origin !== origin; } catch { return true; } })) {
    throw Error("Booking configuration unavailable");
  }
  const rpc = async <T>(name: string, args: Record<string, unknown>): Promise<T> => {
    const response = await fetch(`${base}/rest/v1/rpc/${name}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) { await response.body?.cancel(); throw Error("Booking operation unavailable"); }
    return await response.json() as T;
  };
  return {
    secret: Deno.env.get("DJ_BOOKING_RATE_LIMIT_SECRET") ?? "",
    origins,
    siteUrl: Deno.env.get("AUTH_EXTERNAL_URL") ?? "",
    from: Deno.env.get("AUTH_EMAIL_FROM") ?? "",
    // Anonymous inquiries are allowed, so an unverifiable token is treated as anonymous.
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
    submit: (input, ipKey, emailKey, userId) => rpc<DjBookingSubmitResult>("dj_booking_inquiry_submit", {
      p_dj_slug: input.dj_slug, p_name: input.name, p_email: input.email, p_organization: input.organization,
      p_event_date: input.event_date, p_event_location: input.event_location, p_event_type: input.event_type,
      p_message: input.message, p_ip_key: ipKey, p_email_key: emailKey, p_user_id: userId,
    }),
    send: async (email, key) => {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json", "Idempotency-Key": key },
        body: JSON.stringify(email),
        signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) { await response.body?.cancel(); return { data: null, error: { name: "provider_error" } }; }
      const data = await response.json();
      return { data: typeof data.id === "string" ? { id: data.id } : null, error: null };
    },
    delivered: async (id, delivery, providerId) => { await rpc<boolean | null>("dj_booking_inquiry_delivery", { p_id: id, p_delivery: delivery, p_provider_id: providerId }); },
    today: () => new Date().toISOString().slice(0, 10),
  };
}

if (import.meta.main) Deno.serve(async (request) => {
  try { return await createDjBookingInquiry(runtimeDependencies())(request); }
  catch { return Response.json({ error: "Booking inquiries are unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } }); }
});
