export declare const STRUCTURED_DATA_ORIGIN: string;

export type StructuredEventSource = {
  title?: string | null;
  description?: string | null;
  event_date?: string | null;
  location?: string | null;
  address?: string | null;
  rsvp_link?: string | null;
  price_type?: string | null;
  price_amount?: number | null;
  image_url?: string | null;
  image_urls?: readonly (string | null | undefined)[] | null;
};

export declare function eventStartInstant(eventDate: unknown): string;

export declare function eventFlyerUrls(event?: StructuredEventSource | null): string[];

export declare function buildEventStructuredData(
  event: StructuredEventSource | null | undefined,
  path?: string | null
): Record<string, unknown> | null;

export declare function eventStructuredDataScript(
  event: StructuredEventSource | null | undefined,
  path?: string | null
): string | null;
