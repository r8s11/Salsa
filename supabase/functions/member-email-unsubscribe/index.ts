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
        const { data, error } = await client.rpc("member_email_unsubscribe", {
          p_token: token,
        });
        if (error) throw Error("Unsubscribe unavailable");
        return data === true;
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
