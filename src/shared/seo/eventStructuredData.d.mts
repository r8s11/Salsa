export declare const STRUCTURED_DATA_ORIGIN: string;

export type StructuredEventSource = {
  title?: string | null;
  description?: string | null;
  event_date?: string | null;
  status?: string | null;
  location?: string | null;
  address?: string | null;
  rsvp_link?: string | null;
  price_type?: string | null;
  price_amount?: number | null;
  /** Only a recorded ISO code is emitted; no platform default is assumed. */
  price_currency?: string | null;
  image_url?: string | null;
  image_urls?: readonly (string | null | undefined)[] | null;
  public_entities?: {
    organizer?: { kind?: string | null; name?: string | null; slug?: string | null } | null;
  } | null;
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
