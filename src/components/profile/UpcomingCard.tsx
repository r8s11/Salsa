import type { ReactNode } from "react";
import CardHead from "./CardHead";
import MoreLink from "./MoreLink";
import ProfileCard from "./ProfileCard";
import UpcomingEventRow from "./UpcomingEventRow";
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
      <CardHead id={id} title={title} note={note} />
      {items.length > 0 ? (
        <ul className="pf-upcoming__list">
          {items.map((u) => (
            <UpcomingEventRow key={u.id} item={u} />
          ))}
        </ul>
      ) : (
        empty
      )}
      {moreHref && <MoreLink to={moreHref} className="pf-upcoming__more">Full calendar →</MoreLink>}
    </ProfileCard>
  );
}
