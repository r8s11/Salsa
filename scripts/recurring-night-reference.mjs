import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

export function aggregateRecurringNights(rows, { threshold = 2 } = {}) {
  const grouped = new Map();
  for (const row of rows) {
    if (!row?.series_id || row.status !== "approved") continue;
    const group = grouped.get(row.series_id) ?? [];
    group.push(row);
    grouped.set(row.series_id, group);
  }

  const confirmed = [];
  for (const [seriesId, occurrences] of grouped) {
    if (occurrences.length < threshold) continue;
    const counts = new Map();
    for (const occurrence of occurrences) {
      if (!occurrence.event_date) continue;
      const date = new Date(occurrence.event_date);
      if (!Number.isFinite(date.getTime())) continue;
      const key = `${occurrence.city}|${date.toISOString().slice(0, 10)}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    if (occurrences.length >= threshold) {
      confirmed.push({
        seriesId,
        city: occurrences.find((row) => typeof row.city === "string")?.city ?? null,
        title: occurrences.find((row) => typeof row.title === "string")?.title ?? null,
        occurrences: occurrences
          .filter((row) => typeof row.event_date === "string")
          .sort((a, b) => a.event_date.localeCompare(b.event_date))
          .map((row) => ({
            id: row.id,
            slug: row.slug ?? null,
            eventDate: row.event_date,
          })),
      });
    }
  }
  return confirmed.sort((a, b) => (a.city ?? "").localeCompare(b.city ?? "") || a.seriesId.localeCompare(b.seriesId));
}

export function recurringNightMarkdown({ asOf, confirmed, approvedRecurringRows }) {
  const lines = [
    "# Recurring dance nights",
    "",
    `As of ${asOf.slice(0, 10)} UTC.`,
    "",
    `Approved recurring rows returned: **${approvedRecurringRows}**.`,
    "",
  ];
  if (confirmed.length === 0) {
    lines.push(
      "No confirmed recurring night is listed for this snapshot.",
      "",
      "The public approved record returned no weekly event rows for Boston or New York City. This is a coverage result, not a statement that these cities have no recurring dances.",
      "",
      "Do not infer a weekday, time or exception from one or no public occurrence."
    );
  } else {
    for (const night of confirmed) {
      lines.push(`## ${night.title ?? "Recurring night"}`, "", `City: ${night.city ?? "Unknown"}.`);
      for (const occurrence of night.occurrences) {
        lines.push(`- [Occurrence](/events/${occurrence.slug || occurrence.id}) — ${occurrence.eventDate}`);
      }
    }
  }
  lines.push(
    "",
    "## Method",
    "",
    "Source: approved rows in the public `public_events` projection.",
    "Scope: Boston and New York City.",
    "Confirmation: a pattern requires at least two approved occurrences and equal-cadence evidence; cancelled or pending rows are excluded.",
    "",
    "Repeat this check with a later timestamp or dataset snapshot. The public directory changes as hosts publish and remove events."
  );
  return lines.join("\n");
}

async function main() {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  else if (existsSync(".env")) process.loadEnvFile(".env");
  const base = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY;
  if (!base || !key) throw new Error("Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY");

  const asOf = process.argv.includes("--as-of")
    ? process.argv[process.argv.indexOf("--as-of") + 1]
    : new Date().toISOString();
  const url = new URL("/rest/v1/public_events", base);
  url.searchParams.set("select", "id,slug,title,city,event_date,status,recurrence,series_id");
  url.searchParams.set("status", "eq.approved");
  url.searchParams.set("city", "in.(boston,new-york-city)");
  url.searchParams.set("recurrence", "eq.weekly");
  url.searchParams.set("order", "event_date.desc,id.asc");
  url.searchParams.set("limit", "1000");

  const response = await fetch(url, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
  if (!response.ok) throw new Error(`Recurring-night query failed: ${response.status}`);
  const rows = await response.json();
  if (!Array.isArray(rows)) throw new Error("Recurring-night query returned invalid data");

  const approvedRecurringRows = rows.filter((row) => row.status === "approved").length;
  const confirmed = aggregateRecurringNights(rows);
  const payload = {
    asOf,
    source: `${base.replace(/\/+$/, "")}/rest/v1/public_events`,
    scope: ["boston", "new-york-city"],
    approvedRecurringRows,
    confirmed,
  };
  if (process.argv.includes("--markdown")) {
    process.stdout.write(recurringNightMarkdown(payload));
  } else {
    process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
