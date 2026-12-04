import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { useDocumentMeta } from "../shared/seo/useDocumentMeta";
import { canonicalUrl } from "../utils/seo";
import routeMeta from "../shared/seo/routeMeta.json";
import ButtonLink from "../components/ui/ButtonLink";
import "./DanceProfessionalsPage.css";

/** Existing listing → the directory that has the claim prompt on the listing page. */
const EXISTING = [
  { role: "Artist or instructor", action: "Find your artist page", to: "/artists" },
  { role: "School", action: "Find your school", to: "/schools" },
  { role: "Venue", action: "Find your venue", to: "/venues" },
  { role: "DJ", action: "Find your DJ page", to: "/djs" },
  { role: "Organizer", action: "Get organizer access", to: "/help/organizers#get-organizer-access" },
];

/** Missing listing → the request form. `kind` is the workspace kind, so artists are `instructor`. */
const MISSING = [
  { label: "a school", kind: "school" },
  { label: "a venue", kind: "venue" },
  { label: "an artist", kind: "instructor" },
  { label: "a DJ", kind: "dj" },
];

const VALUES = [
  {
    title: "Keep your listing current",
    body: "Your profile, what you teach or play, and the nights linked to you sit in one workspace. A school also keeps its weekly timetable, private lessons and prices there.",
  },
  {
    title: "Make your dates easy to find",
    body: "Approved events show on the city calendar and on your listing page, so dancers find the next date without asking you for it.",
  },
  {
    title: "Share one public page",
    body: "One link per listing: /s/ for schools, /v/ for venues, /a/ for artists, /dj/ for DJs, /o/ for organizers. Put it in a bio, on a flyer, or in the group chat.",
  },
];

const REVIEW_STEPS = [
  "Sign in, then claim the listing from its page, or request the listing if it is missing.",
  "A person checks that you are connected to the listing you claim or request.",
  "Approved: you get profile editing and a view of the upcoming nights linked to the listing. A school also gets its timetable, private lessons and prices.",
];

export default function DanceProfessionalsPage() {
  useDocumentMeta({
    ...routeMeta.danceProfessionals,
    canonical: canonicalUrl(routeMeta.danceProfessionals.path),
  });

  return (
    <div className="dp-page">
      <div className="dp-page__inner">
        <header className="dp-hero">
          <h1>For dance professionals</h1>
          <p className="dp-hero__lede">
            Schools, venues, artists, DJs and organizers keep one public page on Salsa Segura: what you
            run, when you run it, and where to find it. Every claim and request is reviewed by a person
            before anything is public.
          </p>
          <div className="dp-actions">
            <ButtonLink to="/discover" variant="primary">
              Browse the directory
            </ButtonLink>
            <ButtonLink to="/help" variant="ghost">
              Read the guides
            </ButtonLink>
          </div>
        </header>

        <section aria-labelledby="dp-values">
          <h2 id="dp-values">What you get</h2>
          <ul className="dp-values">
            {VALUES.map((value) => (
              <li key={value.title}>
                <h3>{value.title}</h3>
                <p>{value.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="dp-existing">
          <h2 id="dp-existing">Start with the listing you already have</h2>
          <p>
            Sign in, find your listing in the directory, and open it. The claim prompt is on the listing
            page.
          </p>
          <ul className="dp-roles">
            {EXISTING.map((item) => (
              <li key={item.role}>
                <Link className="dp-roles__row" to={item.to}>
                  <span className="dp-roles__role">{item.role}</span>
                  <span className="dp-roles__action">{item.action}</span>
                  <ArrowUpRight className="dp-roles__arrow" size={20} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="dp-missing">
          <h2 id="dp-missing">Not in the directory yet?</h2>
          <p>
            Request the listing. A person reviews it, and nothing is published until it is approved.
          </p>
          <ul className="dp-missing">
            {MISSING.map((item) => (
              <li key={item.kind}>
                <Link to={`/request-listing?kind=${item.kind}`}>Request {item.label}</Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="dp-review">
          <h2 id="dp-review">What review means</h2>
          <ol className="dp-steps">
            {REVIEW_STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <p>
            Approval does not give access to organizers&apos; events. A listing credit on a night, a
            workspace role, or a location on an event never proves control of a venue, school or
            organizer.
          </p>
          <p>
            Organizers keep their own path:{" "}
            <Link to="/help/organizers#get-organizer-access">get organizer access</Link> or{" "}
            <Link to="/contact">contact Salsa Segura</Link>.
          </p>
        </section>

        <p className="dp-footer">
          <Link to="/about">
            About Salsa Segura <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </p>
      </div>
    </div>
  );
}