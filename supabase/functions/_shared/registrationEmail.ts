import { layout, plainText, type EmailContent } from "./emailLayout.ts";

export type RegistrationNotificationKind = "confirmation" | "cancellation";

export interface RegistrationFacts {
  event_id: string;
  event_title?: string;
  event_slug?: string | null;
  event_date?: string;
  event_time?: string | null;
  location?: string | null;
  city?: string;
  display_name: string;
  cancel_token?: string;
  time_zone?: string;
}

/**
 * The attendee's confirmation (or cancellation) mail.
 *
 * Only the attendee's own facts are in it: never another guest, the roster
 * count or an answer to an organizer question. The cancellation link carries
 * the attendee's own opaque token, which is the only way to cancel without an
 * account.
 */
export function registrationEmail(
  kind: RegistrationNotificationKind,
  facts: RegistrationFacts,
  siteUrl: string,
): EmailContent {
  const site = new URL(siteUrl);
  if (!["http:", "https:"].includes(site.protocol) || site.username || site.password) {
    throw Error("Email site configuration unavailable");
  }
  const eventUrl = new URL(`/events/${encodeURIComponent(facts.event_slug || facts.event_id)}`, site).toString();
  const cancelUrl = facts.cancel_token
    ? new URL(
        `/events/${encodeURIComponent(facts.event_id)}/register?cancel=${encodeURIComponent(facts.cancel_token)}`,
        site,
      ).toString()
    : null;
  const title = facts.event_title ?? "the event";
  const when = facts.event_date
    ? new Intl.DateTimeFormat("en-US", {
        dateStyle: "full",
        timeStyle: facts.event_time ? "short" : undefined,
        timeZone: facts.time_zone ?? "America/New_York",
      }).format(new Date(facts.event_date))
    : null;
  const where = [facts.location, facts.city].filter(Boolean).join(", ");

  const heading = kind === "confirmation" ? "You’re registered" : "Your registration was cancelled";
  const paragraphs =
    kind === "confirmation"
      ? [
          `${facts.display_name}, your place for ${title} is registered.`,
          "The organizer sees your name and email on their guest list. Bring this email or your name to the door.",
        ]
      : [
          `${facts.display_name}, your registration for ${title} was cancelled and removed from the guest list.`,
          "If this was not you, register again from the event page.",
        ];
  const links = [{ label: "Event details", url: eventUrl }];
  if (kind === "confirmation" && cancelUrl) links.push({ label: "Cancel my registration", url: cancelUrl });

  const content = {
    platformName: "Salsa Segura",
    heading,
    paragraphs: [...paragraphs, ...(when ? [when] : []), ...(where ? [where] : [])],
    links,
    footerLines: ["You received this because you registered for an event on Salsa Segura."],
  };
  return {
    subject: kind === "confirmation" ? `You’re registered: ${title}` : `Registration cancelled: ${title}`,
    html: layout(content),
    text: plainText(content),
  };
}
