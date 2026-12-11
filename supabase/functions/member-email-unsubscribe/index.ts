import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { createMemberEmailUnsubscribe } from "../_shared/memberEmailUnsubscribe.ts";

/**
 * Public bearer-token opt-out for every optional member email.
 *
 * The token decides the scope in the database: a weekly-digest token
 * (`member_email_tokens`) turns off the digest, and an engagement token
 * (`member_notification_tokens`) turns off only its own category. Both live
 * behind `member_email_unsubscribe`, so the page cannot be told to change a
 * category it was not issued for.
 */
if (import.meta.main) {
  Deno.serve(async (request) => {
    const handler = createMemberEmailUnsubscribe(
      async (token) => {
        const url = Deno.env.get("SUPABASE_URL"),
          key = Deno.env.get("SUPABASE_ANON_KEY");
        if (!url || !key) throw Error("Unsubscribe unavailable");
        const client = createClient(url, key, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        // The token decides the scope: an engagement token turns off only its
        // own category, a digest token turns off the weekly digest.
        const call = (name: string) =>
          client.rpc(name, { p_token: token });
        const engagement = await call("member_notification_unsubscribe");
        if (engagement.error) throw Error("Unsubscribe unavailable");
        if (engagement.data === true) return true;
        const digest = await call("member_email_unsubscribe");
        if (digest.error) throw Error("Unsubscribe unavailable");
        return digest.data === true;
      },
      {
        title: "Email preferences",
        heading: "Unsubscribe from these emails?",
        detail:
          "You stop receiving the optional emails this link was sent for. Account, security, submission and inquiry emails are unaffected.",
      },
    );
    return await handler(request);
  });
}
