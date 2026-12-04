import type { ReactNode } from "react";
import { matchPath, useLocation, useSearchParams } from "react-router-dom";
import { CityContext, type CityContextValue } from "../contexts/cityContextObject";
import { useCity } from "../contexts/useCity";
import { useMetros } from "../features/metros/hooks/useMetros";
import { resolveMetroSlug } from "../features/metros/model/metro";
import { normalizeNeighborhood } from "../features/metros/model/neighborhood";
import { normalizeSubLocation } from "../features/metros/model/sublocation";

/** The destination scopes this route's display and queries, not the saved home. */
export default function PublicMetroScope({ children }: { children: ReactNode }) {
  const home = useCity();
  const { pathname } = useLocation();
  const [search, setSearch] = useSearchParams();
  const { metros } = useMetros();
  const metroHome = matchPath("/events/:metro", pathname);
  const itinerary = matchPath("/itineraries/:metro/:weekStart", pathname);
  const calendar = matchPath("/calendar", pathname);
  const requested = metroHome?.params.metro ?? itinerary?.params.metro ?? (calendar ? search.get("city") : null);
  const city = resolveMetroSlug(requested, metros);
  if (!city) return <CityContext.Provider value={home}>{children}</CityContext.Provider>;

  const subLocation = normalizeSubLocation(city, search.get("borough"));
  const neighborhood = normalizeNeighborhood(city, subLocation, search.get("neighborhood"));
  const calendarParams = new URLSearchParams({ city });
  if (subLocation) calendarParams.set("borough", subLocation);
  if (neighborhood) calendarParams.set("neighborhood", neighborhood);
  const leaveCalendarScope = () => {
    if (!calendar) return;
    setSearch((current) => {
      const next = new URLSearchParams(current);
      next.delete("city");
      next.delete("borough");
      next.delete("neighborhood");
      return next;
    }, { replace: true });
  };
  const scope: CityContextValue = {
    ...home,
    city,
    subLocation,
    neighborhood,
    calendarPath: `/calendar?${calendarParams}`,
    resolving: false,
    source: "explicit",
    setCity: (...args) => { home.setCity(...args); leaveCalendarScope(); },
    chooseNearMe: () => { home.chooseNearMe(); leaveCalendarScope(); },
  };
  return <CityContext.Provider value={scope}>{children}</CityContext.Provider>;
}
