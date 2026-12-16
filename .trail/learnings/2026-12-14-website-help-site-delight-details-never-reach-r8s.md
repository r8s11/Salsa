---
title: "website help site: generated details only appear after npm run build"
author: R8S
date: 2026-12-14
branch: main
id: l-69add851
scope: repo
status: active
src: agent
---

## Decided
- The guide byline comes from `sync-docs.mjs`: it writes `readTime` (word count at 200 words a minute) and `lastChecked` (from `guides.json` `lastReviewed`) into each page's frontmatter. `src/theme/DocBreadcrumbs/index.js` reads them with `useDoc().frontMatter` and prints "4 min read · Checked 12 Dec 2026" at the right end of the breadcrumb row.
- The index page lists every guide with the manifest description after the link, so a reader picks a topic by what it answers.
- Read progress is a client module (`src/clientModules/readProgress.js`, registered in `docusaurus.config.js`). It draws a 2px Gold rule at the navbar's bottom edge, from the guide's heading to its last line.
- The end of a guide gets a "Take it with you" row (`src/theme/DocItem/Footer/index.js`): a Print button and a link to all guides. Print CSS already hides every other control, so the row is pointless on paper and is hidden there too.
- The 404 page lists the five topic anchors, so an old link still lands on a topic.

## Tried and ruled out
- `npx docusaurus build` alone: it skips the `prebuild` hook, so `website/docs/` keeps the old frontmatter and the new byline and index descriptions never appear. Use `npm run build` in `website/`.
- `.pagination-nav` as the signal for "this page is a guide": the docs index also has a next link, so the progress rule drew on the contents page. `.guide-crumb__byline` is the honest signal, because only a guide with a measured read time has one.

## Watch out
- The swizzled `DocItem/Footer` imports `@theme-original/DocItem/Footer`; keep the index route out with `metadata.slug === "/"`, or the contents page offers to print itself.
- An unknown frontmatter field is safe: `readTime` and `lastChecked` add no build warning.
- The print emulation shows the byline, which is wanted, and never the progress rule or the exit row.
