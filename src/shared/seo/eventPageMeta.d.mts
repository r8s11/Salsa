export interface EventPageHead {
  path: string | null;
  title: string;
  description: string;
  canonical: string | undefined;
  robots: "index, follow" | "noindex, follow";
  image: string | undefined;
  answerSummary: string;
}

export declare function eventPageHead(
  event: {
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
    price_type?: string | null;
    price_amount?: number | string | null;
    rsvp_link?: string | null;
    image_url?: string | null;
    image_urls?: readonly (string | null | undefined)[] | null;
    poster_image_url?: string | null;
    recurrence?: string | null;
    public_entities?: {
      venue?: { name?: string | null } | null;
      organizer?: { name?: string | null } | null;
    } | null;
    taxonomy_terms?: ReadonlyArray<{ name?: string | null; category?: string | null }>;
  } | null | undefined,
  options?: { now?: number }
): EventPageHead;
