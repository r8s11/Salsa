export type EventReadinessSeverity = "blocking" | "advisory";

export type EventReadinessCode =
  | "title_missing"
  | "event_type_missing"
  | "date_invalid"
  | "city_missing"
  | "place_missing"
  | "canonical_path_missing"
  | "time_zone_invalid"
  | "title_weak"
  | "description_missing"
  | "description_weak"
  | "time_zone_unresolved"
  | "end_time_unknown"
  | "price_missing"
  | "price_amount_missing"
  | "image_missing"
  | "image_invalid"
  | "organizer_missing"
  | "venue_link_missing"
  | "rsvp_link_invalid"
  | "dance_styles_missing";

export type EventReadinessField =
  | "title"
  | "event_type"
  | "event_date"
  | "city"
  | "location"
  | "slug"
  | "description"
  | "price_type"
  | "price_amount"
  | "image_url"
  | "host"
  | "rsvp_link"
  | "dance_styles";

export interface EventReadinessFinding {
  code: EventReadinessCode;
  severity: EventReadinessSeverity;
  field: EventReadinessField;
  message: string;
  correction: string;
}

export interface EventPublicFacts {
  id: string;
  slug: string;
  path: string | null;
  title: string;
  description: string;
  startInstant: string;
  timeZone: string | null;
  timeZoneSource: "event" | "series" | "venue" | "metro" | null;
  invalidTimeZone: { value: string; source: string } | null;
  city: string;
  venueName: string;
  address: string;
  organizerName: string;
  organizerLinked: boolean;
  venueLinked: boolean;
  eventTypes: string[];
  flyers: string[];
  invalidFlyerCount: number;
  priceType: "free" | "paid" | null;
  priceAmount: number | null;
  rsvpLink: string;
}

export interface EventReadinessResult {
  ready: boolean;
  blocking: EventReadinessFinding[];
  advisory: EventReadinessFinding[];
  findings: EventReadinessFinding[];
  facts: EventPublicFacts;
}

export interface EventReadinessSource {
  id?: string | null;
  slug?: string | null;
  title?: string | null;
  description?: string | null;
  event_date?: string | null;
  event_type?: string | null;
  event_types?: readonly string[] | null;
  city?: string | null;
  location?: string | null;
  address?: string | null;
  host?: string | null;
  time_zone?: string | null;
  series_time_zone?: string | null;
  venue_time_zone?: string | null;
  image_url?: string | null;
  image_urls?: readonly (string | null | undefined)[] | null;
  price_type?: string | null;
  price_amount?: number | string | null;
  rsvp_link?: string | null;
  public_entities?: {
    venue?: { slug?: string | null; id?: string | null; name?: string | null } | null;
    organizer?: { slug?: string | null; id?: string | null; name?: string | null } | null;
  } | null;
  taxonomy_terms?: ReadonlyArray<{ name?: string | null; category?: string | null }>;
  dance_styles?: readonly string[] | null;
};

export declare function eventStyles(event?: EventReadinessSource | null): string[];

export declare const EVENT_READINESS_RULES: Record<
  EventReadinessCode,
  { severity: EventReadinessSeverity; field: EventReadinessField }
>;

export declare function eventTypeList(event?: EventReadinessSource | null): string[];

export declare function metroZone(city: unknown): string | null;

export declare function resolveEventZone(event?: EventReadinessSource | null): {
  value: string | null;
  source: "event" | "series" | "venue" | "metro" | null;
  invalid?: { value: string; source: string };
};

export declare function eventPublicFacts(event?: EventReadinessSource | null): EventPublicFacts;

export declare function isHttpUrl(value: unknown): boolean;

export declare function evaluateEventReadiness(
  event?: EventReadinessSource | null,
  options?: { requireCanonicalPath?: boolean }
): EventReadinessResult;
