import type { UseMutationResult } from "@tanstack/react-query";
import type { Dispatch, SetStateAction } from "react";
import { CREDIT_ROLE_LABELS } from "../../events/api/eventCreditsRepo";
import { errorMessage } from "../hooks/useEntityWorkspace";
import type { MyCreditInvite } from "../../events/api/eventCreditsRepo";

export interface EventJoinRequestListProps {
  mineInvites: MyCreditInvite[];
  accept: UseMutationResult<
    void,
    Error,
    {
      event_id: string;
      listing_kind: "dj" | "instructor" | "organizer" | "artist";
      listing_id: string;
    },
    unknown
  >;
  decline: UseMutationResult<
    void,
    Error,
    {
      event_id: string;
      listing_kind: "dj" | "instructor" | "organizer" | "artist";
      listing_id: string;
    },
    unknown
  >;
  setError: Dispatch<SetStateAction<string | null>>;
  setStatus: Dispatch<SetStateAction<string | null>>;
}

export function EventJoinRequestList({
  mineInvites,
  accept,
  decline,
  setError,
  setStatus,
}: EventJoinRequestListProps) {
  return (
    <ul className="lrq-status__list">
      {mineInvites.map((invite) => (
        <li key={`${invite.event_id}:${invite.role}`} className="lrq-status__row">
          <div className="lrq-status__main">
            <p className="lrq-status__headline">
              {CREDIT_ROLE_LABELS[invite.role]} · {invite.event_title}
            </p>
            <p className="lrq-status__meta">
              After this invitation was removed, consent is required before it returns.
            </p>
          </div>
          <div className="lrq-status__main">
            <button
              type="button"
              className="desk__action"
              disabled={accept.isPending || decline.isPending}
              onClick={async () => {
                setError(null);
                setStatus(null);
                try {
                  await accept.mutateAsync(invite);
                  setStatus("Invitation accepted. The credit is on the public lineup.");
                } catch (cause) {
                  setError(errorMessage(cause));
                }
              }}
            >
              Accept
            </button>
            <button
              type="button"
              className="desk__action"
              disabled={accept.isPending || decline.isPending}
              onClick={async () => {
                setError(null);
                setStatus(null);
                try {
                  await decline.mutateAsync(invite);
                  setStatus("Invitation declined.");
                } catch (cause) {
                  setError(errorMessage(cause));
                }
              }}
            >
              Decline
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}
