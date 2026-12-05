import type { TeachingLevel } from "./teaching";

/**
 * The structured professional profile an instructor's team lists, as
 * `public_instructor_profile` returns it for active listings. Every key is
 * absent when unknown: a missing year is not 0, a missing list is not empty.
 * Nothing here is verified; training and certifications are listed by the
 * instructor. Specialties fall back to ["instructor"].
 */
export type ProfileStyle = { id: string; name: string; slug: string; parent_slug: string | null; parent_name: string | null };
export type ProfileLanguage = { code: string; name: string };
export type ProfileServiceArea = { metro_slug: string; metro_name: string; neighborhood: string | null };
export type ProfileTraining = { title: string; source: string | null; year_from: number | null; year_to: number | null };
export type ProfileCertification = { title: string; source: string | null; year: number | null };

export type PublicInstructorProfile = {
  introduction?: string;
  biography?: string;
  philosophy?: string;
  years_dancing?: number;
  years_teaching?: number;
  levels?: TeachingLevel[];
  primary_metro?: { slug: string; name: string };
  styles?: ProfileStyle[];
  languages?: ProfileLanguage[];
  service_areas?: ProfileServiceArea[];
  training?: ProfileTraining[];
  certifications?: ProfileCertification[];
  specialties: string[];
  listed_by_instructor: true;
};
