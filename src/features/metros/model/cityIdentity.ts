/**
 * Canonical city identity helpers (sessions 453–454).
 *
 * Pure normalization only: turns equivalent naming variations into the same key
 * while preserving the administrative tuple so same-named cities in different
 * regions stay distinct. No database or provider calls live here.
 */

export type GeographicIdentityInput = {
  name: string;
  region?: string | null;
  country?: string | null;
};

export type CanonicalGeographicIdentity = {
  /** Normalized display-friendly name, preserving words from the input. */
  name: string;
  /** Key used for city-name lookup and uniqueness. */
  nameKey: string;
  /** Two-letter region code when recognized, else normalized text or null. */
  regionCode: string | null;
  /** Two-letter country code when recognized, else normalized text or null. */
  countryCode: string | null;
  /** Uniqueness key for the city + region + country tuple. */
  identityKey: string;
};

/** US states and DC: name variants mapped to USPS codes. */
const US_REGION_CODES: Record<string, string> = {
  alabama: "AL", alaska: "AK", arizona: "AZ", arkansas: "AR", california: "CA",
  colorado: "CO", connecticut: "CT", delaware: "DE", florida: "FL", georgia: "GA",
  hawaii: "HI", idaho: "ID", illinois: "IL", indiana: "IN", iowa: "IA",
  kansas: "KS", kentucky: "KY", louisiana: "LA", maine: "ME", maryland: "MD",
  massachusetts: "MA", michigan: "MI", minnesota: "MN", mississippi: "MS",
  missouri: "MO", montana: "MT", nebraska: "NE", nevada: "NV", "new hampshire": "NH",
  "new jersey": "NJ", "new mexico": "NM", "new york": "NY", "north carolina": "NC",
  "north dakota": "ND", ohio: "OH", oklahoma: "OK", oregon: "OR", pennsylvania: "PA",
  "rhode island": "RI", "south carolina": "SC", "south dakota": "SD", tennessee: "TN",
  texas: "TX", utah: "UT", vermont: "VT", virginia: "VA", washington: "WA",
  "west virginia": "WV", wisconsin: "WI", wyoming: "WY", "district of columbia": "DC",
};

const US_REGION_SET = new Set(Object.values(US_REGION_CODES));

/** Common country names and ISO-style codes mapped to lowercase alpha-2. */
const COUNTRY_CODES: Record<string, string> = {
  "united states": "us", "united states of america": "us", usa: "us", us: "us",
  "u.s.": "us", "u.s.a.": "us", canada: "ca", mexico: "mx", "united kingdom": "gb",
  uk: "gb", "great britain": "gb", ireland: "ie", france: "fr", germany: "de",
  spain: "es", italy: "it", portugal: "pt", australia: "au", "new zealand": "nz",
};

const VARIANT_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\bst\b/gi, "saint"],
  [/\bft\b/gi, "fort"],
];

export function foldText(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’']/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

/** Normalized city name key. Does not infer a region from the city name. */
export function normalizeCityName(value: string): string {
  let text = foldText(value);
  for (const [pattern, replacement] of VARIANT_REPLACEMENTS) {
    text = text.replace(pattern, replacement);
  }
  return text.replace(/\s+/g, " ").trim();
}

/** Normalize a region/state name or abbreviation to a compact code. */
export function normalizeRegionCode(value: string | null | undefined): string | null {
  const folded = foldText(value ?? "");
  if (!folded) return null;
  const compact = folded.replace(/\s+/g, "");
  if (compact.length === 2) return compact.toUpperCase();
  const mapped = US_REGION_CODES[folded];
  if (mapped) return mapped;
  return folded;
}

export function isKnownUsRegion(code: string): boolean {
  return US_REGION_SET.has(code);
}

/** Normalize a country name/code to lowercase alpha-2 where recognized. */
export function normalizeCountryCode(value: string | null | undefined): string | null {
  const folded = foldText(value ?? "");
  if (!folded) return null;
  const compact = folded.replace(/\s+/g, "");
  if (compact.length === 2) return compact.toLowerCase();
  const mapped = COUNTRY_CODES[folded];
  if (mapped) return mapped;
  const twoLetter = Object.entries(COUNTRY_CODES).find(([name]) => name.replace(/\s+/g, "") === compact);
  return twoLetter?.[1] ?? folded;
}

/** Normalized, URL-safe city slug including region/country disambiguation. */
export function normalizeCitySlug(input: GeographicIdentityInput): string {
  const identity = canonicalCityIdentity(input);
  const parts = [identity.nameKey.replace(/\s+/g, "-"), identity.regionCode, identity.countryCode]
    .filter((part): part is string => Boolean(part))
    .map((part) => part.toLowerCase())
    .join("-");
  return parts.replace(/-+/g, "-").replace(/^-|-$/g, "");
}

export function canonicalCityIdentity(input: GeographicIdentityInput): CanonicalGeographicIdentity {
  const nameKey = normalizeCityName(input.name);
  const regionCode = normalizeRegionCode(input.region);
  const countryCode = normalizeCountryCode(input.country);
  const displayName = nameKey
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
  return {
    name: displayName,
    nameKey,
    regionCode,
    countryCode,
    identityKey: [nameKey, regionCode ?? "", countryCode ?? ""].join("|"),
  };
}

/** Equivalent representations resolve to the same key; distinct tuples stay distinct. */
export function cityIdentityKey(input: GeographicIdentityInput): string {
  return canonicalCityIdentity(input).identityKey;
}
