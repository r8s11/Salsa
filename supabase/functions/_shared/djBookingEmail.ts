import { layout, plainText, type EmailContent } from "./emailLayout.ts";
import type { DjBookingInput } from "./djBookingInquiry.ts";

export type DjBookingFacts = DjBookingInput & { dj_name: string; dj_slug: string; dj_id: string };

const EVENT_TYPE_LABELS: Record<DjBookingInput["event_type"], string> = {
  social: "Social", workshop: "Workshop", concert: "Concert", festival: "Festival",
  private_party: "Private party", wedding: "Wedding", corporate: "Corporate event", other: "Other",
};

const oneLine = (value: string) => value.replace(/[\r\n]+/g, " ");

/** Notice to the DJ's verified owner. The sender's own words are quoted, never rendered as markup. */
export function djBookingEmail(facts: DjBookingFacts, siteUrl: string): EmailContent {
  const site = new URL(siteUrl);
  if (!["http:", "https:"].includes(site.protocol) || site.username || site.password) throw Error("Email site configuration unavailable");
  const inbox = new URL(`/host/djs/${encodeURIComponent(facts.dj_id)}/bookings`, site).toString();
  const profile = new URL(`/dj/${encodeURIComponent(facts.dj_slug)}`, site).toString();
  const date = new Intl.DateTimeFormat("en-US", { dateStyle: "full", timeZone: "UTC" }).format(new Date(`${facts.event_date}T00:00:00Z`));
  const params = {
    platformName: "Salsa Segura",
    heading: `New booking inquiry for ${oneLine(facts.dj_name)}`,
    paragraphs: [
      `${oneLine(facts.name)} sent this through the Book This DJ form on your profile. Reply to this email to answer them directly.`,
      ...facts.message.split(/\n{2,}/).map((paragraph) => paragraph.replace(/\n/g, " ")),
    ],
    rows: [
      ["From", oneLine(facts.name)],
      ["Email", facts.email],
      ...(facts.organization ? [["Organization", oneLine(facts.organization)] as [string, string]] : []),
      ["Event date", date],
      ["Location", oneLine(facts.event_location)],
      ["Event type", EVENT_TYPE_LABELS[facts.event_type]],
    ] as Array<[string, string]>,
    links: [{ label: "Your public profile", url: profile }],
    cta: { label: "Open your bookings inbox", url: inbox },
    footerLines: [
      "You received this because you are the verified owner of this DJ profile and turned on booking inquiries. Turn them off in your DJ workspace.",
      "Salsa Segura does not check inquiries or take part in bookings. Agree terms and payment directly with the sender.",
    ],
  };
  return { subject: `Booking inquiry: ${EVENT_TYPE_LABELS[facts.event_type]} on ${facts.event_date} · ${oneLine(facts.dj_name)}`, html: layout(params), text: plainText(params) };
}
