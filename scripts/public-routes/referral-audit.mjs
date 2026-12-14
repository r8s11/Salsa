// Referral destination audit for shared/public event links.
//
// A link to an event that has passed still returns 200 with the old event, so a
// status code alone cannot prove a dead end. This checks each sampled URL for:
// the event still being current (no "no longer listed" page), a future date in
// the page text, and the recovery destination the page offers (series, then
// city, then calendar) when it is expired. The fetcher is injected so the
// classification is pinned by a test against fixtures, never the live site.
//
// Privacy: only public URLs from the public sitemap or a supplied list are
// requested. Nothing private is read.

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** First "Mon D, YYYY" / "D Mon YYYY" date in the page text, as a UTC day number, or null. */
export function firstDate(text) {
  const source = String(text ?? "");
  const patterns = [
    /\b([A-Z][a-z]{2,8})\s+(\d{1,2}),?\s+(\d{4})\b/g,
    /\b(\d{1,2})\s+([A-Z][a-z]{2,8})\s+(\d{4})\b/g,
  ];
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      const [, a, b, year] = match;
      const monthWord = a.match(/^[A-Za-z]+$/) ? a : b;
      const day = a.match(/^\d+$/) ? a : b;
      const month = MONTHS.indexOf(monthWord.slice(0, 3).toLowerCase());
      if (month >= 0) return Date.UTC(Number(year), month, Number(day)) / 86_400_000;
    }
  }
  return null;
}

/**
 * Classify one page. `item` is { url, status, location?, body? }.
 * Returns { url, status, verdict, recovery, reason } where verdict is
 * "live" | "expired-with-recovery" | "dead-end" | "redirect".
 */
export function classifyDestination(item, { today } = {}) {
  const now = today ?? Date.UTC(
    new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate()
  ) / 86_400_000;
  const base = { url: item.url, status: item.status, recovery: null };
  if (item.status >= 300 && item.status < 400 && item.location) {
    return { ...base, verdict: "redirect", recovery: item.location, reason: `HTTP ${item.status} → ${item.location}` };
  }
  if (item.status !== 200) {
    return { ...base, verdict: "dead-end", reason: `HTTP ${item.status}` };
  }
  const body = String(item.body ?? "");
  const gone = /no longer listed/i.test(body);
  const series = body.match(/href="(\/series\/[^"?#]+)"/)?.[1] ?? null;
  const city = body.match(/href="(\/events\/[a-z0-9-]+)"/)?.[1] ?? null;
  const calendar = /href="\/calendar"/.test(body) ? "/calendar" : null;
  const recovery = series ?? city ?? calendar;
  if (gone) {
    return { ...base, verdict: "expired-with-recovery", recovery, reason: "page says the event is no longer listed" };
  }
  const day = firstDate((body.match(/<title>([^<]*)<\/title>/)?.[1] ?? "") + " " + (body.match(/<h1[^>]*>([^<]*)<\/h1>/)?.[1] ?? ""));
  if (day !== null && day < now) {
    return { ...base, verdict: "expired-with-recovery", recovery, reason: "page still shows a past date as current" };
  }
  return { ...base, verdict: "live", reason: day === null ? "no parseable date; page is current" : "upcoming date" };
}

/** Deterministic sample: every Nth URL, capped, so two runs check the same set. */
export function sampleUrls(urls, cap = 25) {
  const list = [...new Set(urls)].sort();
  if (list.length <= cap) return list;
  const step = Math.ceil(list.length / cap);
  return list.filter((_, index) => index % step === 0).slice(0, cap);
}

/** Audit a list of URLs with an injected fetcher. */
export async function auditDestinations(urls, { fetcher = fetch, cap = 25, today } = {}) {
  const results = [];
  for (const url of sampleUrls(urls, cap)) {
    try {
      const response = await fetcher(url, { redirect: "manual", signal: AbortSignal.timeout(15000) });
      const body = response.status === 200 ? await response.text() : "";
      results.push(
        classifyDestination(
          { url, status: response.status, location: response.headers.get("location"), body },
          { today }
        )
      );
    } catch (error) {
      results.push({ url, status: 0, verdict: "dead-end", recovery: null, reason: `request failed: ${error.message}` });
    }
  }
  return results;
}

/** Parse <loc> entries from a sitemap XML string. */
export function sitemapLocs(xml) {
  return [...String(xml ?? "").matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1].trim());
}

/** One-line-per-URL report, with counts, for a markdown file. */
export function formatReport(results, { date } = {}) {
  const counts = results.reduce((acc, row) => ({ ...acc, [row.verdict]: (acc[row.verdict] ?? 0) + 1 }), {});
  const lines = [
    `Sampled ${results.length} public event URLs on ${date ?? "today"}.`,
    "",
    Object.entries(counts).map(([verdict, count]) => `${verdict}: ${count}`).join(" · "),
    "",
    "| URL | Status | Verdict | Recovery | Reason |",
    "|---|---|---|---|---|",
    ...results.map(
      (row) => `| \`${row.url.replace(/^https?:\/\/[^/]+/, "")}\` | ${row.status} | ${row.verdict} | ${row.recovery ?? "—"} | ${row.reason} |`
    ),
  ];
  return lines.join("\n");
}
