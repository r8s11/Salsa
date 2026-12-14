import { Link } from "react-router-dom";
import type { UpcomingItem } from "./UpcomingCard";

/** One dated night as a linked row: the date badge, then title and meta. */
export default function UpcomingEventRow({ item }: { item: UpcomingItem }) {
  return (
    <li>
      <Link to={item.href} className="pf-upcoming__event">
        <span className="pf-upcoming__badge pf-upcoming__badge--tint">
          <small>{item.top}</small>
          <b>{item.day}</b>
        </span>
        <span className="pf-row-body">
          <strong>{item.title}</strong>
          <span className="pf-muted">{item.meta}</span>
        </span>
      </Link>
    </li>
  );
}
