import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import CardLabel from "./CardLabel";
import MoreLink from "./MoreLink";
import ProfileCard from "./ProfileCard";
import "./UpcomingCard.css";

export type UpcomingItem = {
  id: string;
  href: string;
  /** Small line on the date badge: "DEC" or "TUE". */
  top: string;
  /** Big number on the date badge: "04". */
  day: string;
  title: string;
  meta: string;
};

type Props = {
  id: string;
  title: string;
  /** Muted note on the right of the title ("Next 30 days"). */
  note?: string;
  items: UpcomingItem[];
  /** Rendered when `items` is empty. */
  empty: ReactNode;
  moreHref?: string;
};

export default function UpcomingCard({
  id,
  title,
  note,
  items,
  empty,
  moreHref,
}: Props) {
  return (
    <ProfileCard as="section" labelledBy={id} className="pf-upcoming">
      <div className="pf-upcoming__head">
        <CardLabel id={id}>{title}</CardLabel>
        {note && <span className="pf-muted pf-upcoming__note">{note}</span>}
      </div>
      {items.length > 0 ? (
        <ul className="pf-upcoming__list">
          {items.map((u) => (
            <li key={u.id}>
              <Link to={u.href} className="pf-upcoming__event">
                <span className="pf-upcoming__badge pf-upcoming__badge--tint">
                  <small>{u.top}</small>
                  <b>{u.day}</b>
                </span>
                <span className="pf-upcoming__body">
                  <strong>{u.title}</strong>
                  <span className="pf-muted">{u.meta}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        empty
      )}
      {moreHref && (
        <MoreLink to={moreHref} className="pf-upcoming__more">
          Full calendar →
        </MoreLink>
      )}
    </ProfileCard>
  );
}
