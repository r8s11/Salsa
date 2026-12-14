// A voluntary, local-only reminder routine (session 375): the visitor picks a
// city and a day, keeps it on this device, and gets a bookmark URL back. No
// email, push or streak; nothing is stored until an explicit save.

import { metroTimeZone, PLATFORM_DEFAULT_TIME_ZONE } from "../../../shared/utils/timezone";

export interface ReturnRoutine {
  city: string;
  /** ISO date (YYYY-MM-DD) the visitor wants to check again. */
  day: string;
}

const KEY = "salsa.return-routine";

/** Reads the routine, or null when there is none or storage is denied. */
export function readReturnRoutine(): ReturnRoutine | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === "object" && parsed !== null &&
      typeof (parsed as ReturnRoutine).city === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test((parsed as ReturnRoutine).day) &&
      (parsed as ReturnRoutine).city.length > 0
    ) {
      return { city: (parsed as ReturnRoutine).city, day: (parsed as ReturnRoutine).day };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Saves the routine. Returns false when storage is denied, so the caller can
 * say so; the bookmark URL still works because it carries the choice itself.
 */
export function saveReturnRoutine(routine: ReturnRoutine): boolean {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(routine));
    return true;
  } catch {
    return false;
  }
}

export function removeReturnRoutine(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // Nothing stored; nothing to remove.
  }
}

/**
 * The bookmark for the routine. The date is a plain calendar date in the
 * city's zone, so it means the same day after a daylight-saving change; the
 * calendar reads `city` and `week`.
 */
export function routineBookmark(routine: ReturnRoutine): string {
  const params = new URLSearchParams({ city: routine.city });
  // The calendar's `week` parameter opens that week; a day inside it is enough.
  params.set("week", routine.day);
  return `/calendar?${params.toString()}`;
}

/** The zone the day is meant in, for an honest label beside the choice. */
export function routineTimeZone(city: string): string {
  return metroTimeZone(city) ?? PLATFORM_DEFAULT_TIME_ZONE;
}
