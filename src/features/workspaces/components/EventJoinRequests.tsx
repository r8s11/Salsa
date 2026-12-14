import { useId, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CREDIT_ROLES,
  CREDIT_ROLE_LABELS,
  acceptCreditInvite,
  declineCreditInvite,
  fetchMyCreditInvites,
  fetchMyCreditRequests,
  removeMyEventCredit,
  requestEventCredit,
  withdrawCreditRequest,
  type CreditRole,
  type CreditListingKind,
} from "../../events/api/eventCreditsRepo";
import { fetchApprovedEventById } from "../../events/api/eventsRepo";
import { errorMessage } from "../hooks/useEntityWorkspace";
import "../../listingRequests/components/ListingRequestStatusList.css";
import ListingRequestStatus from "../../listingRequests/components/ListingRequestStatus";

const STATUS_WORDS: Record<string, string> = {
  pending: "Waiting for the poster",
  approved: "On the lineup",
  declined: "Declined",
  withdrawn: "Withdrawn",
  removed: "Removed from the lineup",
};

/**
 * Ask to be on an existing night's lineup with this listing, and see the
 * poster's decision. Requests stay private until approved.
 */
export default function EventJoinRequests({ kind, listingId }: { kind: "dj" | "instructor"; listingId: string }) {
  const headingId = useId();
  const eventFieldId = useId();
  const roleFieldId = useId();
  const noteFieldId = useId();
  const queryClient = useQueryClient();
  const listingKind = kind;
  // "Post a night" sends a matched existing night here as ?event=<id>.
  const [searchParams] = useSearchParams();
  const [eventRef, setEventRef] = useState(() => searchParams.get("event") ?? "");
  const [role, setRole] = useState<CreditRole>(kind === "dj" ? "dj" : "instructor");
  const [note, setNote] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mine = useQuery({
    queryKey: ["event-credit-requests", "mine"],
    queryFn: fetchMyCreditRequests,
  });
  const invites = useQuery({
    queryKey: ["event-credit-invites", "mine"],
    queryFn: fetchMyCreditInvites,
  });
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["event-credit-requests", "mine"] });
    queryClient.invalidateQueries({ queryKey: ["event-credit-invites", "mine"] });
    queryClient.invalidateQueries({ queryKey: ["event-lineup"] });
  };
  const ask = useMutation({
    mutationFn: (eventId: string) =>
      requestEventCredit(eventId, role, { kind: listingKind, id: listingId }, note.trim() || null),
    onSuccess: invalidate,
  });
  const withdraw = useMutation({ mutationFn: withdrawCreditRequest, onSuccess: invalidate });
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
    mutationFn: (eventId: string) =>
      removeMyEventCredit(eventId, { kind: listingKind, id: listingId }),
    onSuccess: invalidate,
  });

  const eventKeyFromRef = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed.includes("/")) return trimmed;
    try {
      const url = new URL(trimmed, window.location.origin);
      const match = url.pathname.match(/^\/events\/([^/]+)\/?$/);
      return match ? decodeURIComponent(match[1]) : "";
    } catch {
      return "";
    }
  };

  const handleAsk = async (event: FormEvent) => {
    event.preventDefault();
    setStatus(null);
    setError(null);
    const key = eventKeyFromRef(eventRef);
    if (!key) {
      setError("Paste a link to the event's details page.");
      return;
    }
    try {
      const target = await fetchApprovedEventById(key);
      if (!target) throw new Error("That published event was not found.");
      const result = await ask.mutateAsync(target.id);
      setEventRef("");
      setNote("");
      setStatus(
        result === "invited"
          ? "The poster had already invited this listing, so it is on the lineup now."
          : result === "already_listed"
            ? "This listing is already on that lineup in this role."
            : "Request sent. It stays private until the poster or an editor approves it."
      );
    } catch (cause) {
      setError(errorMessage(cause));
    }
  };

  const requests = (mine.data ?? []).filter((request) => request.listing_id === listingId);
  return (
    <section className="lrq-status" aria-labelledby={headingId}>
      <h2 id={headingId} className="lrq-status__heading">
        Join an existing night
      </h2>
      <ListingRequestStatus>
        Ask to be on another event's lineup with this listing. The poster or an editor decides; nothing
        shows publicly until they approve.
      </ListingRequestStatus>
      <form className="submit-form" onSubmit={handleAsk}>
        <div className="form-group">
          <label htmlFor={eventFieldId}>Event link</label>
          <input
            id={eventFieldId}
            name="event"
            type="text"
            value={eventRef}
            onChange={(event) => {
              setEventRef(event.target.value);
              if (error) setError(null);
            }}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-invalid={error ? true : undefined}
          />
        </div>
        <div className="form-group">
          <label htmlFor={roleFieldId}>Role on that night</label>
          <select id={roleFieldId} name="role" value={role} onChange={(event) => setRole(event.target.value as CreditRole)}>
            {CREDIT_ROLES.map((option) => (
              <option key={option} value={option}>
                {CREDIT_ROLE_LABELS[option]}
              </option>
            ))}
          </select>
        </div>
        <div className="form-group">
          <label htmlFor={noteFieldId}>Note for the poster (optional)</label>
          <textarea
            id={noteFieldId}
            name="note"
            rows={2}
            maxLength={500}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </div>
        <button type="submit" className="desk__action" disabled={ask.isPending} aria-busy={ask.isPending}>
          {ask.isPending ? "Sending…" : "Request a role"}
        </button>
      </form>
      {error && <ListingRequestStatus error>{error}</ListingRequestStatus>}
      {status && <ListingRequestStatus role="status">{status}</ListingRequestStatus>}

      <h2 className="lrq-status__heading">Private invitations</h2>
      {invites.isPending ? (
        <ListingRequestStatus role="status">Loading invitations…</ListingRequestStatus>
      ) : invites.isError ? (
        <ListingRequestStatus error>{errorMessage(invites.error)}</ListingRequestStatus>
      ) : (
        (() => {
          const mineInvites = (invites.data ?? []).filter(
            (invite) => invite.listing_kind === listingKind && invite.listing_id === listingId
          );
          if (mineInvites.length === 0) return <ListingRequestStatus>No pending invitations.</ListingRequestStatus>;
          return (
            <ul className="lrq-status__list">
              {mineInvites.map((invite) => (
                <li key={`${invite.event_id}:${invite.role}`} className="lrq-status__row">
                  <div className="lrq-status__main">
                    <p className="lrq-status__headline">
                      {CREDIT_ROLE_LABELS[invite.role]} · {invite.event_title}
                    </p>
                    <p className="lrq-status__meta">After this invitation was removed, consent is required before it returns.</p>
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
        })()
      )}

      {mine.isPending ? (
        <ListingRequestStatus role="status">Loading your requests…</ListingRequestStatus>
      ) : mine.isError ? (
        <ListingRequestStatus error>{errorMessage(mine.error)}</ListingRequestStatus>
      ) : requests.length === 0 ? (
        <ListingRequestStatus>No lineup requests for this listing yet.</ListingRequestStatus>
      ) : (
        <ul className="lrq-status__list">
          {requests.map((request) => (
            <li key={request.id} className="lrq-status__row">
              <div className="lrq-status__main">
                <p className="lrq-status__headline">
                  {CREDIT_ROLE_LABELS[request.role]} · {request.event_title}
                </p>
                <p className="lrq-status__meta">{STATUS_WORDS[request.status] ?? request.status}</p>
              </div>
              <div className="lrq-status__main">
                <Link className="desk__action" to={`/events/${request.event_id}`}>
                  Open event
                </Link>
                {request.status === "pending" && (
                  <button
                    type="button"
                    className="desk__action"
                    onClick={() => withdraw.mutate(request.id)}
                    disabled={withdraw.isPending}
                  >
                    Withdraw
                  </button>
                )}
                {request.status === "approved" && (
                  <button
                    type="button"
                    className="desk__action"
                    disabled={remove.isPending}
                    onClick={async () => {
                      setError(null);
                      setStatus(null);
                      try {
                        await remove.mutateAsync(request.event_id);
                        setStatus("Your credit was removed from this night. A new invitation requires your consent.");
                      } catch (cause) {
                        setError(errorMessage(cause));
                      }
                    }}
                  >
                    Remove credit
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
