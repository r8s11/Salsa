import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SUPPORTED_CITIES = [
  { slug: "boston", name: "Boston" },
  { slug: "new-york-city", name: "New York City" },
];

function optionValue(argv, name) {
  const index = argv.indexOf(name);
  return index >= 0 ? argv[index + 1] : undefined;
}

export function aggregateSceneSnapshot(rows, { cities = SUPPORTED_CITIES, smallThreshold = 5 } = {}) {
  const cityRows = new Map(cities.map(({ slug }) => [slug, []]));
  for (const row of rows) {
    if (cityRows.has(row.city)) cityRows.get(row.city).push(row);
  }

  const metros = cities.map(({ slug, name }) => {
    const records = cityRows.get(slug) ?? [];
    const formats = new Map();
    let formatMissing = 0;
    for (const row of records) {
      const primary = typeof row.event_type === "string" && row.event_type ? row.event_type : null;
      if (!primary) formatMissing += 1;
      else formats.set(primary, (formats.get(primary) ?? 0) + 1);
    }

    const styles = new Map();
    let styleMissing = 0;
    for (const row of records) {
      const names = new Set(
        (Array.isArray(row.event_taxonomy_terms) ? row.event_taxonomy_terms : [])
          .map((entry) => entry?.taxonomy_terms)
          .filter((term) => term?.status === "active" && term.category === "dance_style")
          .map((term) => term.name)
          .filter((name) => typeof name === "string" && name.length > 0)
      );
      if (names.size === 0) styleMissing += 1;
      for (const name of names) styles.set(name, (styles.get(name) ?? 0) + 1);
    }

    return {
      slug,
      name,
      approvedUpcoming: records.length,
      formats: [...formats.entries()]
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
      formatMissing,
      styles: [...styles.entries()]
        .filter(([, count]) => count >= smallThreshold)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
      styleSmallGroupsSuppressed: [...styles.entries()]
        .filter(([, count]) => count > 0 && count < smallThreshold)
        .reduce((sum, [, count]) => sum + count, 0),
      styleMissing,
    };
  });

  return {
    totalApprovedUpcoming: metros.reduce((sum, metro) => sum + metro.approvedUpcoming, 0),
    metros,
  };
}

export function buildMarkdownSnapshot(snapshot) {
  const lines = [
    "# NYC and Boston dance scene snapshot",
    "",
    `As of ${snapshot.asOfDate} UTC.`,
    "",
    `Total approved upcoming listings: **${snapshot.totalApprovedUpcoming}**.`,
    "",
  ];
  for (const metro of snapshot.metros) {
    lines.push(`## ${metro.name}`, "", `Approved upcoming listings: **${metro.approvedUpcoming}**.`);
    lines.push("", "Primary formats:");
    if (!metro.formats.length) lines.push("- Not recorded.");
    else for (const format of metro.formats) lines.push(`- ${format.name}: ${format.count}`);
    lines.push(`- Missing primary format: ${metro.formatMissing}`);
    lines.push("", "Dance styles:");
    if (!metro.styles.length) lines.push("- No style group has 5 or more listings.");
    else for (const style of metro.styles) lines.push(`- ${style.name}: ${style.count}`);
    lines.push(`- Small style groups: suppressed (count < 5; ${metro.styleSmallGroupsSuppressed} listings affected).`);
    lines.push(`- Missing dance-style term: ${metro.styleMissing}`);
  }
  lines.push(
    "",
    "## Method",
    "",
    "Source: approved rows in the public `public_events` projection.",
    "Scope: Boston and New York City; event date at or after the snapshot timestamp.",
    "Formats: primary `event_type` on each listing.",
    "Styles: active dance-style taxonomy terms; a listing may contribute to more than one style.",
    "Missing: a field absent from the public record is reported rather than inferred.",
    "Small groups: style groups with fewer than 5 listings are suppressed.",
    "",
    "This snapshot describes public listing coverage, not attendance, venue counts or a ranking.",
  );
  return lines.join("\n");
}

async function main() {
  const argv = process.argv.slice(2);
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  else if (existsSync(".env")) process.loadEnvFile(".env");

  const base = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY;
  if (!base || !/^https?:\/\//.test(base) || !key) {
    throw new Error("Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY");
  }

  const asOf = optionValue(argv, "--as-of") ?? new Date().toISOString();
  const asOfDate = asOf.slice(0, 10);
  const url = new URL("/rest/v1/public_events", base);
  url.searchParams.set("select", "id,city,event_type,event_types,event_taxonomy_terms,event_date,status");
  url.searchParams.set("status", "eq.approved");
  url.searchParams.set("city", "in.(boston,new-york-city)");
  url.searchParams.set("event_date", `gte.${asOf}`);
  url.searchParams.set("order", "event_date.asc,id.asc");
  url.searchParams.set("limit", "1000");

  const response = await fetch(url, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });
  if (!response.ok) throw new Error(`Public snapshot query failed: ${response.status}`);
  const rows = await response.json();
  if (!Array.isArray(rows)) throw new Error("Public snapshot query returned invalid data");

  const snapshot = {
    asOf,
    asOfDate,
    source: `${base.replace(/\/+$/, "")}/rest/v1/public_events`,
    query: {
      status: "approved",
      cities: ["boston", "new-york-city"],
      eventDateFrom: asOf,
    },
    smallGroupThreshold: 5,
    ...aggregateSceneSnapshot(rows),
  };

  const markdown = argv.includes("--markdown");
  process.stdout.write(markdown ? buildMarkdownSnapshot(snapshot) : `${JSON.stringify(snapshot, null, 2)}\n`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
