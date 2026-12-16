import type { GuideSlug } from "./guides";

export interface GuideGroup {
  /** Stable fragment id, used for the group label id. */
  id: string;
  label: string;
  slugs: readonly GuideSlug[];
}

/**
 * One category per guide, in the order the help index lists them.
 * A visitor picks a group by what they are trying to do, not by job title.
 */
export const GUIDE_GROUPS: readonly GuideGroup[] = [
  {
    id: "start-here",
    label: "Start here",
    slugs: ["faq", "dancers", "primera-noche"],
  },
  {
    id: "your-listing",
    label: "Your listing",
    slugs: ["djs", "venues", "organizers", "artists", "schools", "listing-access"],
  },
  {
    id: "find-a-night",
    label: "Find a night",
    slugs: [
      "affordable-dance",
      "dancing-alone",
      "dance-calendar-formats",
      "recurring-nights",
      "venue-floor-guide",
    ],
  },
  {
    id: "dance-well",
    label: "Dance well",
    slugs: ["on1-on2", "salsa-social-etiquette", "dance-shoes", "dance-vocabulary"],
  },
  {
    id: "music-and-travel",
    label: "Music and travel",
    slugs: ["salsa-music-listening-guide", "congress-planning-guide"],
  },
  {
    id: "about-the-listings",
    label: "About the listings",
    slugs: ["listing-methodology", "metro-scene-snapshot"],
  },
];

export function groupForGuide(slug: GuideSlug): GuideGroup | undefined {
  return GUIDE_GROUPS.find((group) => group.slugs.includes(slug));
}
