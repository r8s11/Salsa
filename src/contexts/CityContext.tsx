import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import type { City } from "../types/events";
import { CityContext } from "./cityContextObject";
import { useAuth } from "./useAuth";
import { posthog } from "../shared/analytics/posthog";
import { useOwnProfile } from "../features/account/hooks/useOwnProfile";
import { useActiveMetros, useMetros } from "../features/metros/hooks/useMetros";
import { useApproximateLocation } from "../features/metros/hooks/useApproximateLocation";
import { chooseMetro, rankMetros } from "../features/metros/model/metro";
import {
  normalizeSubLocation,
  type SubLocation,
} from "../features/metros/model/sublocation";
import { normalizeNeighborhood } from "../features/metros/model/neighborhood";

export type { City };

// Only a hand-picked metro is remembered. The previous key stored whatever
// city was on screen, including the old hardcoded default, so it says
// nothing about what the visitor chose and is dropped.
const STORAGE_KEY = "salsa.metro";
const SUBLOCATION_STORAGE_KEY = "salsa.sublocation";
const NEIGHBORHOOD_STORAGE_KEY = "salsa.neighborhood";
const LEGACY_STORAGE_KEY = "salsa.city";

// Denied storage (private mode, quota, blocking) degrades to in-memory only:
// a remembered city is a convenience, never a reason to break the provider.
function storageGet(key: string): string | null {
  try { return window.localStorage.getItem(key); } catch { return null; }
}
function storageSet(key: string, value: string): void {
  try { window.localStorage.setItem(key, value); } catch { /* in-memory only */ }
}
function storageRemove(key: string): void {
  try { window.localStorage.removeItem(key); } catch { /* in-memory only */ }
}

function readStoredCity(): City | null {
  if (typeof window === "undefined") return null;
  storageRemove(LEGACY_STORAGE_KEY);
  return storageGet(STORAGE_KEY);
}

function readStoredSubLocation(): SubLocation | null {
  if (typeof window === "undefined") return null;
  return normalizeSubLocation(
    storageGet(STORAGE_KEY),
    storageGet(SUBLOCATION_STORAGE_KEY)
  );
}

export function CityProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const { profile, isLoading: profileLoading } = useOwnProfile(user?.id);
  const { metros, loading: metrosLoading } = useMetros();
  const {
    activeMetros,
    loading: activeLoading,
    fetching: activeFetching,
    loadFailed: activeLoadFailed,
    error: activeMetrosError,
    refetch: refetchActiveMetros,
  } = useActiveMetros();

  const [explicit, setExplicit] = useState<City | null>(null);
  const [explicitSubLocation, setExplicitSubLocation] = useState<SubLocation | null>(null);
  const [explicitNeighborhood, setExplicitNeighborhood] = useState<string | null>(null);
  const [stored, setStored] = useState<City | null>(readStoredCity);
  const [storedSubLocation, setStoredSubLocation] = useState<SubLocation | null>(
    readStoredSubLocation
  );
  const [storedNeighborhood, setStoredNeighborhood] = useState<string | null>(() =>
    typeof window === "undefined" ? null : normalizeNeighborhood(
      stored, normalizeSubLocation(stored, storedSubLocation),
      storageGet(NEIGHBORHOOD_STORAGE_KEY)
    )
  );
  // "Events near me" outranks the profile city for the rest of the session.
  const [ignoreProfile, setIgnoreProfile] = useState(false);

  const profileCity = ignoreProfile ? null : (profile?.city ?? null);
  const hasPreference = Boolean(explicit || profileCity || stored);
  const profilePending = authLoading || (!ignoreProfile && profileLoading);
  const location = useApproximateLocation(!hasPreference && !profilePending);

  const choice = useMemo(
    () =>
      chooseMetro({
        explicit,
        profile: profileCity,
        stored,
        coords: location.coords,
        metros,
        active: activeMetros,
      }),
    [explicit, profileCity, stored, location.coords, metros, activeMetros]
  );

  const resolving =
    metrosLoading ||
    profilePending ||
    (choice.source !== "explicit" && choice.source !== "profile" && choice.source !== "stored"
      ? activeLoading || !location.settled
      : false);

  const ranked = useMemo(
    () => rankMetros(activeMetros, location.coords),
    [activeMetros, location.coords]
  );
  const subLocation = normalizeSubLocation(
    choice.slug,
    explicit ? explicitSubLocation : stored === choice.slug ? storedSubLocation : null
  );
  const neighborhood = normalizeNeighborhood(
    choice.slug, subLocation,
    explicit ? explicitNeighborhood : stored === choice.slug ? storedNeighborhood : null
  );

  // Every PostHog event carries the visitor's current metro.
  const resolvedCity = resolving ? null : choice.slug;
  useEffect(() => {
    if (resolvedCity) posthog.register({ metro: resolvedCity });
  }, [resolvedCity]);

  useEffect(() => {
    if (stored) storageSet(STORAGE_KEY, stored);
    else storageRemove(STORAGE_KEY);
    if (stored && storedSubLocation) {
      storageSet(SUBLOCATION_STORAGE_KEY, storedSubLocation);
    } else {
      storageRemove(SUBLOCATION_STORAGE_KEY);
    }
    if (stored && storedNeighborhood) {
      storageSet(NEIGHBORHOOD_STORAGE_KEY, storedNeighborhood);
    } else {
      storageRemove(NEIGHBORHOOD_STORAGE_KEY);
    }
  }, [stored, storedSubLocation, storedNeighborhood]);

  const setCity = useCallback((next: City, nextSubLocation: SubLocation | null = null, nextNeighborhood: string | null = null) => {
    const validSubLocation = normalizeSubLocation(next, nextSubLocation);
    const validNeighborhood = normalizeNeighborhood(next, validSubLocation, nextNeighborhood);
    setExplicit(next);
    setExplicitSubLocation(validSubLocation);
    setStored(next);
    setStoredSubLocation(validSubLocation);
    setExplicitNeighborhood(validNeighborhood);
    setStoredNeighborhood(validNeighborhood);
  }, []);

  const requestLocation = location.request;
  const chooseNearMe = useCallback(() => {
    setExplicit(null);
    setExplicitSubLocation(null);
    setStored(null);
    setStoredSubLocation(null);
    setExplicitNeighborhood(null);
    setStoredNeighborhood(null);
    setIgnoreProfile(true);
    requestLocation();
  }, [requestLocation]);

  const value = useMemo(
    () => ({
      city: resolving ? null : choice.slug,
      subLocation: resolving ? null : subLocation,
      neighborhood: resolving ? null : neighborhood,
      source: choice.source,
      resolving,
      activeMetrosLoadFailed: activeLoadFailed,
      activeMetrosLoading: activeLoading,
      activeMetrosFetching: activeFetching,
      setCity,
      refetchActiveMetros,
      chooseNearMe,
      activeMetros: ranked,
      activeMetrosError,
      locationStatus: location.status,
    }),
    [
      resolving,
      choice,
      subLocation,
      neighborhood,
      activeLoadFailed,
      activeLoading,
      activeFetching,
      setCity,
      refetchActiveMetros,
      chooseNearMe,
      ranked,
      activeMetrosError,
      location.status,
    ]
  );

  return <CityContext.Provider value={value}>{children}</CityContext.Provider>;
}
