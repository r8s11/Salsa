/**
 * Instructor teaching offers, usual weekly hours and inquiry intake: the
 * shapes `public_instructor_teaching` returns, and the words shown for them.
 * Unknown stays unknown: a missing price is "not listed", never free, and
 * missing hours are "not listed", never closed.
 */

export const TEACHING_SERVICES = [
  "private_lesson",
  "group_class",
  "workshop",
  "corporate_event",
  "wedding_preparation",
  "virtual_lesson",
  "social_instruction",
  "custom",
] as const;
export type TeachingService = (typeof TEACHING_SERVICES)[number];

export const SERVICE_LABELS: Record<TeachingService, string> = {
  private_lesson: "Private lessons",
  group_class: "Group classes",
  workshop: "Workshops",
  corporate_event: "Corporate events",
  wedding_preparation: "Wedding dance preparation",
  virtual_lesson: "Virtual lessons",
  social_instruction: "Social dance instruction",
  custom: "Custom request",
};

export const TEACHING_LEVELS = ["beginner", "intermediate", "advanced", "all_levels"] as const;
export type TeachingLevel = (typeof TEACHING_LEVELS)[number];
export const LEVEL_LABELS: Record<TeachingLevel, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
  all_levels: "All levels",
};

export type TeachingAudience = "private" | "group";
export const AUDIENCE_LABELS: Record<TeachingAudience, string> = { private: "Private", group: "Group" };

export type TeachingDelivery = "in_person" | "virtual" | "either";
export const DELIVERY_LABELS: Record<TeachingDelivery, string> = {
  in_person: "In person",
  virtual: "Virtual",
  either: "In person or virtual",
};

export const PRICE_UNITS = ["per_hour", "per_lesson", "per_person", "per_package", "per_event"] as const;
export type PriceUnit = (typeof PRICE_UNITS)[number];
export const PRICE_UNIT_LABELS: Record<PriceUnit, string> = {
  per_hour: "per hour",
  per_lesson: "per lesson",
  per_person: "per person",
  per_package: "per package",
  per_event: "per event",
};

export type TeachingIntake = "off" | "open" | "paused";

export type TeachingStyle = { id: string; name: string; slug: string };

export type TeachingOffer = {
  id: string;
  service: TeachingService;
  title: string | null;
  description: string | null;
  audience: TeachingAudience;
  delivery: TeachingDelivery;
  levels: TeachingLevel[];
  metro_slug: string | null;
  metro_name: string | null;
  price_cents: number | null;
  price_currency: string | null;
  price_unit: PriceUnit | null;
  position: number;
  styles: TeachingStyle[];
};

/** ISO weekday (1 = Monday); "HH:MM" local times; an end of "24:00" is midnight. */
export type TeachingWindow = { weekday: number; start: string; end: string };

export type PublicTeaching = {
  offers: TeachingOffer[];
  hours: TeachingWindow[];
  time_zone: string | null;
  intake: TeachingIntake;
};

export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

export function offerTitle(offer: Pick<TeachingOffer, "title" | "service">): string {
  return offer.title || SERVICE_LABELS[offer.service];
}

/** "$25 per person", or "Price not listed" when the instructor gave none. */
export function formatOfferPrice(offer: Pick<TeachingOffer, "price_cents" | "price_currency" | "price_unit">): string {
  if (offer.price_cents === null || !offer.price_currency || !offer.price_unit) return "Price not listed";
  let amount: string;
  try {
    amount = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: offer.price_currency,
      minimumFractionDigits: offer.price_cents % 100 === 0 ? 0 : 2,
    }).format(offer.price_cents / 100);
  } catch {
    amount = `${(offer.price_cents / 100).toFixed(2)} ${offer.price_currency}`;
  }
  return `${amount} ${PRICE_UNIT_LABELS[offer.price_unit]}`;
}

/** "18:00" -> "6:00 PM"; "24:00" -> "midnight". */
export function formatClock(value: string): string {
  if (value === "24:00" || value === "00:00") return "midnight";
  const [h, m] = value.split(":").map(Number);
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** Windows grouped by weekday in Monday-first order; days without windows are left out. */
export function hoursByDay(hours: TeachingWindow[]): { day: string; windows: string[] }[] {
  return WEEKDAYS.flatMap((day, index) => {
    const windows = hours
      .filter((window) => window.weekday === index + 1)
      .sort((a, b) => a.start.localeCompare(b.start))
      .map((window) => `${formatClock(window.start)} – ${formatClock(window.end)}`);
    return windows.length > 0 ? [{ day, windows }] : [];
  });
}

/** "America/New_York" -> "America/New York": the IANA zone, readable. */
export function zoneLabel(zone: string): string {
  return zone.replaceAll("_", " ");
}

export const INTAKE_LABELS: Record<TeachingIntake, string> = {
  open: "Accepting new inquiries",
  paused: "New inquiries paused",
  off: "Not taking inquiries on Salsa Segura yet",
};

/** Lesson-fit criteria on the instructor directory. Every set field is a requirement. */
export type TeachingCriteria = {
  service?: TeachingService;
  /** Dance-style slug; matches the style or one of its substyles. */
  style?: string;
  level?: TeachingLevel;
  audience?: TeachingAudience;
  delivery?: "in_person" | "virtual";
  accepting?: boolean;
  /** "YYYY-MM-DD", read in the searched metro's time zone. */
  date?: string;
  /** "HH:MM"; only with a date. */
  time?: string;
  /** School slug; instructor must have a current confirmed appointment there. */
  school?: string;
  /** Specialty role slug; matches an active artist role on the instructor. */
  specialty?: string;
  /** Language code; must be listed on the instructor's professional profile. */
  language?: string;
};
/** Artist roles offered as discovery specialty filters; labels mirror the profile kit. */
export const SPECIALTY_LABELS: Record<string, string> = {
  instructor: "Instructor",
  musician: "Musician",
  dance_performer: "Dance performer",
  singer: "Singer",
  band: "Band",
};

/** Seeded language vocabulary for discovery filters; the RPC validates against public.languages. */
export const LANGUAGE_OPTIONS: { code: string; name: string }[] = [
  { code: "en", name: "English" },
  { code: "es", name: "Spanish" },
  { code: "pt", name: "Portuguese" },
  { code: "fr", name: "French" },
  { code: "ht", name: "Haitian Creole" },
  { code: "it", name: "Italian" },
  { code: "de", name: "German" },
  { code: "nl", name: "Dutch" },
  { code: "pl", name: "Polish" },
  { code: "ru", name: "Russian" },
  { code: "el", name: "Greek" },
  { code: "he", name: "Hebrew" },
  { code: "ar", name: "Arabic" },
  { code: "hi", name: "Hindi" },
  { code: "tl", name: "Tagalog" },
  { code: "zh", name: "Chinese" },
  { code: "ja", name: "Japanese" },
  { code: "ko", name: "Korean" },
];

export function hasTeachingCriteria(teaching: TeachingCriteria | undefined): boolean {
  return Boolean(teaching && Object.values(teaching).some(Boolean));
}
