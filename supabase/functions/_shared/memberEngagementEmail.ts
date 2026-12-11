import { layout, plainText, type EmailContent } from "./emailLayout.ts";

/** Optional engagement categories; transactional notices never use these. */
export type MemberEngagementCategory =
  | "instructor_announcements"
  | "instructor_workshops"
  | "instructor_availability"
  | "instructor_affiliation"
  | "lesson_reminders";

export interface MemberEngagementFacts {
  instructor_id?: string;
  instructor_slug?: string;
  instructor_name?: string;
}

export const MEMBER_ENGAGEMENT_LABEL: Record<MemberEngagementCategory, string> = {
  instructor_announcements: "an announcement",
  instructor_workshops: "a workshop",
  instructor_availability: "new availability",
  instructor_affiliation: "an affiliation update",
  lesson_reminders: "a lesson reminder",
};

const oneLine = (value: string) => value.replace(/[\r\n]+/g, " ").slice(0, 120);

/**
 * One optional engagement email. It carries no private inquiry text, no
 * counterpart address and no reply-to; the only account-specific URL is the
 * signed one-click opt-out. A missing instructor slug falls back to the
 * instructors directory instead of inventing a page.
 */
export function memberEngagementEmail(
  category: MemberEngagementCategory,
  facts: MemberEngagementFacts,
  siteUrl: string,
  unsubscribeUrl: string,
): EmailContent & { headers: Record<string, string> } {
  const site = new URL(siteUrl),
    unsubscribe = new URL(unsubscribeUrl);
  if (
    site.protocol !== "https:" || site.username || site.password ||
    unsubscribe.protocol !== "https:" || unsubscribe.username ||
    unsubscribe.password
  ) throw Error("Invalid email URL");
  const label = MEMBER_ENGAGEMENT_LABEL[category];
  if (!label) throw Error("Unsupported engagement category");
  const instructor = facts.instructor_name ? oneLine(facts.instructor_name) : null;
  const path = instructor && facts.instructor_slug && /^[a-z0-9-]+$/.test(facts.instructor_slug)
    ? `/i/${facts.instructor_slug}`
    : "/discover";
  const target = new URL(path, site.origin).toString();
  const heading = instructor ? `New from ${instructor}` : "New on Salsa Segura";
  const parts = {
    platformName: "Salsa Segura",
    heading,
    paragraphs: [
      instructor
        ? `${instructor} shared ${label}. This is an optional update; it is not a reservation or a confirmed time.`
        : `There is ${label} on Salsa Segura. This is an optional update; it is not a reservation or a confirmed time.`,
    ],
    links: [{ label: instructor ? `Open ${instructor}'s page` : "Browse instructors", url: target }],
    footerLines: [
      "You're receiving this because you turned this update on in your account. Required account, security, submission and inquiry emails are separate.",
    ],
    optOut: { label: "Unsubscribe from these updates", url: unsubscribe.href },
  };
  return {
    subject: heading,
    html: layout(parts),
    text: plainText(parts),
    headers: {
      "List-Unsubscribe": "<" + unsubscribe.href + ">",
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  };
}
