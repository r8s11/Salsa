import { layout, plainText, type EmailContent } from "./emailLayout.ts";

export type InstructorInquiryNotificationKind = "requester_received" | "provider_new" | "provider_reply" | "requester_reply" | "guest_replacement";
export interface InstructorInquiryFacts {
  instructor_id: string;
  instructor_slug: string;
  instructor_name: string;
  inquiry_id?: string;
  kind: InstructorInquiryNotificationKind;
}
const oneLine = (value: string) => value.replace(/[\r\n]+/g, " ");

/** Transactional notices only: no message body, counterpart address, reply-to, or query-string token. */
export function instructorInquiryEmail(kind: InstructorInquiryNotificationKind, facts: InstructorInquiryFacts, siteUrl: string, tokens: string[], target: "guest" | "member" | "provider"): EmailContent {
  const site = new URL(siteUrl);
  if (!["http:", "https:"].includes(site.protocol) || site.username || site.password) throw Error("Email site configuration unavailable");
  if (facts.kind !== kind || (kind !== "guest_replacement" && facts.inquiry_id === undefined)) throw Error("Unsupported notification kind");
  const instructor = oneLine(facts.instructor_name);
  const guest = target === "guest";
  let links: Array<{ label: string; url: string }>;
  if (kind === "guest_replacement") {
    links = tokens.map((token, index) => ({ label: `Open inquiry ${index + 1}`, url: new URL(`/inquiries/open#t=${encodeURIComponent(token)}`, site).toString() }));
  } else if (guest && tokens.length === 1 && facts.inquiry_id) {
    links = [{ label: "Open your inquiry", url: new URL(`/inquiries/open#t=${encodeURIComponent(tokens[0])}`, site).toString() }];
  } else if (target === "member" && facts.inquiry_id) {
    links = [{ label: "Read and reply", url: new URL(`/account/inquiries/${encodeURIComponent(facts.inquiry_id)}`, site).toString() }];
  } else if (target === "provider" && facts.inquiry_id) {
    links = [{ label: "Read and reply", url: new URL(`/host/instructors/${encodeURIComponent(facts.instructor_id)}/inquiries/${encodeURIComponent(facts.inquiry_id)}`, site).toString() }];
  } else {
    links = [];
  }
  const heading = kind === "requester_received" ? `Inquiry received for ${instructor}; not reserved`
    : kind === "provider_new" ? `New inquiry for ${instructor}`
    : kind === "provider_reply" ? `New reply on an inquiry for ${instructor}`
    : kind === "requester_reply" ? `New reply from ${instructor}`
    : "Your inquiry links";
  const paragraphs = kind === "requester_received" ? ["Your inquiry was received. This is not a reservation or a confirmed time. Read and reply on Salsa Segura."]
    : kind === "guest_replacement" ? ["These separate links open your open guest inquiries. Each link is private and can be used once."]
    : kind === "requester_reply" ? ["A reply is waiting on Salsa Segura. Replying to this email does nothing."]
    : ["A private inquiry update is waiting on Salsa Segura. Replying to this email does nothing."];
  const params = {
    platformName: "Salsa Segura", heading, paragraphs, links,
    footerLines: ["Read and reply on Salsa Segura. Do not forward this email; its private links grant access.", "This notice contains no message text."],
  };
  return { subject: heading, html: layout(params), text: plainText(params) };
}