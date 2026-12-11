import type { City, EventType } from "../events/model/types";
import type { EventFormDraft } from "../events/components/EventForm";
import type { Metro } from "../metros/model/metro";
import { resolveMetroSlug } from "../metros/model/metro";
import type { ExtractedEvent } from "./types";

/**
 * Maps a flyer extraction onto the submit-event draft. The extraction speaks
 * flyer text (free-form city names, "$20", "Social"); the form speaks enums,
 * slugs, and split price fields — this is the translation layer.
 *
 * Rules, all in service of "a wrong prefill is worse than a blank field":
 * - Free-text fields fill only when the draft's field is still empty, so
 *   anything the user already typed is never clobbered.
 * - Enum fields (`event_type`, `price_type`) fill only when still unset.
 * - `city` always has a value (the viewer's current city default, not typed
 *   work), so a confident locality match replaces it.
 * - Anything with a value that cannot be mapped confidently is reported in
 *   `skipped` for the UI notice — never guessed.
 */
export type PrefillResult = {
  draft: EventFormDraft;
  /** Human labels of fields the extraction filled, for the confirm notice. */
  filled: string[];
  /** Human labels of fields that had extraction values but no confident map. */
  skipped: string[];
  /**
   * Each field this run wrote, with the value the draft now holds. Stored with
   * the draft and passed back as `before`, so a later run reports only fields
   * whose value changes again instead of repeating every field it once filled.
   */
  applied: Partial<Record<keyof EventFormDraft, unknown>>;
};

/** The draft fields each `filled` label can write, so a later edit can reset it. */
const FILLED_LABEL_FIELDS: Record<string, ReadonlyArray<keyof EventFormDraft>> = {
  Title: ["title"],
  Description: ["description"],
  "Event type": ["event_type", "event_types"],
  City: ["city", "sublocation"],
  Date: ["event_date"],
  "Start time": ["event_time"],
  Venue: ["location"],
  Address: ["address"],
  Price: ["price_type", "price_amount"],
  "RSVP link": ["rsvp_link"],
  "Dance styles": ["dance_styles"],
};

/**
 * Narrows a prefill's `filled` notice to labels whose values still differ
 * between `before` and `after`. Extraction reports what it proposed; an admin
 * editor restores fields edited afterwards, so a cleared or corrected field
 * must not be announced as filled.
 */
export function changedFilledLabels(
  filled: readonly string[],
  before: EventFormDraft,
  after: EventFormDraft
): string[] {
  return filled.filter((label) => {
    const fields = FILLED_LABEL_FIELDS[label];
    if (!fields) return true;
    return fields.some((field) => JSON.stringify(after[field]) !== JSON.stringify(before[field]));
  });
}

const EVENT_TYPE_ALIASES: Record<string, EventType> = {
  social: "social",
  socials: "social",
  class: "class",
  classes: "class",
  lesson: "class",
  lessons: "class",
  workshop: "workshop",
  workshops: "workshop",
  intensive: "workshop",
  masterclass: "workshop",
  "live music": "live_music",
  "live-music": "live_music",
  live_music: "live_music",
  concert: "concert",
  concerts: "concert",
};

/** The slug-chips `EventForm` offers on the submit surface. */
const DANCE_STYLE_ALIASES: Record<string, string> = {
  salsa: "salsa",
  bachata: "bachata",
  kizomba: "kizomba",
  merengue: "merengue",
  "cha-cha": "cha-cha",
  "cha cha": "cha-cha",
  chacha: "cha-cha",
  zouk: "zouk",
  "brazilian zouk": "zouk",
  "afro-cuban": "afro-cuban",
  "afro cuban": "afro-cuban",
  afrocuban: "afro-cuban",
};

const FREE_PRICE_PATTERN = /^(free|no\s+cover|cover\s+free)$/i;
const PAID_PRICE_PATTERN =
  /^\$?\s*(\d+(?:\.\d{1,2})?)(?:\s*(?:-|–|—|to|\/)\s*\$?\s*\d+(?:\.\d{1,2})?)?\s*(usd|dollars?)?$/i;

function mapDanceStyles(values: string[]): string[] {
  const mapped = values.map((value) => DANCE_STYLE_ALIASES[value.trim().toLowerCase()] ?? null);
  return mapped.filter(
    (slug, index): slug is string => slug !== null && mapped.indexOf(slug) === index
  );
}

function mapEventTypes(value: string): EventType[] {
  const mapped = value.split(/[,/+&]|\band\b/i).map(
    (part) => EVENT_TYPE_ALIASES[part.trim().toLowerCase()]
  );
  return mapped.every(Boolean) ? [...new Set(mapped)] : [];
}

function mapCity(
  value: string,
  metros: ReadonlyArray<Pick<Metro, "slug" | "name">>
): City | null {
  const locality = value
    .split(",")[0]
    .trim()
    .toLowerCase()
    .replace(/\s+[a-z]{2}$/, "")
    .trim();
  return resolveMetroSlug(locality, metros);
}

function mapPrice(value: string): { price_type: "free" | "paid"; price_amount: string } | null {
  const trimmed = value.trim();
  if (FREE_PRICE_PATTERN.test(trimmed)) return { price_type: "free", price_amount: "" };
  const match = trimmed.match(PAID_PRICE_PATTERN);
  if (match) return { price_type: "paid", price_amount: match[1] };
  return null;
}

/**
 * `preserveCity`: set once the user has chosen the event city themselves (the
 * draft cannot tell a typed city from the viewer default). The flyer's city is
 * then ignored instead of replacing their choice.
 *
 * `edited`: fields the person has changed since the composer opened. Their
 * value is kept exactly as it is and is never reported as filled, so the review
 * notice names only fields whose value the extraction actually changed.
 *
 * `before`: the `applied` map of the previous run. A field still holding what
 * that run left there was not touched since, so it is not reported again.
 */
export type PrefillOptions = {
  preserveCity?: boolean;
  edited?: ReadonlySet<keyof EventFormDraft>;
  before?: Partial<Record<keyof EventFormDraft, unknown>>;
};

export function applyExtractionToDraft(
  extraction: ExtractedEvent,
  draft: EventFormDraft,
  metros: ReadonlyArray<Pick<Metro, "slug" | "name">>,
  options: PrefillOptions = {}
): PrefillResult {
  const next: EventFormDraft = { ...draft, dance_styles: [...draft.dance_styles] };
  const filled: string[] = [];
  const skipped: string[] = [];
  const applied: Partial<Record<keyof EventFormDraft, unknown>> = {};
  const editable = (key: keyof EventFormDraft) => !options.edited?.has(key);
  // Remember what this run left in a field, and name it in the notice only
  // when its value differs from what the previous run left there.
  const report = (key: keyof EventFormDraft, label: string, previous: unknown) => {
    applied[key] = next[key];
    if (
      options.before &&
      key in options.before &&
      JSON.stringify(options.before[key]) === JSON.stringify(previous)
    )
      return;
    if (!filled.includes(label)) filled.push(label);
  };

  const fillText = (
    key: "title" | "description" | "location" | "address" | "rsvp_link",
    value: string | null,
    label: string
  ) => {
    if (value && !next[key] && editable(key)) {
      const previous = next[key];
      next[key] = value;
      report(key, label, previous);
    }
  };

  fillText("title", extraction.title, "Title");

  if (extraction.details.length > 0 && !next.description && editable("description")) {
    const previous = next.description;
    next.description = extraction.details.join("\n\n");
    report("description", "Description", previous);
  }

  if (extraction.event_type) {
    const mapped = mapEventTypes(extraction.event_type);
    if (mapped.length && !next.event_type && !next.event_types?.length && editable("event_type")) {
      const previous = next.event_type;
      next.event_type = mapped[0];
      next.event_types = mapped;
      report("event_type", "Event type", previous);
    } else if (!mapped.length) {
      skipped.push("Event type");
    }
  }

  if (extraction.city) {
    const mapped = mapCity(extraction.city, metros);
    if (!mapped) {
      // Reported even when the person's own city is kept: the flyer's locality
      // is still unreadable and the notice tells them so.
      skipped.push("City");
    } else if (!options.preserveCity && next.city !== mapped && editable("city")) {
      const previous = next.city;
      next.city = mapped;
      next.sublocation = "";
      report("city", "City", previous);
    }
  }

  if (extraction.date && !next.event_date && editable("event_date")) {
    const previous = next.event_date;
    next.event_date = extraction.date;
    report("event_date", "Date", previous);
  }
  if (extraction.start_time && !next.event_time && editable("event_time")) {
    const previous = next.event_time;
    next.event_time = extraction.start_time;
    report("event_time", "Start time", previous);
  }

  // Flat event fields win; the structured venue only fills a gap. Its city is
  // the venue's locality and is never promoted to the event city.
  fillText("location", extraction.venue_name ?? extraction.venue?.name ?? null, "Venue");
  fillText("address", extraction.address ?? extraction.venue?.address ?? null, "Address");

  if (extraction.price && !next.price_type && editable("price_type") && editable("price_amount")) {
    const mapped = mapPrice(extraction.price);
    if (mapped) {
      const previous = next.price_type;
      next.price_type = mapped.price_type;
      next.price_amount = mapped.price_amount;
      report("price_type", "Price", previous);
    } else {
      skipped.push("Price");
    }
  }

  fillText("rsvp_link", extraction.website, "RSVP link");

  const mappedStyles = mapDanceStyles(extraction.dance_styles);
  const fresh = mappedStyles.filter((slug) => !next.dance_styles.includes(slug));
  if (fresh.length > 0 && editable("dance_styles")) {
    const previous = next.dance_styles;
    next.dance_styles = [...next.dance_styles, ...fresh];
    report("dance_styles", "Dance styles", previous);
  }
  if (extraction.dance_styles.length > 0 && mappedStyles.length === 0) {
    skipped.push("Dance styles");
  }

  return { draft: next, filled, skipped, applied };
}
