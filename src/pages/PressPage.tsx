import LegalPage from "../components/marketing/LegalPage";
import SalsaSeguraLogo from "../components/ui/SalsaSeguraLogo";
import { useRouteMeta } from "../shared/seo/useRouteMeta";

const CANONICAL_ORIGIN = "https://www.salsasegura.com";

export default function PressPage() {
  useRouteMeta("press");

  return (
    <LegalPage title="Press & Community Resources">
      <p>
        Facts, links and assets for journalists, organizers, schools and anyone writing about Salsa
        Segura. Everything here is public and can be used without asking.
      </p>

      <h2>About Salsa Segura</h2>
      <p>
        Salsa Segura is a city-by-city guide to salsa and bachata events, classes and live music.
        Dancers, organizers and teachers submit listings, and every listing is reviewed by a person
        before it appears. The guide started in Boston and New York.
      </p>
      <p lang="es">
        Salsa Segura es una guía de salsa y bachata por ciudad: eventos, clases y música en vivo.
        Cada anuncio lo revisa una persona antes de publicarse.
      </p>

      <h2>Boilerplate</h2>
      <p>
        Short: “Salsa Segura is a city-by-city guide to salsa and bachata events, classes and live
        music.”
      </p>
      <p>
        Long: “Salsa Segura is a city-by-city guide to salsa and bachata events, classes and live
        music, with community submission and human review. It started in Boston and New York and
        covers venues, organizers, schools, instructors, artists and DJs across its metro areas.”
      </p>

      <h2>Name and spelling</h2>
      <ul>
        <li>Write “Salsa Segura” with a space and two capitals.</li>
        <li>The website is salsasegura.com.</li>
        <li>Please do not call the product “SalsaSegura Events” or claim a partner we have not announced.</li>
      </ul>

      <h2>Logo</h2>
      <p>The brand mark is free to use in coverage of Salsa Segura. Do not recolor or distort it.</p>
      <p>
        <SalsaSeguraLogo size="lg" ariaLabel="Salsa Segura logo" />
      </p>
      <p>
        Download: <a href="/images/brand/mark-brand.png">mark-brand.png</a> (160×160 PNG).
      </p>

      <h2>Linking and citation</h2>
      <ul>
        <li>
          Link to the open guide: <a href={CANONICAL_ORIGIN}>{CANONICAL_ORIGIN}</a>
        </li>
        <li>
          Prefer stable pages: <a href={`${CANONICAL_ORIGIN}/calendar`}>calendar</a>, the metro page
          (for example <code>/events/boston</code>) or <a href={`${CANONICAL_ORIGIN}/discover`}>discover</a>.
          Do not deep-link a specific event as a permanent reference; events end.
        </li>
        <li>When quoting, name Salsa Segura and link to the page you took the information from.</li>
      </ul>

      <h2>Contact</h2>
      <ul>
        <li>
          Email: <a href="mailto:info@SalsaSegura.com">info@SalsaSegura.com</a>
        </li>
        <li>
          Phone: <a href="tel:+19784440922">(978) 444-0922</a>
        </li>
        <li>
          General form: <a href="/contact">/contact</a>
        </li>
        <li>
          Organizers and venues: <a href="/founders">request host access</a> to post your own events.
        </li>
      </ul>

      <h2>What we can't provide</h2>
      <p>
        We don't publish attendance numbers, revenue, rankings or partner claims. If a figure isn't
        on this site, it isn't an approved fact.
      </p>
    </LegalPage>
  );
}
