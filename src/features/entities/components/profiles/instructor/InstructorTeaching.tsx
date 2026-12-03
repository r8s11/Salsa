import { useInstructorTeaching } from "../../../hooks/useInstructorTeaching";
import {
  AUDIENCE_LABELS,
  DELIVERY_LABELS,
  INTAKE_LABELS,
  LEVEL_LABELS,
  formatOfferPrice,
  hoursByDay,
  offerTitle,
  zoneLabel,
  type PublicTeaching,
  type TeachingOffer,
} from "../../../model/teaching";
import ProfileSection from "../../../profile-kit/ProfileSection";
import "./InstructorTeaching.css";

function offerFacts(offer: TeachingOffer): string[] {
  return [
    AUDIENCE_LABELS[offer.audience],
    DELIVERY_LABELS[offer.delivery],
    ...offer.levels.map((level) => LEVEL_LABELS[level]),
    ...(offer.metro_name ? [offer.metro_name] : []),
  ];
}

/** What the instructor teaches, usual hours and whether inquiries are open. Renders nothing until something is set. */
export function InstructorTeaching({ slug }: { slug: string }) {
  const { data } = useInstructorTeaching(slug);
  if (!data || !isMeaningful(data)) return null;
  const days = hoursByDay(data.hours);
  return (
    <ProfileSection id="instructor-teaching" title="Lessons" className="teaching">
      <p className={`teaching__intake teaching__intake--${data.intake}`}>{INTAKE_LABELS[data.intake]}</p>
      {data.offers.length > 0 && (
        <ul className="teaching__offers">
          {data.offers.map((offer) => (
            <li key={offer.id} className="teaching__offer">
              <h3>{offerTitle(offer)}</h3>
              <p className="teaching__facts">{offerFacts(offer).join(" · ")}</p>
              {offer.styles.length > 0 && (
                <ul className="teaching__styles" aria-label="Styles">
                  {offer.styles.map((style) => <li key={style.id}>{style.name}</li>)}
                </ul>
              )}
              {offer.description && <p className="teaching__description">{offer.description}</p>}
              <p className="teaching__price">{formatOfferPrice(offer)}</p>
            </li>
          ))}
        </ul>
      )}
      <div className="teaching__hours">
        <h3>Usual hours</h3>
        {days.length === 0 || !data.time_zone ? (
          <p className="profile__empty">Usual hours not listed.</p>
        ) : (
          <>
            <dl>
              {days.map(({ day, windows }) => (
                <div key={day}>
                  <dt>{day}</dt>
                  <dd>{windows.join(", ")}</dd>
                </div>
              ))}
            </dl>
            <p className="teaching__note">
              Times in {zoneLabel(data.time_zone)}. Usual hours show typical availability, not booked or reserved times.
            </p>
          </>
        )}
      </div>
    </ProfileSection>
  );
}

function isMeaningful(data: PublicTeaching): boolean {
  return data.offers.length > 0 || data.hours.length > 0 || data.intake !== "off";
}
