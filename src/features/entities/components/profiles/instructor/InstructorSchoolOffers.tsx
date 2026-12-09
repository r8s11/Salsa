import { Link } from "react-router-dom";
import { WEEKDAY_LABELS, formatCents, formatClock } from "../../../../workspaces/model";
import { entityHref } from "../../../model";
import type { InstructorSchoolOffer } from "../../../model/schoolOffers";
import ProfileSection from "@/components/profile/ProfileSection";
import "./InstructorSchoolOffers.css";

/** When the school runs it, then the school's own price. */
function offerMeta(offer: InstructorSchoolOffer): string {
  const schedule = offer.kind === "class" && offer.weekday && offer.start_time
    ? `${WEEKDAY_LABELS[offer.weekday as keyof typeof WEEKDAY_LABELS]} ${formatClock(offer.start_time)} · ${offer.duration_minutes} min`
    : `${offer.duration_minutes} min`;
  const price = offer.price_cents == null ? "Price at the school" : formatCents(offer.price_cents);
  return `${schedule} · ${price}`;
}

/**
 * A school's own class or lesson that names this instructor. Every row says
 * which school offers it and links there; nothing is presented as the
 * instructor's own offer, and the profile never edits it.
 */
export function InstructorSchoolOffers({ offers }: { offers: InstructorSchoolOffer[] | null }) {
  if (!offers || offers.length === 0) return null;
  return (
    <ProfileSection id="inp-school-offers" title="Classes at partner schools" className="inp-teaching">
      <p className="pf-page__note">The school runs these classes and sets their prices. Contact the school to book or change them.</p>
      <ul className="inp-school-offers">
        {offers.map((offer) => (
          <li key={`${offer.kind}:${offer.id}`} className="inp-school-offers__item">
            <strong className="inp-school-offers__title">{offer.title}</strong>
            <span className="pf-muted">{offerMeta(offer)}</span>
            <span className="inp-school-offers__school">
              Offered by{" "}
              <Link className="pf-link" to={entityHref({ kind: "school", slug: offer.school.slug })}>
                {offer.school.name}
              </Link>
            </span>
          </li>
        ))}
      </ul>
    </ProfileSection>
  );
}
