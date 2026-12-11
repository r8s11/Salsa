import Hero from "../components/marketing/Hero";
import Events from "../features/events/components/Events";
import HomeCta from "../components/marketing/HomeCta";
import FirstNight from "../components/marketing/FirstNight";
import WeekendPicks from "../components/marketing/WeekendPicks";
import { useCity } from "../contexts/useCity";
import { useMetroName } from "../features/metros/hooks/useMetros";
import { useDocumentMeta } from "../shared/seo/useDocumentMeta";
import { canonicalUrl } from "../utils/seo";
import routeMeta from "../shared/seo/routeMeta.json";

function HomePage({ metro, indexable = true }: { metro?: string; indexable?: boolean }) {
  const { calendarPath } = useCity();
  const metroName = useMetroName();
  const cityName = metro ? metroName(metro) : null;
  const visiting = routeMeta.prerenderedMetros.some(({ slug }) => slug === metro);

  useDocumentMeta({
    title: cityName ? routeMeta.metroHome.title.replace("{city}", cityName) : routeMeta.home.title,
    description: cityName ? routeMeta.metroHome.description.replace("{city}", cityName) : routeMeta.home.description,
    canonical: canonicalUrl(metro ? `/events/${metro}` : routeMeta.home.path),
    robots: indexable ? undefined : "noindex, follow",
  });

  return (
    <>
      <Hero />
      {visiting && <WeekendPicks visiting />}
      <Events />
      {!visiting && <WeekendPicks />}
      <FirstNight calendarPath={calendarPath} />
      <HomeCta />
    </>
  );
}

export default HomePage;
