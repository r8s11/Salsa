import { useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { GUIDES, guidePath, guideSearchText, loadGuideSource, type GuideMeta } from "../guides";
import { GUIDE_GROUPS } from "../guideGroups";
import { MarkdownBlocks } from "../markdown/MarkdownBlocks";
import { parseGuide } from "../markdown/parseGuide";
import { useDocumentMeta } from "../../../shared/seo/useDocumentMeta";
import { canonicalUrl } from "../../../utils/seo";
import routeMeta from "../../../shared/seo/routeMeta.json";
import { LiquidMetalBorder } from "../../../components/ui/LiquidMetalBorder";
import { useFaqStructuredData } from "../useFaqStructuredData";
import "../../../components/marketing/LegalPage.css";
import "../help.css";

const TASKS_HEADING = "## Start with a task";
const FILTER_ID = "help-guide-filter";

/** Keep task links ahead of background reading without duplicating guide copy. */
function splitTasks(source: string): [string, string] {
  const start = source.indexOf(TASKS_HEADING);
  if (start < 0) return ["", source];
  const next = source.indexOf("\n## ", start + TASKS_HEADING.length);
  return [
    source.slice(start, next < 0 ? undefined : next),
    source.slice(0, start) + (next < 0 ? "" : source.slice(next + 1)),
  ];
}

const GUIDE_BY_SLUG = new Map(GUIDES.map((guide) => [guide.slug, guide]));

/** The six headings, spoken once: the filter's empty state names the map. */
const TOPICS = GUIDE_GROUPS.map((group) => group.label);
const TOPICS_SENTENCE = `${TOPICS.slice(0, -1).join(", ")} and ${TOPICS[TOPICS.length - 1]}`;

/** Everything a visitor might type: the role, the job, the summary and the guide body. */
const SEARCH_TEXT = new Map(GUIDES.map((guide) => [guide.slug, guideSearchText(guide)]));

function searchText(guide: GuideMeta): string {
  return SEARCH_TEXT.get(guide.slug) ?? "";
}

/**
 * The directory. Guides stay in their category order; the filter narrows the
 * rows in place, so a visitor never loses the map while searching it.
 */
function GuideDirectory() {
  const [query, setQuery] = useState("");
  const [filterFocused, setFilterFocused] = useState(false);
  const fieldRef = useRef<HTMLInputElement>(null);
  const needle = query.trim().toLowerCase();
  const blocks = GUIDE_GROUPS.map((group) => ({
    group,
    guides: group.slugs.flatMap((slug) => {
      const guide = GUIDE_BY_SLUG.get(slug);
      return guide && (!needle || searchText(guide).includes(needle)) ? [guide] : [];
    }),
  })).filter((block) => block.guides.length > 0);
  const shown = blocks.reduce((total, block) => total + block.guides.length, 0);

  return (
    <section aria-labelledby="help-topics" className="help-directory">
      <div className="help-directory__head">
        <h2 id="help-topics" tabIndex={-1}>
          Guides by topic
        </h2>
        <search className="help-filter">
          <label htmlFor={FILTER_ID}>Find a guide</label>
          <div
            className="help-filter__field"
            onFocus={() => setFilterFocused(true)}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) setFilterFocused(false);
            }}
          >
            <LiquidMetalBorder active={filterFocused} />
            <input
              ref={fieldRef}
              id={FILTER_ID}
              name="q"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Role, task or keyword"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              enterKeyHint="search"
              spellCheck={false}
            />
            {query !== "" && (
              <button
                type="button"
                className="help-filter__clear"
                onClick={() => {
                  setQuery("");
                  // The button unmounts with the query, so hand focus back to
                  // the field instead of letting it fall to the document.
                  fieldRef.current?.focus();
                }}
              >
                Clear
              </button>
            )}
          </div>
        </search>
      </div>
      <p className="help-directory__status" role="status">
        {needle
          ? `${shown} of ${GUIDES.length} guides match “${query.trim()}”`
          : `${GUIDES.length} guides, grouped by what you want to do`}
      </p>
      {shown === 0 ? (
        <p className="help-directory__empty">
          No guide matches “{query.trim()}”. The guides cover {TOPICS_SENTENCE}. Clear the search to
          see all {GUIDES.length} guides.
        </p>
      ) : (
        blocks.map(({ group, guides }) => (
          <section key={group.id} className="help-group" aria-labelledby={`help-group-${group.id}`}>
            <h3 className="help-group__label" id={`help-group-${group.id}`}>
              {group.label}
            </h3>
            <ul className="help-guides">
              {guides.map((guide) => (
                <li key={guide.slug} lang={guide.lang}>
                  <Link to={guidePath(guide.slug)}>{guide.title}</Link>
                  <p>{guide.description}</p>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </section>
  );
}

export default function HelpIndexPage() {
  useDocumentMeta({ ...routeMeta.help, canonical: canonicalUrl("/help"), robots: "index, follow" });
  const source = useQuery({
    queryKey: ["help-guide", "index"],
    queryFn: () => loadGuideSource("index"),
  });
  const parsed = useMemo(() => (source.data ? parseGuide(source.data) : undefined), [source.data]);
  useFaqStructuredData(parsed, "/help");
  const [tasks, reference] = source.data ? splitTasks(source.data) : ["", ""];
  return (
    <div className="legal-page help-page">
      <article className="legal-page__inner" aria-busy={source.isPending}>
        <header className="help-masthead">
          <h1>Help</h1>
          <p className="help-intro">
            Start with what you want to do, or{" "}
            <a href="#help-topics">browse every guide by topic</a>. Your personal account, listing
            workspaces, and organizer access have different permissions.
          </p>
        </header>
        {source.isPending && <p>Loading guide…</p>}
        {source.isError && (
          <p role="alert">
            We could not load this guide. <Link to="/contact">Contact Salsa Segura</Link>.
          </p>
        )}
        {tasks && (
          <nav aria-labelledby="start-with-a-task" className="help-tasks">
            <MarkdownBlocks parsed={parseGuide(tasks)} />
          </nav>
        )}
        <GuideDirectory />
        {reference && (
          <div className="help-reference help-prose">
            <MarkdownBlocks parsed={parseGuide(reference)} />
          </div>
        )}
      </article>
    </div>
  );
}
