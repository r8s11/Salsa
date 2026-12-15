import Hero from "../components/marketing/Hero";
import Events from "../features/events/components/Events";
import FirstNight from "../components/marketing/FirstNight";
import WeekendPicks from "../components/marketing/WeekendPicks";
import { useCity } from "../contexts/useCity";
import { useMetroName } from "../features/metros/hooks/useMetros";
import { useEffect } from "react";
import { useDocumentMeta } from "../shared/seo/useDocumentMeta";
import { canonicalUrl, generateBreadcrumbStructuredData, injectStructuredData } from "../utils/seo";
import routeMeta from "../shared/seo/routeMeta.json";
import MetroEntityStrip from "../components/marketing/MetroEntityStrip";

function HomePage({ metro, indexable = true }: { metro?: string; indexable?: boolean }) {
  const { calendarPath } = useCity();
  const metroName = useMetroName();
  const cityName = metro ? metroName(metro) : null;
  const visiting = routeMeta.prerenderedMetros.some(({ slug }) => slug === metro);

  useDocumentMeta({
    title: cityName ? routeMeta.metroHome.title.replace("{city}", cityName) : routeMeta.home.title,
    description: cityName
      ? routeMeta.metroHome.description.replace("{city}", cityName)
      : routeMeta.home.description,
    canonical: canonicalUrl(metro ? `/events/${metro}` : routeMeta.home.path),
    robots: indexable ? undefined : "noindex, follow",
  });

  // A city page sits one step under the site root. Only a named city gets the
  // trail; the plain homepage would be inventing a hierarchy.
  useEffect(() => {
    if (!metro || !cityName) return;
    const id = "metro-breadcrumb-data";
    const data = generateBreadcrumbStructuredData([
      { name: "Home", url: "/" },
      { name: cityName, url: `/events/${metro}` },
    ]);
    if (data) injectStructuredData(data.replace(/</g, "\\u003c"), id);
    return () => document.getElementById(id)?.remove();
  }, [metro, cityName]);

  return (
    <>
      <Hero />
      <Events />
      {metro && <MetroEntityStrip city={metro} />}
      <FirstNight calendarPath={calendarPath} />
      <WeekendPicks visiting={visiting} />
    </>
  );
}

export default HomePage;
