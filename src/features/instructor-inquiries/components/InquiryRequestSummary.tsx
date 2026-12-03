import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { InquiryThread } from "../api/inquiryApi";
import { formatLabel, formatPreferred, levelLabel, serviceLabel, type InquirySide } from "../model";

const NOT_PROVIDED = "Not provided";

/** What the student asked for. An optional answer they skipped reads "Not provided", never a guess. */
export function InquiryRequestSummary({ thread, side }: { thread: InquiryThread; side: InquirySide }) {
  const rows: [string, ReactNode][] = [
    side === "provider"
      ? ["From", thread.requester_name]
      : ["Instructor", <Link key="i" to={`/i/${thread.instructor.slug}`}>{thread.instructor.name}</Link>],
    ["Lesson", serviceLabel(thread.service)],
    ["Style", thread.style?.name ?? NOT_PROVIDED],
    ["Level", levelLabel(thread.level) ?? NOT_PROVIDED],
    ["Participants", String(thread.participants)],
    ["Preferred time", formatPreferred(thread) ?? NOT_PROVIDED],
    ["Format", formatLabel(thread.format)],
    ["Location", thread.location ?? (thread.format === "virtual" ? "Virtual" : NOT_PROVIDED)],
    ["Budget", thread.budget_note ?? NOT_PROVIDED],
  ];
  return (
    <dl className="inq-summary">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
