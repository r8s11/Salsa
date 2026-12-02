import { layout, plainText, type EmailContent } from "./emailLayout.ts";

export type DjNotificationEmailKind = "dj_new_follower" | "dj_guestbook_comment";

/** Fixed when the notification is enqueued; private members arrive with a null actor_name. */
export interface DjNotificationFacts {
  dj_id: string;
  dj_slug: string;
  dj_name: string;
  actor_name: string | null;
  awaiting_approval: boolean;
}

const oneLine = (value: string) => value.replace(/[\r\n]+/g, " ");

/** Optional notice to a DJ page owner who turned this email on. */
export function djNotificationEmail(kind: DjNotificationEmailKind, facts: DjNotificationFacts, siteUrl: string): EmailContent {
  const site = new URL(siteUrl);
  if (!["http:", "https:"].includes(site.protocol) || site.username || site.password) throw Error("Email site configuration unavailable");
  const dj = oneLine(facts.dj_name);
  const who = facts.actor_name ? oneLine(facts.actor_name) : "A member";
  const settings = new URL("/profile/edit", site).toString();
  const profile = new URL(`/dj/${encodeURIComponent(facts.dj_slug)}`, site).toString();
  const follower = kind === "dj_new_follower";
  if (!follower && kind !== "dj_guestbook_comment") throw Error("Unsupported notification kind");
  const heading = follower ? `New follower on ${dj}` : `New comment on ${dj}`;
  const paragraphs = follower
    ? [`${who} started following ${dj} on Salsa Segura.`]
    : [
        `${who} left a comment in the guestbook on ${dj}.`,
        facts.awaiting_approval
          ? "It is waiting for your approval and is not public yet."
          : "It is already showing on your public profile. You can hide or delete it from your guestbook.",
      ];
  const params = {
    platformName: "Salsa Segura",
    heading,
    paragraphs,
    links: [{ label: "Your public profile", url: profile }, { label: "Email settings", url: settings }],
    cta: follower
      ? { label: "See your followers", url: `${profile}#dj-followers` }
      : { label: "Open your guestbook", url: new URL(`/host/djs/${encodeURIComponent(facts.dj_id)}/guestbook`, site).toString() },
    footerLines: [
      `You received this because you own this DJ profile and turned on ${follower ? "follower" : "comment"} emails.`,
      "Turn it off under Notifications in your profile settings.",
    ],
  };
  return { subject: heading, html: layout(params), text: plainText(params) };
}
