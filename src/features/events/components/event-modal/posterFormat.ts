import { metroLabelFromSlug, metroShortCode } from "../../../metros/model/metro";

export type PosterFormat = "story" | "feed";

/** Export sizes: an Instagram Story and a 4:5 feed cut. */
export const POSTER_SIZE: Record<PosterFormat, { width: number; height: number }> = {
  story: { width: 1080, height: 1920 },
  feed: { width: 1080, height: 1350 },
};

/**
 * Hand-picked metropolitan codes printed on a poster's catalogue line
 * (`SS-… · NYC`). Only overrides: a metro that is not listed here gets its code
 * from its own name, so a newly registered city needs no frontend change.
 */
export const POSTER_CITY_CODES: Record<string, string> = {
  boston: "BOS",
  "new-york-city": "NYC",
  miami: "MIA",
  orlando: "ORL",
  "los-angeles": "LA",
  atlanta: "ATL",
  "washington-dc": "DC",
  "san-francisco": "SF",
  austin: "ATX",
  dallas: "DAL",
  houston: "HOU",
  "portland-maine": "PWM",
};

/**
 * Catalogue code for a metro slug. Curated codes win; any other registered
 * metro is shortened from its name ("testville" → "TES"), and an empty city
 * prints nothing.
 */
export function posterCityCode(city: string | null | undefined): string {
  if (!city) return "";
  return POSTER_CITY_CODES[city] ?? metroShortCode(metroLabelFromSlug(city));
}

/**
 * Price text for the poster, or null when the event's price is unspecified.
 * A missing price is not a free event, so the poster must not claim "Free".
 */
export function posterPriceLabel(event: {
  priceType?: "free" | "paid" | null;
  priceAmount?: number | null;
}): string | null {
  if (event.priceType === "free") return "Free";
  if (event.priceType === "paid" && event.priceAmount != null) return `$${event.priceAmount}`;
  return null;
}
