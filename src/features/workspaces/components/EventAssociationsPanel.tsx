import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CREDIT_ROLE_LABELS,
  acceptCreditInvite,
  declineCreditInvite,
  fetchMyCreditInvites,
  fetchMyCreditRequests,
  removeMyEventCredit,
  type CreditListingKind,
} from "../../events/api/eventCreditsRepo";
import { errorMessage } from "../hooks/useEntityWorkspace";
import ListingRequestStatus from "../../listingRequests/components/ListingRequestStatus";
import { useState } from "react";
import "../../listingRequests/components/ListingRequestStatusList.css";

/**
 * The events this instructor listing is associated with: the credits already on
 * a lineup, invitations waiting for consent, and requests still undecided. It
 * reuses the existing reads and the existing accept, decline and remove
 * functions, so it opens no new way to write a credit and no new decision rule.
 */
export default function EventAssociationsPanel({ kind, listingId }: { kind: CreditListingKind; listingId: string }) {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const invites = useQuery({ queryKey: ["event-credit-invites", "mine"], queryFn: fetchMyCreditInvites });
  const requests = useQuery({ queryKey: ["event-credit-requests", "mine"], queryFn: fetchMyCreditRequests });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["event-credit-invites", "mine"] });
    queryClient.invalidateQueries({ queryKey: ["event-credit-requests", "mine"] });
    queryClient.invalidateQueries({ queryKey: ["event-lineup"] });
  };

  const accept = useMutation({
    mutationFn: (invite: { event_id: string; listing_kind: CreditListingKind; listing_id: string }) =>
      acceptCreditInvite(invite.event_id, { kind: invite.listing_kind, id: invite.listing_id }),
    onSuccess: invalidate,
  });
  const decline = useMutation({
    mutationFn: (invite: { event_id: string; listing_kind: CreditListingKind; listing_id: string }) =>
      declineCreditInvite(invite.event_id, { kind: invite.listing_kind, id: invite.listing_id }),
    onSuccess: invalidate,
  });
  const remove = useMutation({
    mutationFn: (eventId: string) => removeMyEventCredit(eventId, { kind, id: listingId }),
    onSuccess: invalidate,
  });

  const mineInvites = (invites.data ?? []).filter((invite) => invite.listing_kind === kind && invite.listing_id === listingId);
  const mineRequests = (requests.data ?? []).filter((request) => request.listing_id === listingId);
  const approved = mineRequests.filter((request) => request.status === "approved");
  const pending = mineRequests.filter((request) => request.status === "pending");
  const failed = invites.isError || requests.isError;

  const run = async (action: () => Promise<unknown>, done: string) => {
    setError(null);
    setStatus(null);
    try {
      await action();
      setStatus(done);
    } catch (cause) {
      setError(errorMessage(cause));
    }
  };

  return (
    <section className="lrq-status" aria-labelledby="event-associations-heading">
      <h2 id="event-associations-heading" className="lrq-status__heading">
        Event associations
      </h2>
      <ListingRequestStatus>
        Nights this listing is credited on, invitations waiting for your consent, and requests still open.
      </ListingRequestStatus>

      {failed ? (
        <ListingRequestStatus error>{errorMessage(invites.error ?? requests.error)}</ListingRequestStatus>
      ) : invites.isPending || requests.isPending ? (
        <ListingRequestStatus role="status">Loading event associations…</ListingRequestStatus>
      ) : (
        <>
          <h3 className="lrq-status__heading">Current credits</h3>
          {approved.length === 0 ? (
            <ListingRequestStatus>No approved credits yet.</ListingRequestStatus>
          ) : (
            <ul className="lrq-status__list">
              {approved.map((credit) => (
                <li key={credit.id} className="lrq-status__row">
                  <div className="lrq-status__main">
                    <p className="lrq-status__headline">
                      {CREDIT_ROLE_LABELS[credit.role]} · {credit.event_title}
                    </p>
                    <p className="lrq-status__meta">On the lineup</p>
                  </div>
                  <div className="lrq-status__main">
                    <Link className="desk__action" to={`/events/${credit.event_id}`}>
                      Open event
                    </Link>
                    <button
                      type="button"
                      className="desk__action"
                      disabled={remove.isPending}
                      onClick={() =>
                        void run(() => remove.mutateAsync(credit.event_id), "Your credit was removed from this night.")
                      }
                    >
                      Remove credit
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <h3 className="lrq-status__heading">Invitations</h3>
          {mineInvites.length === 0 ? (
            <ListingRequestStatus>No pending invitations.</ListingRequestStatus>
          ) : (
            <ul className="lrq-status__list">
              {mineInvites.map((invite) => (
                <li key={`${invite.event_id}:${invite.role}`} className="lrq-status__row">
                  <div className="lrq-status__main">
                    <p className="lrq-status__headline">
                      {CREDIT_ROLE_LABELS[invite.role]} · {invite.event_title}
                    </p>
                    <p className="lrq-status__meta">The credit shows publicly only after you accept.</p>
                  </div>
                  <div className="lrq-status__main">
                    <button
                      type="button"
                      className="desk__action"
                      disabled={accept.isPending || decline.isPending}
                      onClick={() =>
                        void run(() => accept.mutateAsync(invite), "Invitation accepted. The credit is on the public lineup.")
                      }
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      className="desk__action"
                      disabled={accept.isPending || decline.isPending}
                      onClick={() => void run(() => decline.mutateAsync(invite), "Invitation declined.")}
                    >
                      Decline
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <h3 className="lrq-status__heading">Pending requests</h3>
          {pending.length === 0 ? (
            <ListingRequestStatus>No requests waiting for a decision.</ListingRequestStatus>
          ) : (
            <ul className="lrq-status__list">
              {pending.map((request) => (
                <li key={request.id} className="lrq-status__row">
                  <div className="lrq-status__main">
                    <p className="lrq-status__headline">
                      {CREDIT_ROLE_LABELS[request.role]} · {request.event_title}
                    </p>
                    <p className="lrq-status__meta">Waiting for the poster</p>
                  </div>
                  <div className="lrq-status__main">
                    <Link className="desk__action" to={`/events/${request.event_id}`}>
                      Open event
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {error && <ListingRequestStatus error>{error}</ListingRequestStatus>}
      {status && <ListingRequestStatus role="status">{status}</ListingRequestStatus>}
    </section>
  );
}
