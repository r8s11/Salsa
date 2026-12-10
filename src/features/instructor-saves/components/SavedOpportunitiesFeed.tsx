import { Link } from "react-router-dom";
import { teachingPriceLabel, teachingDateLabel } from "../../entities/model/educational";
import type { SavedOpportunity } from "../model";

type OpportunityGroup = { date: string; items: SavedOpportunity[] };

export default function SavedOpportunitiesFeed({
  opportunities,
}: {
  opportunities: SavedOpportunity[];
}) {
  const groups: OpportunityGroup[] = [];
  for (const opportunity of opportunities) {
    let group = groups.find((g) => g.date === opportunity.occurrence_date);
    if (!group) {
      group = { date: opportunity.occurrence_date, items: [] };
      groups.push(group);
    }
    group.items.push(opportunity);
  }

  if (groups.length === 0) {
    return (
      <div className="inq-page">
        <h2>Nothing upcoming</h2>
        <p className="inq-hint">
          Your saved instructors have no upcoming classes or workshops yet.
        </p>
      </div>
    );
  }

  return (
    <div className="inq-page">
      <h2>Upcoming from your saved instructors</h2>
      <ul className="inq-list">
        {groups.map((group) => (
          <li key={group.date} className="inq-row">
            <span className="inq-row__top">
              <strong>{teachingDateLabel(group.date)}</strong>
            </span>
            <ul className="inq-list">
              {group.items.map((opportunity) => (
                <li key={opportunity.event_id + opportunity.occurrence_date} className="inq-row">
                  <Link className="inq-row__link" to={`/events/${opportunity.event_id}`}>
                    <span className="inq-row__top">
                      <strong>{opportunity.title}</strong>
                    </span>
                    <span className="inq-hint">
                      {opportunity.instructor_name}{" "}
                      {opportunity.price_state !== "unknown"
                        ? `· ${teachingPriceLabel(opportunity)}`
                        : ""}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}
