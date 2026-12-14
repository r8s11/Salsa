import { useEffect, useRef, useState, type RefObject } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation, useParams } from "react-router-dom";
import { GUIDES, guideBySlug, guidePath, loadGuideSource, type GuideMeta } from "../guides";
import { GUIDE_GROUPS, groupForGuide } from "../guideGroups";
import { parseGuide } from "../markdown/parseGuide";
import { MarkdownBlocks } from "../markdown/MarkdownBlocks";
import { useDocumentMeta } from "../../../shared/seo/useDocumentMeta";
import { canonicalUrl } from "../../../utils/seo";
import { useFaqStructuredData } from "../useFaqStructuredData";
import NotFoundPage from "../../../pages/NotFoundPage";
import "../../../components/marketing/LegalPage.css";
import "../help.css";

const GUIDE_BY_SLUG = new Map(GUIDES.map((guide) => [guide.slug, guide]));

const NARROW_RAIL = "(width < 60rem)";
/**
 * hidden="until-found" needs beforematch. React's typings accept neither the
 * value nor the event, so both are set through a spread instead.
 */
const untilFound = typeof window !== "undefined" && "onbeforematch" in HTMLElement.prototype;
const untilFoundAttributes = {
  hidden: "until-found",
  onBeforeMatch: () => {},
} as unknown as { hidden: boolean; onBeforeMatch?: () => void };

/**
 * The rail is a map for a long page, so it earns its height on a desktop. On a
 * phone it is 20 links before the first sentence, so it becomes a disclosure.
 * Unknown during prerender: the full list ships in the HTML, and a script of
 * the reading column never hides it for good.
 */
function useNarrowScreen(): boolean {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const media = window.matchMedia(NARROW_RAIL);
    const sync = () => setNarrow(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  return narrow;
}

/**
 * Moves the rail's mark to the section being read. It writes one custom
 * property on an element that is already in the page, so no re-render happens
 * while scrolling and only the mark's composite layer moves.
 */
function useRailMark(rail: RefObject<HTMLElement | null>, active: string | null) {
  useEffect(() => {
    const nav = rail.current;
    const mark = nav?.querySelector<HTMLElement>(".help-contents__mark");
    if (!nav || !mark) return;
    const link = active ? nav.querySelector<HTMLElement>('a[aria-current="location"]') : null;
    if (!link) {
      mark.dataset.visible = "false";
      return;
    }
    const centre = link.offsetTop + link.offsetHeight / 2;
    mark.style.transform = `translateY(${centre - mark.offsetHeight / 2}px)`;
    mark.dataset.visible = "true";
  }, [rail, active]);
}

/**
 * Marks the section the reader is in. The rail is a map of a long page, so it
 * is only useful if it says where you are. Skipped where the API is missing.
 */
function useActiveHeading(slugs: string[]): string | null {
  const [active, setActive] = useState<string | null>(null);
  const key = slugs.join(" ");
  useEffect(() => {
    if (!key || typeof IntersectionObserver === "undefined") return;
    const targets = key
      .split(" ")
      .map((slug) => document.getElementById(slug))
      .filter((target): target is HTMLElement => target !== null);
    if (!targets.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const first = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (first) setActive(first.target.id);
      },
      { rootMargin: "-84px 0px -62% 0px" }
    );
    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, [key]);
  return active;
}

function Guide({ guide }: { guide: GuideMeta }) {
  const source = useQuery({
    queryKey: ["help-guide", guide.slug],
    queryFn: () => loadGuideSource(guide.slug),
    select: parseGuide,
  });
  useDocumentMeta({
    title: guide.title,
    description: guide.description,
    canonical: canonicalUrl(guidePath(guide.slug)),
    robots: "index, follow",
  });
  useFaqStructuredData(source.data, guidePath(guide.slug));
  const { hash } = useLocation();
  useEffect(() => {
    if (!source.data || !hash) return;
    let id: string;
    try {
      id = decodeURIComponent(hash.slice(1));
    } catch {
      return;
    }
    const target = document.getElementById(id);
    if (!target) return;
    // Move the keyboard start point to the section, not just the viewport, so
    // Tab continues from the heading a help link pointed at.
    if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
    target.scrollIntoView();
  }, [source.data, hash]);
  const headings = source.data?.headings.filter((h) => h.depth === 2) ?? [];
  const active = useActiveHeading(headings.map((heading) => heading.slug));
  const railRef = useRef<HTMLElement>(null);
  useRailMark(railRef, active);
  // A phone opens on the first sentence, not on a 20-item list. The reader's
  // own choice is the only stored state, so the rail derives its state instead
  // of syncing it from the breakpoint.
  const narrow = useNarrowScreen();
  const [railChoice, setRailChoice] = useState<boolean | null>(null);
  const railOpen = railChoice ?? !narrow;
  // A guide is one chapter: the reader needs the next one without hunting the
  // map at the end of a very long page.
  const group = groupForGuide(guide.slug);
  const nextGuide = group
    ? GUIDE_BY_SLUG.get(group.slugs[group.slugs.indexOf(guide.slug) + 1] ?? "")
    : undefined;
  return (
    <div className="legal-page help-page">
      <article className="legal-page__inner">
        <Link className="help-back" to="/help">
          All guides
        </Link>
        <header className="help-guide__head">
          <h1 lang={guide.lang}>{guide.title}</h1>
          <p className="legal-page__updated">
            Last reviewed:{" "}
            {new Date(guide.lastReviewed + "T12:00:00Z").toLocaleDateString("en-US", {
              month: "long",
              day: "numeric",
              year: "numeric",
              timeZone: "UTC",
            })}
          </p>
        </header>
        <div className="help-reading">
          {headings.length > 0 && (
            <nav aria-labelledby="help-contents-title" className="help-contents" ref={railRef}>
              <div className="help-contents__head">
                <h2 id="help-contents-title">On this page</h2>
                {narrow && (
                  <button
                    type="button"
                    className="help-contents__toggle"
                    aria-expanded={railOpen}
                    aria-controls="help-contents-list"
                    onClick={() => setRailChoice((choice) => !(choice ?? !narrow))}
                  >
                    {railOpen ? "Hide sections" : `Show ${headings.length} sections`}
                  </button>
                )}
              </div>
              <span aria-hidden="true" className="help-contents__mark" />
              {/* until-found keeps a closed rail searchable and lets a #section
                  deep link open it, but React drops the value where no
                  beforematch exists (Safari), leaving a dead hidden rail. */}
              <ul
                id="help-contents-list"
                lang={guide.lang}
                hidden={narrow && !railOpen}
                {...(narrow && !railOpen && untilFound
                  ? { ...untilFoundAttributes, onBeforeMatch: () => setRailChoice(true) }
                  : null)}
              >
                {headings.map((heading) => (
                  <li key={heading.slug}>
                    <a
                      href={"#" + heading.slug}
                      aria-current={active === heading.slug ? "location" : undefined}
                    >
                      {heading.text}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          )}
          <div className="help-prose">
            {source.isPending ? (
              <p role="status">Loading guide…</p>
            ) : source.isError ? (
              <p role="alert">
                We could not load this guide. <Link to="/contact">Contact Salsa Segura</Link>.
              </p>
            ) : (
              <div lang={guide.lang}>
                <MarkdownBlocks parsed={source.data} />
              </div>
            )}
          </div>
        </div>
        <nav aria-label="Guide navigation" className="help-next">
          {nextGuide && (
            <Link className="help-next__link" to={guidePath(nextGuide.slug)}>
              <span>{group?.label}: next guide</span>
              <strong lang={nextGuide.lang}>{nextGuide.title}</strong>
            </Link>
          )}
          <Link className="help-next__all" to="/help">
            All guides
          </Link>
        </nav>
        <nav aria-label="Other guides" className="help-related">
          <h2>Other guides</h2>
          <div className="help-related__groups">
            {GUIDE_GROUPS.map((group) => {
              const others = group.slugs.flatMap((slug) => {
                const other = GUIDE_BY_SLUG.get(slug);
                return other && other.slug !== guide.slug ? [other] : [];
              });
              if (!others.length) return null;
              return (
                <section
                  key={group.id}
                  className="help-group"
                  aria-labelledby={`help-related-${group.id}`}
                >
                  <h3 className="help-group__label" id={`help-related-${group.id}`}>
                    {group.label}
                  </h3>
                  <ul className="help-guides">
                    {others.map((other) => (
                      <li key={other.slug} lang={other.lang}>
                        <Link to={guidePath(other.slug)}>{other.title}</Link>
                        <p>{other.description}</p>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </nav>
      </article>
    </div>
  );
}
export default function HelpGuidePage() {
  const { slug } = useParams<{ slug: string }>();
  const guide = guideBySlug(slug);
  return guide ? (
    <Guide key={guide.slug} guide={guide} />
  ) : (
    <NotFoundPage recovery={{ to: "/help", label: "All guides" }} />
  );
}
