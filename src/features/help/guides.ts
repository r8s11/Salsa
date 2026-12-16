import manifest from "../../content/help/guides.json";

export type GuideSlug =
  | "faq"
  | "dancers"
  | "djs"
  | "venues"
  | "organizers"
  | "artists"
  | "schools"
  | "listing-access"
  | "primera-noche"
  | "affordable-dance"
  | "dancing-alone"
  | "on1-on2"
  | "salsa-social-etiquette"
  | "dance-shoes"
  | "dance-vocabulary"
  | "listing-methodology"
  | "metro-scene-snapshot"
  | "recurring-nights"
  | "venue-floor-guide"
  | "dance-calendar-formats"
  | "salsa-music-listening-guide"
  | "congress-planning-guide";
export interface GuideMeta {
  slug: GuideSlug;
  title: string;
  description: string;
  audience: string;
  lastReviewed: string;
  /** BCP 47 language of the guide body when it is not English. */
  lang?: string;
}
export const GUIDES: readonly GuideMeta[] = manifest.guides as GuideMeta[];
export function guideBySlug(slug: string | undefined): GuideMeta | undefined {
  return GUIDES.find((guide) => guide.slug === slug);
}
export function guidePath(slug?: GuideSlug, anchor?: string): string {
  return `/help${slug ? `/${slug}` : ""}${anchor ? `#${anchor}` : ""}`;
}
// Loaded eagerly: the directory searches guide bodies, so every guide's words
// must be available in the same pass that renders the list.
const sources = import.meta.glob<string>(
  "/docs/user-guides/{README,faq,dancers,djs,venues,organizers,artists,schools,listing-access,primera-noche,affordable-dance,dancing-alone,on1-on2,salsa-social-etiquette,dance-shoes,dance-vocabulary,listing-methodology,metro-scene-snapshot,recurring-nights,venue-floor-guide,dance-calendar-formats,salsa-music-listening-guide,congress-planning-guide}.md",
  { query: "?raw", import: "default", eager: true }
);

const EMPTY = "";

/** Body words, with markdown syntax removed: nobody types asterisks. */
function bodyWords(slug: GuideSlug | "index"): string {
  const raw = sources[`/docs/user-guides/${slug === "index" ? "README" : slug}.md`] ?? EMPTY;
  return raw
    .replace(/[*_`>#[\]()]/gu, " ")
    .replace(/-/gu, " ")
    .replace(/\s+/gu, " ");
}

/**
 * What the directory filter matches: the title, the audience, the summary and
 * the guide's own words, so a visitor who types "flyer" finds the guide that
 * tells them how to upload one.
 */
export function guideSearchText(guide: GuideMeta): string {
  return `${guide.title} ${guide.audience} ${guide.description} ${bodyWords(guide.slug)}`.toLowerCase();
}

export async function loadGuideSource(slug: GuideSlug | "index"): Promise<string> {
  if (slug !== "index" && !guideBySlug(slug)) throw new Error("Unknown help guide");
  const source = sources[`/docs/user-guides/${slug === "index" ? "README" : slug}.md`];
  if (source === undefined) throw new Error("Unknown help guide");
  // The repository and app share one document: the page owns its title/date,
  // and repository-relative guide links become product routes at this boundary.
  return (
    source
      .replace(/^# .+\n+/u, "")
      // The verification date and any "unverified" caveat stay: they are the
      // guide's own honesty. Only the internal pointer sentence goes, because
      // `improvements.md` is not a public page.
      .replace(/ See \[implementation status\]\(improvements\.md#[^)]*\)\./gu, "")
      .replace(/ See \[implementation status\]\(improvements\.md#[^)]*\) for [^.]*\./gu, "")
      .replace(/; see \[implementation status\]\(improvements\.md#[^)]*\) for [^.]*\./gu, "")
      .replace(
        /; release requires the migrations listed in \[implementation status\]\(improvements\.md#[^)]*\)\./gu,
        ""
      )
      .replace(/^Practical help[^\n]*$/mu, "Practical help for using the Salsa Segura web app.")
      .replace(/^The \[improvement tracker\][^\n]*\n?/mu, "")
      .replace(/\]\(https:\/\/www\.salsasegura\.com\/?([^)]*)\)/gu, "](/$1)")
      .replace(/\]\(README\.md\)/gu, "](/help)")
      .replace(/^## Choose your guide\n[\s\S]*?(?=^## One account)/mu, "")
      .replace(
        /\]\((faq|dancers|djs|venues|organizers|artists|schools|listing-access|primera-noche|affordable-dance|dancing-alone|on1-on2|salsa-social-etiquette|dance-shoes|dance-vocabulary|listing-methodology|metro-scene-snapshot|recurring-nights|venue-floor-guide|dance-calendar-formats|salsa-music-listening-guide|congress-planning-guide)\.md(#[^)]*)?\)/gu,
        "](/help/$1$2)"
      )
  );
}
