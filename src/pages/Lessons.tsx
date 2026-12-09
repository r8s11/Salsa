import WorkInProgress from "../components/marketing/WorkInProgress";
import { useRouteMeta } from "../shared/seo/useRouteMeta";

export default function Lessons() {
  useRouteMeta("lessons");
  return <WorkInProgress />;
}
