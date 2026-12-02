import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Button from "../../../components/ui/Button";
import { CREDIT_ROLE_LABELS, decideCreditRequest, fetchEventCreditRequests } from "../api/eventCreditsRepo";

export default function EventCreditRequestsPanel({ eventId }: { eventId: string }) {
  const client = useQueryClient();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const key = ["event-credit-requests", eventId];
  const requests = useQuery({ queryKey: key, queryFn: () => fetchEventCreditRequests(eventId) });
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
      {message && <p role="status">{message}</p>}{error && <p role="alert">{error}</p>}
    </section>
  );
}
