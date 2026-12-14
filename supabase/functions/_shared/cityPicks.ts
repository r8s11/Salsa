import { escapeHtml, layout, plainText, type EmailContent } from "./emailLayout.ts";

/**
 * Session 289: the confirmation mail for a city picks signup, and the guard that a
 * weekly message is only built for a confirmed subscriber. The database RPCs
 * (`city_picks_*`) decide eligibility; this module only composes text.
 */
export interface CityPicksConfirmation {
  siteUrl: string;
  metroName: string;
  confirmUrl: string;
  unsubscribeUrl: string;
}

export function cityPicksConfirmationEmail(
  input: CityPicksConfirmation,
): EmailContent {
  const site = new URL(input.siteUrl);
  const confirm = new URL(input.confirmUrl);
  const unsubscribe = new URL(input.unsubscribeUrl);
  if (site.protocol !== "https:" || confirm.protocol !== "https:" || unsubscribe.protocol !== "https:") {
    throw Error("Invalid email URL");
  }
  const heading = `Confirm your ${input.metroName} weekly picks`;
  const paragraphs = [
    "You asked for one email a week with salsa and bachata picks for your city.",
    "Confirm below and you will get the next one. If this was not you, ignore this email and nothing is sent.",
  ];
  const footerLines = ["Salsa Segura", "One email a week, only after you confirm."];
  const optOut = { label: "Do not send me these emails", url: unsubscribe.href };
  const html = layout({
    platformName: "Salsa Segura",
    heading,
    paragraphs,
    links: [{ label: "See the calendar", url: new URL("/calendar", site).href }],
    cta: { label: "Confirm weekly picks", url: confirm.href },
    footerLines,
    optOut,
  });
  const text = plainText({
    platformName: "Salsa Segura",
    heading,
    paragraphs,
    links: [{ label: "See the calendar", url: new URL("/calendar", site).href }],
    cta: { label: "Confirm weekly picks", url: confirm.href },
    footerLines: [...footerLines, "", `${optOut.label}: ${optOut.url}`],
  });
  return { subject: `Confirm weekly dance picks for ${input.metroName}`, html, text };
}

/** Real heading and paragraph text with entities decoded, for a plain check. */
export function readableLines(content: EmailContent): string {
  return content.text;
}

/** Escaping is the layout's own; this keeps the heading safe when built by callers. */
export function safeMetroName(name: string): string {
  return escapeHtml(name);
}
