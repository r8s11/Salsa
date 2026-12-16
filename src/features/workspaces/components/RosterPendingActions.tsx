import {
  approveSchoolRelationship,
  declineSchoolRelationship,
  withdrawSchoolRelationship,
  endSchoolRelationship,
} from "../api/workspacesRepo";
import type { SchoolRelationship, SchoolRelationshipSide } from "../model";

export type Pending = { key: string; label: string } | null;

export interface RosterPendingActionsProps {
  canApprove: boolean;
  pending: Pending;
  act: (key: string, label: string, run: () => Promise<unknown>, done: string) => void;
  keyValue: string;
  row: SchoolRelationship;
  side: SchoolRelationshipSide;
  busy: boolean;
  proposedHere: boolean;
  confirmEnd: string | null;
  setConfirmEnd: (next: string | null) => void;
}

export function RosterPendingActions({
  canApprove,
  pending,
  act,
  keyValue: key,
  row,
  side,
  busy,
  proposedHere,
  confirmEnd,
  setConfirmEnd,
}: RosterPendingActionsProps) {
  return (
    <div className="ws-roster__actions">
      {canApprove ? (
        <>
          <button
            type="button"
            className="button"
            disabled={pending !== null}
            onClick={() =>
              act(
                key,
                "Approve",
                () =>
                  approveSchoolRelationship(row.school_id, row.instructor_id, side, row.revision),
                "Confirmed."
              )
            }
          >
            {busy && pending?.label === "Approve" ? "Approving…" : "Approve"}
          </button>
          <button
            type="button"
            className="button button--quiet"
            disabled={pending !== null}
            onClick={() =>
              act(
                key,
                "Decline",
                () =>
                  declineSchoolRelationship(row.school_id, row.instructor_id, side, row.revision),
                "Declined."
              )
            }
          >
            Decline
          </button>
        </>
      ) : null}
      {proposedHere &&
      (row.status === "requested_by_instructor" || row.status === "invited_by_school") ? (
        <button
          type="button"
          className="button button--quiet"
          disabled={pending !== null}
          onClick={() =>
            act(
              key,
              "Withdraw",
              () =>
                withdrawSchoolRelationship(row.school_id, row.instructor_id, side, row.revision),
              "Withdrawn."
            )
          }
        >
          Withdraw
        </button>
      ) : null}
      {row.status === "confirmed" ? (
        confirmEnd === key ? (
          <>
            <button
              type="button"
              className="button button--danger"
              disabled={pending !== null}
              onClick={() =>
                act(
                  key,
                  "End",
                  () => endSchoolRelationship(row.school_id, row.instructor_id, side, row.revision),
                  "Ended."
                )
              }
            >
              Confirm end
            </button>
            <button
              type="button"
              className="button button--quiet"
              onClick={() => setConfirmEnd(null)}
            >
              Keep it
            </button>
          </>
        ) : (
          <button type="button" className="button button--quiet" onClick={() => setConfirmEnd(key)}>
            End
          </button>
        )
      ) : null}
    </div>
  );
}
