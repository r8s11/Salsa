import { createInstructorInquiryGuest, GuestRpcError, type InstructorInquiryGuestDependencies } from "../_shared/instructorInquiryGuest.ts";

export function runtimeDependencies(): InstructorInquiryGuestDependencies {
  const base = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const origins = (Deno.env.get("INSTRUCTOR_INQUIRY_ALLOWED_ORIGINS") ?? "").split(",").map((value) => value.trim()).filter(Boolean);
  if (!base || !serviceKey || origins.some((origin) => { try { const url = new URL(origin); return !["http:", "https:"].includes(url.protocol) || url.origin !== origin; } catch { return true; } })) {
    throw Error("Inquiry configuration unavailable");
  }
  const rpc = async (name: string, args: Record<string, unknown>): Promise<Record<string, unknown>> => {
    const response = await fetch(`${base}/rest/v1/rpc/${name}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) {
      // Only the SQLSTATE and the database's fixed refusal text leave this function; nothing is logged.
      const failure = await response.json().catch(() => null) as { code?: unknown; message?: unknown } | null;
      const code = typeof failure?.code === "string" ? failure.code : "";
      throw new GuestRpcError(code, ["22023", "55000"].includes(code) && typeof failure?.message === "string" ? failure.message.slice(0, 200) : "Inquiry operation unavailable");
    }
    const data = await response.json();
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new GuestRpcError("", "Inquiry operation unavailable");
    return data as Record<string, unknown>;
  };
  return {
    secret: Deno.env.get("INSTRUCTOR_INQUIRY_RATE_LIMIT_SECRET") ?? "",
    origins,
    exchange: (linkHash, sessionHash, ipKey) => rpc("instructor_inquiry_guest_exchange", { p_link_hash: linkHash, p_session_hash: sessionHash, p_ip_key: ipKey }),
    replace: (email, emailKey, ipKey) => rpc("instructor_inquiry_guest_replace", { p_email: email, p_email_key: emailKey, p_ip_key: ipKey }),
    read: (sessionHash, inquiryId) => rpc("instructor_inquiry_guest_read", { p_session_hash: sessionHash, p_inquiry_id: inquiryId }),
    reply: (sessionHash, inquiryId, body, clientKey) => rpc("instructor_inquiry_guest_reply", { p_session_hash: sessionHash, p_inquiry_id: inquiryId, p_body: body, p_client_key: clientKey }),
    cancel: (sessionHash, inquiryId) => rpc("instructor_inquiry_guest_cancel", { p_session_hash: sessionHash, p_inquiry_id: inquiryId }),
    signout: (sessionHash, inquiryId, all) => rpc("instructor_inquiry_guest_signout", { p_session_hash: sessionHash, p_inquiry_id: inquiryId, p_all: all }),
  };
}

if (import.meta.main) Deno.serve(async (request) => {
  try { return await createInstructorInquiryGuest(runtimeDependencies())(request); }
  catch { return Response.json({ error: "Inquiry access is unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } }); }
});
