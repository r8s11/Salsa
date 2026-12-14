import LegalPage from "../components/marketing/LegalPage";
import { useRouteMeta } from "../shared/seo/useRouteMeta";

const LINKS = {
  calendar: "/calendar",
  discover: "/discover",
  nyc: "/events/new-york-city",
  boston: "/events/boston",
} as const;

/**
 * Six optional, inclusive messages celebrating helpful dancers, learning and
 * welcoming newcomers. Each is a draft other people may choose to share, with
 * a link that already exists. No claim that all dancers behave alike.
 */
const MESSAGES = [
  {
    id: "first-night",
    text: "Looking for a night to dance? Start with your city.",
    link: LINKS.calendar,
    linkLabel: "dance calendar",
  },
  {
    id: "keep-learning",
    text: "Learning something new? Find a class that fits your schedule.",
    link: LINKS.calendar,
    linkLabel: "classes and socials",
  },
  {
    id: "invite-gently",
    text: "Know someone looking for a first dance night? Share the calendar if they would find it helpful.",
    link: LINKS.calendar,
    linkLabel: "calendar",
  },
  {
    id: "many-ways-in",
    text: "There are many ways to join a dance community. Explore schools, venues and artists at your own pace.",
    link: LINKS.discover,
    linkLabel: "schools, venues and artists",
  },
  {
    id: "helpful-detail",
    text: "A small detail can help someone plan. Check the event information and ask the organizer about anything unclear.",
    link: LINKS.nyc,
    linkLabel: "New York City events",
  },
  {
    id: "ask-first",
    text: "Dancing with someone new starts with a question. Ask, respect the answer, and give each other space.",
    link: LINKS.boston,
    linkLabel: "Boston dance events",
  },
];

export default function CommunityLanguagePage() {
  useRouteMeta("communityLanguage");

  return (
    <LegalPage title="Community Language">
      <p>
        Short, optional messages for welcoming people into dance. Copy one, adapt it to your
        group, or skip it. Nothing here asks anyone to sign up, buy something or behave a certain
        way.
      </p>
      <p lang="es">
        Mensajes cortos y opcionales para dar la bienvenida a la gente al baile. Copia uno,
        adáptalo a tu grupo o ignóralo.
      </p>

      <h2>Six messages</h2>
      <ol>
        {MESSAGES.map((message) => (
          <li key={message.id} id={message.id}>
            <p>
              {message.text} <a href={message.link}>{message.linkLabel}</a>
            </p>
          </li>
        ))}
      </ol>

      <h2>Tone and accessibility</h2>
      <ul>
        <li>Invitations, not pressure: no urgency, scarcity or guilt.</li>
        <li>
          No claim that every dancer behaves the same way, no promise of safety and no
          "everyone is dancing here" social proof.
        </li>
        <li>Plain language, short sentences, and link text that says where it goes.</li>
        <li>
          Text is real HTML, so it is readable by screen readers and can be copied without an
          image. No emoji carries meaning.
        </li>
        <li>
          A Spanish line is shown for the intro only; the six messages are English drafts until a
          verified Spanish destination and a fluent review exist.
        </li>
      </ul>

      <h2>Sharing responsibly</h2>
      <p>
        Confirm event details with the organizer before going. Do not add people's names,
        emails or assumed membership to a message. Share a link only where it is welcome.
      </p>
    </LegalPage>
  );
}
