export declare const STRIP_LIMIT: number;
export type ProfileMedia = { src: string; alt: string; to?: string };
export declare function profileMedia(detail: {
  entity: { image_url?: string | null };
  upcoming: { title?: string | null; slug?: string | null; event_date?: string | null; image_url?: string | null }[];
  past: { title?: string | null; slug?: string | null; event_date?: string | null; image_url?: string | null }[];
}): ProfileMedia[];
