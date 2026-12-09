import Contact from "../components/marketing/Contact";
import { useRouteMeta } from "../shared/seo/useRouteMeta";

export default function ContactPage() {
  useRouteMeta("contact");
  return <Contact />;
}
