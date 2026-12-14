import LegalPage from "../components/marketing/LegalPage";
import { useRouteMeta } from "../shared/seo/useRouteMeta";
import "./PracticeTrackerPage.css";

const ROUNDS = [1, 2, 3, 4];
const COUNTS = [1, 2, 3, 4, 5, 6, 7, 8];

/**
 * Eight-count practice tracker: a printable worksheet with original
 * instructions. No account, email or music is required or supplied.
 */
export default function PracticeTrackerPage() {
  useRouteMeta("practiceTracker");

  return (
    <LegalPage title="Eight-count practice tracker">
      <p>
        An optional worksheet to notice your own practice. No account or email is required. It is
        not a substitute for a teacher, and it does not claim one dance style is the same as
        another. Stop if movement causes pain; adapt or rest.
      </p>

      <h2>How to use it</h2>
      <ol>
        <li>Pick one comfortable movement or listening exercise you already know.</li>
        <li>Count one through eight at your own pace. Pause whenever you like.</li>
        <li>Mark the counts you noticed and write one short observation.</li>
        <li>Repeat only as comfortable. No music is supplied; use whatever you already dance to.</li>
      </ol>

      <p className="practice-tracker__field">
        Date: <span className="practice-tracker__blank" aria-hidden="true" />{" "}
        <span className="sr-only">(write the date)</span>
      </p>
      <p className="practice-tracker__field">
        What I want to practice: <span className="practice-tracker__blank practice-tracker__blank--wide" aria-hidden="true" />{" "}
        <span className="sr-only">(write the topic)</span>
      </p>

      <h2>Worksheet</h2>
      <table className="practice-tracker__table">
        <caption className="sr-only">
          Four rounds of eight counts. Tick each count you noticed in a round and add an
          observation. In the text version, write the round number, the counts, and what you noticed.
        </caption>
        <thead>
          <tr>
            <th scope="col">Round</th>
            {COUNTS.map((count) => (
              <th key={count} scope="col">
                {count}
              </th>
            ))}
            <th scope="col">What I noticed</th>
          </tr>
        </thead>
        <tbody>
          {ROUNDS.map((round) => (
            <tr key={round}>
              <th scope="row">{round}</th>
              {COUNTS.map((count) => (
                <td key={count}>
                  <span className="practice-tracker__box" aria-hidden="true" />
                  <span className="sr-only">{`Round ${round}, count ${count}`}</span>
                </td>
              ))}
              <td className="practice-tracker__notes" />
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Text version</h2>
      <p>
        If a table is hard to use with your device or a screen reader, write it as a list instead:
        “Round 1: counts noticed __, what I noticed __.” Repeat for each round.
      </p>
      <p className="practice-tracker__field">
        Next time I may try: <span className="practice-tracker__blank practice-tracker__blank--wide" aria-hidden="true" />{" "}
        <span className="sr-only">(write what you will try)</span>
      </p>

      <h2>Keep going</h2>
      <ul>
        <li>
          <a href="/discover">Schools, instructors, venues and DJs</a> near you.
        </li>
        <li>
          <a href="/calendar">The dance calendar</a> for classes and socials.
        </li>
      </ul>
      <p>
        No school or instructor has endorsed this worksheet. Class levels and formats are the
        organizer's to confirm.
      </p>

      <p className="practice-tracker__print-note">
        This page prints as a one-page worksheet: use your browser's Print, choose one page, and
        keep the default colors off to save ink. Nothing is saved or sent.
      </p>
    </LegalPage>
  );
}
