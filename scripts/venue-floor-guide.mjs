import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

export function venueFloorGuideMarkdown({ asOf, eligibleVenues, coverage }) {
  const lines = [
    "# Dance floors and venue characteristics",
    "",
    `As of ${asOf.slice(0, 10)} UTC.`,
    "",
    "This guide separates what a venue has published from what is unknown.",
    "It does not rank venues or promise a floor type.",
    "",
  ];

  if (eligibleVenues.length === 0) {
    lines.push(
      "## Public venue evidence",
      "",
      "No active public venue has a floor or accessibility fact in the checked public fields.",
      "",
      "A missing fact is unknown, not a negative result."
    );
  } else {
    lines.push("## Public venue evidence", "");
    for (const venue of eligibleVenues) {
      lines.push(`### ${venue.name}`, "");
      lines.push(`- ${venue.city}`);
      lines.push(`- Public page: [${venue.name}](/v/${venue.slug})`);
      if (venue.visitAccessNote) lines.push(`- Visit and access: ${venue.visitAccessNote}`);
      else lines.push("- Visit and access: Ask the venue.");
      lines.push("");
    }
  }

  lines.push(
    "## Floor types",
    "",
    "| Characteristic | What it means | How to verify |",
    "| --- | --- | --- |",
    "| Wood or marked dance floor | Often used for partner dancing | Ask whether the surface is wood and whether street shoes are allowed. |",
    "| Concrete or tile | Hard surfaces can change grip and impact | Ask the venue; do not infer from the address or description. |",
    "| Carpet | Carpet can catch turns and limit pivoting | Ask whether the entire dance area is carpeted. |",
    "| Outdoor or temporary floor | Surface and weather can change the dance conditions | Confirm the floor and a rain or weather plan. |",
    "",
    "## Accessibility",
    "",
    "The public venue profile has an optional visit and access note. Owners and managers may publish entrance steps, lifts, parking information or a public contact.",
    "",
    "An empty note means Ask the venue. It does not mean the venue is inaccessible or step-free.",
    "",
    "## Unknown fields",
    "",
    `Checked active public venues: ${coverage.activeVenues}.`,
    `Venues with a visit and access note: ${coverage.withVisitAccessNote}.`,
    `Venues with no visit and access note: ${coverage.withoutVisitAccessNote}.`,
    "",
    "The public directory does not publish a floor-type field or independently verify a floor.",
    "",
    "## Method",
    "",
    "Source: public active venue detail fields.",
    "Evidence: venue names, public slugs and optional visit/access notes only.",
    "No floor claim is inferred from a description, address, event flyer or listing category.",
    "Confirm floor and access details with the venue before travelling.",
    "",
    "## Find venues",
    "",
    "Browse the [venue directory](https://www.salsasegura.com/venues) or open an [event](https://www.salsasegura.com/calendar)."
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
  const directoryUrl = new URL("/rest/v1/rpc/public_entity_directory", base);
  const response = await fetch(directoryUrl, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_kind: "venue", p_query: "", p_city: null, p_limit: 1000, p_offset: 0 }),
  });
  if (!response.ok) throw new Error(`Venue directory query failed: ${response.status}`);
  const venues = await response.json();
  if (!Array.isArray(venues)) throw new Error("Venue directory returned invalid data");

  const eligible = [];
  for (const venue of venues) {
    if (!venue?.slug || !venue?.name) continue;
    const detailUrl = new URL("/rest/v1/rpc/public_entity_detail", base);
    const detailResponse = await fetch(detailUrl, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_kind: "venue", p_slug: String(venue.slug).toLowerCase() }),
    });
    if (!detailResponse.ok) continue;
    const detail = await detailResponse.json();
    const note = typeof detail?.venue_visit_access_note === "string" ? detail.venue_visit_access_note.trim() : "";
    eligible.push({
      name: venue.name,
      slug: venue.slug,
      city: typeof venue.city === "string" ? venue.city : "City unrecorded",
      visitAccessNote: note || null,
    });
  }

  const coverage = {
    activeVenues: venues.length,
    withVisitAccessNote: eligible.filter((venue) => venue.visitAccessNote).length,
    withoutVisitAccessNote: eligible.filter((venue) => !venue.visitAccessNote).length,
  };
  const eligibleVenues = eligible.filter((venue) => venue.visitAccessNote);
  const payload = { asOf, eligibleVenues, coverage };
  process.stdout.write(process.argv.includes("--markdown")
    ? venueFloorGuideMarkdown(payload)
    : `${JSON.stringify(payload, null, 2)}\n`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
