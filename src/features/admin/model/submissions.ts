export type SubmissionStatus =
  "pending" | "in_review" | "needs_information" | "approved" | "rejected" | "withdrawn";

export type RejectionReason =
  | "duplicate"
  | "missing_information"
  | "invalid_venue"
  | "cannot_verify"
  | "spam"
  | "inappropriate"
  | "out_of_scope"
  | "other";

export interface EventSubmission {
  id: string;
  submitter_id: string | null;
  submitter_email: string | null;
  submitter_name: string | null;
  status: SubmissionStatus;
  submitted_data: Record<string, unknown>;
  edited_data: Record<string, unknown> | null;
  submitted_at: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  rejection_reason: RejectionReason | null;
  rejection_message: string | null;
  internal_note: string | null;
  duplicate_of_event_id: string | null;
  dismissed_duplicate_ids: string[];
  approved_event_id: string | null;
  created_at: string;
  updated_at: string;
}

export type SubmissionSortKey = "event" | "submitted";

export interface SubmissionSort {
  key: SubmissionSortKey;
  dir: "asc" | "desc";
}

/** The submitted title, with the same fallback the table renders. */
function submissionTitle(submission: EventSubmission): string {
  const title = submission.submitted_data?.title;
  return typeof title === "string" && title.trim() !== "" ? title : "Untitled Event";
}

export function applySubmissionSort(
  submissions: EventSubmission[],
  sort: SubmissionSort
): EventSubmission[] {
  const dir = sort.dir === "asc" ? 1 : -1;
  return [...submissions].sort((a, b) => {
    if (sort.key === "event") {
      return submissionTitle(a).localeCompare(submissionTitle(b)) * dir;
    }
    return (new Date(a.submitted_at).getTime() - new Date(b.submitted_at).getTime()) * dir;
  });
}

export type DuplicateSignal = "same-venue" | "same-date" | "similar-title" | "same-organizer";

import { DatabaseEvent } from "../../events/model/types";

export interface DuplicateCandidate {
  event: DatabaseEvent;
  signals: DuplicateSignal[];
  confidence: "high" | "medium";
}
