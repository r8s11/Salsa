export type EventAnswerId =
  | "what"
  | "when"
  | "where"
  | "cost"
  | "type"
  | "styles"
  | "who"
  | "dress"
  | "arrival"
  | "accessibility"
  | "age";

export interface EventAnswer {
  id: EventAnswerId;
  question: string;
  answer: string;
}

export interface EventAnswerSource {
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
  price_type?: string | null;
  price_amount?: number | string | null;
  dress_code?: string | null;
  arrival_note?: string | null;
  accessibility_note?: string | null;
  age_limit?: string | null;
  image_url?: string | null;
  image_urls?: readonly (string | null | undefined)[] | null;
  public_entities?: {
    venue?: { name?: string | null } | null;
    organizer?: { name?: string | null } | null;
  } | null;
  taxonomy_terms?: ReadonlyArray<{ name?: string | null; category?: string | null }>;
}

export declare function whenLabel(event: EventAnswerSource | null | undefined, timeZone?: string | null): string;

export declare function buildEventAnswers(event: EventAnswerSource | null | undefined): EventAnswer[];

export declare function eventAnswerSummary(event: EventAnswerSource | null | undefined, limit?: number): string;

export declare function eventHasFlyer(event: EventAnswerSource | null | undefined): boolean;
