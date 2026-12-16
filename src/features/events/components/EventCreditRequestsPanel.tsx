import { useId, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Button from "../../../components/ui/Button";
import { LiquidMetalField } from "@/components/ui/LiquidMetalField";
import { fetchEntityDirectory } from "../../entities/api/entitiesRepo";
import type { PublicEntityRef } from "../../entities/model";
import {
  addEventCredit,
  CREDIT_LISTING_KINDS,
  CREDIT_ROLES,
  CREDIT_ROLE_LABELS,
  decideCreditRequest,
  fetchEventCreditRequests,
  type CreditListingKind,
  type CreditRole,
} from "../api/eventCreditsRepo";

export default function EventCreditRequestsPanel({ eventId }: { eventId: string }) {
  const client = useQueryClient();
  const searchId = useId();
  const roleId = useId();
  const kindId = useId();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [role, setRole] = useState<CreditRole>("dj");
  const [listingKind, setListingKind] = useState<CreditListingKind>("dj");
  const [picked, setPicked] = useState<PublicEntityRef | null>(null);
  const key = ["event-credit-requests", eventId];
  const requests = useQuery({ queryKey: key, queryFn: () => fetchEventCreditRequests(eventId) });
  const listings = useQuery({
    queryKey: ["event-credit-listing-search", listingKind, submitted],
    queryFn: () => fetchEntityDirectory({ kind: listingKind, query: submitted, limit: 10 }),
    enabled: submitted.length >= 2,
  });
  const invite = useMutation({
    mutationFn: (listing: PublicEntityRef) =>
      addEventCredit(eventId, role, { kind: listingKind, id: listing.id }, null),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["event-lineup", eventId] });
    },
  });
  const decision = useMutation({
    mutationFn: ({ id, approve }: { id: string; approve: boolean }) => decideCreditRequest(id, approve),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: key });
      void client.invalidateQueries({ queryKey: ["event-lineup", eventId] });
    },
  });
  async function decide(id: string, approve: boolean) {
    setError("");
    setMessage("");
    try {
      const result = await decision.mutateAsync({ id, approve });
      setMessage(result === "blocked" ? "This request predates the participant's removal and cannot restore them." : result === "already_decided" ? "This request was already decided." : approve ? "Request approved." : "Request declined.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save the decision.");
    }
  }
  function search(event: FormEvent) {
    event.preventDefault();
    setPicked(null);
    setSubmitted(query.trim());
  }
  async function inviteListing(listing: PublicEntityRef) {
    setError("");
    setMessage("");
    try {
      const result = await invite.mutateAsync(listing);
      setMessage(
        result === "invited"
          ? `${listing.name} was removed before. This invitation stays private until they agree to return.`
          : `${listing.name} is now on the public lineup.`
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not add that credit.");
    }
  }
  return (
    <section className="user-edit-page__editors" aria-labelledby="credit-requests-heading">
      <div><h2 id="credit-requests-heading">Lineup requests</h2><p>Requests stay private until approved. A credit does not grant event editing.</p></div>
      {requests.isPending ? <p role="status">Loading requests…</p> : requests.isError ? <p role="alert">{requests.error.message}</p> : requests.data.length === 0 ? <p>No pending requests.</p> : (
        <ul className="user-edit-page__editors-list">
          {requests.data.map((request) => <li key={request.id}>
            <div><strong>{request.listing_name}</strong> · {CREDIT_ROLE_LABELS[request.role]}{request.note && <p>{request.note}</p>}</div>
            <div><Button variant="secondary" disabled={decision.isPending} onClick={() => void decide(request.id, true)}>Approve</Button>{" "}<Button variant="ghost" disabled={decision.isPending} onClick={() => void decide(request.id, false)}>Decline</Button></div>
          </li>)}
        </ul>
      )}
      <form className="submit-form user-edit-page__editors-form" role="search" onSubmit={search}>
        <h3>Invite a listed participant</h3>
        <div className="form-group">
          <label htmlFor={roleId}>Lineup role</label>
          <select id={roleId} value={role} onChange={(event) => setRole(event.target.value as CreditRole)}>
            {CREDIT_ROLES.map((item) => <option key={item} value={item}>{CREDIT_ROLE_LABELS[item]}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label htmlFor={kindId}>Listing type</label>
          <select
            id={kindId}
            value={listingKind}
            onChange={(event) => {
              setListingKind(event.target.value as CreditListingKind);
              setPicked(null);
              setSubmitted("");
            }}
          >
            {CREDIT_LISTING_KINDS.map((item) => <option key={item} value={item}>{item === "dj" ? "DJ" : item.charAt(0).toUpperCase() + item.slice(1)}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label htmlFor={searchId}>Find a listed participant</label>
          <LiquidMetalField>
            <input
              id={searchId}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              autoComplete="off"
              maxLength={80}
            />
          </LiquidMetalField>
        </div>
        <Button type="submit" variant="secondary" disabled={query.trim().length < 2}>Search listings</Button>
      </form>
      {submitted.length >= 2 && (
        <div aria-live="polite">
          {listings.isPending ? <p role="status">Searching…</p> : listings.isError ? <p role="alert">{listings.error.message}</p> : (listings.data ?? []).length === 0 ? <p>No listed participants match “{submitted}”.</p> : (
            <ul className="user-edit-page__editors-list">
              {(listings.data ?? []).map((listing) => (
                <li key={listing.id}>
                  <div><strong>{listing.name}</strong>{listing.city && <p>{listing.city.replace(/-/g, " ")}</p>}</div>
                  <Button
                    variant="secondary"
                    disabled={invite.isPending}
                    onClick={() => {
                      setPicked(listing);
                      void inviteListing(listing);
                    }}
                  >
                    {invite.isPending && picked?.id === listing.id ? "Inviting…" : "Invite"}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {message && <p role="status">{message}</p>}{error && <p role="alert">{error}</p>}
    </section>
  );
}
