import { Link } from "react-router-dom";
import type { Dispatch, SetStateAction } from "react";
import EntityReviewSection from "../../features/entity-matching/EntityReviewSection";
import { DeskError } from "./Desk";
import type { SubmissionView } from "./deskModel";
import type { EventSubmission } from "../../features/admin/model/submissions";
import type { EntityReview } from "../../features/entity-matching/entityReview";

export interface GalleySubmissionDetailProps {
  data: SubmissionView;
  submission: EventSubmission;
  review: EntityReview | null;
  setReviewEdits: Dispatch<SetStateAction<Record<string, EntityReview>>>;
  isDeciding: boolean;
  reviewEdit: EntityReview;
  onSet: (submission: EventSubmission, entityReview?: EntityReview | undefined) => void;
  setKillTarget: Dispatch<SetStateAction<EventSubmission | null>>;
  decideError: string | null;
}

export function GalleySubmissionDetail({
  data,
  submission,
  review,
  setReviewEdits,
  isDeciding,
  reviewEdit,
  onSet,
  setKillTarget,
  decideError,
}: GalleySubmissionDetailProps) {
  return (
    <div className="desk__detail">
      {data.flyerUrl && <img className="desk__detail-flyer" src={data.flyerUrl} alt="" />}

      <div className="desk__detail-body">
        {data.description && <p className="desk__detail-text">{data.description}</p>}

        <dl className="desk__detail-facts">
          <dt>Submitted by</dt>
          <dd>{submission.submitter_name || submission.submitter_email || "Unknown"}</dd>
          <dt>Received</dt>
          <dd>{new Date(submission.submitted_at).toLocaleDateString("en-US")}</dd>
          {data.address && (
            <>
              <dt>Address</dt>
              <dd>{data.address}</dd>
            </>
          )}
        </dl>

        {review && (
          <EntityReviewSection
            review={review}
            onChange={(next) =>
              setReviewEdits((previous) => ({ ...previous, [submission.id]: next }))
            }
            disabled={isDeciding}
            mode="authorized"
          />
        )}
        <div className="desk__actions">
          <button
            type="button"
            className="desk__action desk__action--set"
            onClick={() => (reviewEdit ? onSet(submission, reviewEdit) : onSet(submission))}
            disabled={isDeciding}
          >
            Approve
          </button>
          <button
            type="button"
            className="desk__action desk__action--kill"
            onClick={() => setKillTarget(submission)}
            disabled={isDeciding}
          >
            Reject
          </button>
          <Link className="desk__action" to={`/admin/submissions/${submission.id}`}>
            Open full record
          </Link>
        </div>

        {decideError && <DeskError message={decideError} />}
      </div>
    </div>
  );
}
