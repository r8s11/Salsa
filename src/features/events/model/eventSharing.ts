import { CANONICAL_ORIGIN } from "../../../utils/seo";
import { tagShareUrl } from "../../../shared/analytics/attribution";

export type NativeEventSharePayload = {
  title: string;
  text: string;
  url: string;
};

export type EventShareInput = {
  title: string;
  dateLabel?: string | null;
  location?: string | null;
  publicUrl: string;
};

export function buildPublicEventUrl(eventId: string, origin?: string): string {
  return new URL(
    `/events/${encodeURIComponent(eventId)}`,
    origin ?? CANONICAL_ORIGIN
  ).toString();
}

function truthfulShareText({ title, dateLabel, location }: EventShareInput): string {
  let text = `Join us for ${title}`;
  if (dateLabel && dateLabel !== "Date unavailable") text += ` on ${dateLabel}`;
  if (location) text += ` at ${location}`;
  return `${text}.`;
}

export function buildEventPromoCaption(input: EventShareInput): string {
  return `${truthfulShareText(input)}\n\nEvent details:\n${input.publicUrl}`;
}

export function buildNativeSharePayload(input: EventShareInput): NativeEventSharePayload {
  return {
    title: input.title,
    text: truthfulShareText(input),
    url: input.publicUrl,
  };
}

/**
 * Share targets for one event. The link inside is tagged with the documented
 * convention (`utm_medium` is the channel, `utm_source` the surface), while
 * the canonical URL of the page itself is untouched.
 */
export function buildShareDestinations(
  input: EventShareInput,
  tag: { source?: string; campaign?: string } = {}
): {
  whatsApp: string;
  email: string;
  facebook: string;
} {
  const campaign = tag.campaign ?? "event";
  const source = tag.source ?? "member";
  const content = input.publicUrl.split("/").filter(Boolean).pop() ?? "";
  const tagged = (medium: "share" | "email") =>
    tagShareUrl(input.publicUrl, { medium, source, campaign, content });
  return {
    whatsApp: `https://wa.me/?text=${encodeURIComponent(
      buildEventPromoCaption({ ...input, publicUrl: tagged("share") })
    )}`,
    email: `mailto:?subject=${encodeURIComponent(input.title)}&body=${encodeURIComponent(
      buildEventPromoCaption({ ...input, publicUrl: tagged("email") })
    )}`,
    // The sharer crawls the URL it is given; keep its canonical target clean.
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(input.publicUrl)}`,
  };
}

/**
 * Local wall-clock label for a Schedule-X start ("YYYY-MM-DD HH:mm", already in
 * the event's display zone). Formatted in UTC so the viewer's own zone never
 * shifts it; an overnight night keeps the day it starts on.
 */
export function formatInviteDate(start: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/.exec(start);
  if (!match) return null;
  const [, y, mo, d, h, mi] = match;
  const instant = new Date(Date.UTC(+y, +mo - 1, +d, h ? +h : 0, mi ? +mi : 0));
  const day = instant.toLocaleDateString("en-US", {
    timeZone: "UTC",
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  if (!h) return day;
  const time = instant.toLocaleTimeString("en-US", {
    timeZone: "UTC",
    hour: "numeric",
    minute: "2-digit",
  });
  return `${day} at ${time}`;
}

export type EventInvite = {
  title: string;
  /** Invite sentence without the link, for share targets that add the URL. */
  text: string;
  url: string;
  /** Invite sentence plus link, for the clipboard. */
  clipboard: string;
};

/** A short friend invite with known event facts and the public link. */
export function buildEventInvite(input: {
  title: string;
  start: string;
  city?: string | null;
  venue?: string | null;
  publicUrl: string;
}): EventInvite {
  const date = formatInviteDate(input.start);
  let text = `Come dance with me at ${input.title}`;
  if (date) text += `, ${date}`;
  if (input.venue?.trim()) text += ` at ${input.venue.trim()}`;
  if (input.city) text += ` in ${input.city}`;
  text += ".";
  return {
    title: input.title,
    text,
    url: input.publicUrl,
    clipboard: `${text}\n${input.publicUrl}`,
  };
}
