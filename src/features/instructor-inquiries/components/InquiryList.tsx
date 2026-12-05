import { Link } from "react-router-dom";
import Button from "../../../components/ui/Button";
import type { useInquiryPages } from "../hooks/useInquiryPages";
import { formatMoment, levelLabel, serviceLabel, type InquirySide, type InquirySummary } from "../model";
import { InquiryStatusBadge } from "./InquiryStatusBadge";
import "./inquiries.css";

type Props = {
  side: InquirySide;
  pages: ReturnType<typeof useInquiryPages>;
  hrefFor: (inquiry: InquirySummary) => string;
  empty: string;
  /** Provider rows for a delegate also name the instructor they handle the conversation for. */
  showInstructor?: boolean;
};

export function InquiryList({ side, pages, hrefFor, empty, showInstructor = false }: Props) {
  if (pages.isPending) return <p className="inq-hint" role="status">Loading inquiries…</p>;
  if (pages.isError) {
    return (
      <div className="inq-load-error">
        <p className="inq-error" role="alert">{pages.error instanceof Error ? pages.error.message : "We couldn’t load inquiries."}</p>
        <Button variant="secondary" onClick={() => void pages.refetch()}>Try again</Button>
      </div>
    );
  }
  const items = pages.data.pages.flat();
  if (items.length === 0) return <p className="inq-hint">{empty}</p>;
  return (
    <>
      <ul className="inq-list">
        {items.map((inquiry) => {
          const facts = [serviceLabel(inquiry.service), inquiry.style?.name, levelLabel(inquiry.level)].filter(Boolean).join(" · ");
          return (
            <li key={inquiry.id} className="inq-row">
              <Link className="inq-row__link" to={hrefFor(inquiry)}>
                <span className="inq-row__top">
                  <strong>{side === "provider" ? inquiry.requester_name : inquiry.instructor.name}</strong>
                  <InquiryStatusBadge status={inquiry.status} />
                </span>
                <span>{facts}</span>
                {showInstructor && <span className="inq-hint">For {inquiry.instructor.name}</span>}
                <span className="inq-hint">Last activity {formatMoment(inquiry.updated_at)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      {pages.hasNextPage && (
        <Button variant="secondary" loading={pages.isFetchingNextPage} loadingLabel="Loading…" onClick={() => void pages.fetchNextPage()}>
          Show older inquiries
        </Button>
      )}
    </>
  );
}
