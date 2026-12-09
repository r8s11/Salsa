import { useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DJ_BOOKING_EVENT_TYPES } from "../../entities/api/djBooking";
import WorkspaceFrame from "../components/WorkspaceFrame";
import WorkspaceQueryState from "../components/WorkspaceQueryState";
import { errorMessage } from "../hooks/useEntityWorkspace";
import { fetchDjBookingInbox, saveDjBookingSettings, updateDjBookingInquiry } from "../api/workspacesRepo";
import { publicEntityPath, type BookingInquiry, type BookingInquiryStatus, type EntityWorkspace } from "../model";

const TYPE_LABELS = new Map<string, string>(DJ_BOOKING_EVENT_TYPES);
const STATUS_LABELS: Record<BookingInquiryStatus, string> = { new: "New", replied: "Replied", archived: "Archived" };

function eventDay(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

export default function DjBookingsPage() {
  const { id = "" } = useParams();
  return (
    <WorkspaceFrame kind="dj" id={id} section="Bookings">
      {(workspace) => <BookingsBody workspace={workspace} />}
    </WorkspaceFrame>
  );
}

function InquiryRow({ inquiry, busy, onStatus, onDelete }: { inquiry: BookingInquiry; busy: boolean; onStatus: (status: BookingInquiryStatus) => void; onDelete: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const subject = `Re: ${TYPE_LABELS.get(inquiry.event_type) ?? "Booking"} on ${inquiry.event_date}`;
  return (
    <li className={`ws-row ws-inquiry${inquiry.status === "archived" ? " ws-row--paused" : ""}`}>
      <div className="ws-row__body">
        <p className="ws-inquiry__status" data-status={inquiry.status}>
          {STATUS_LABELS[inquiry.status]}
        </p>
        <p className="ws-row__time">{eventDay(inquiry.event_date)} · {TYPE_LABELS.get(inquiry.event_type) ?? inquiry.event_type}</p>
        <p className="ws-row__title">{inquiry.name}{inquiry.organization ? ` · ${inquiry.organization}` : ""}</p>
        <p className="ws-row__meta ws-inquiry__meta">
          <a href={`mailto:${inquiry.email}?subject=${encodeURIComponent(subject)}`}>{inquiry.email}</a>
          <span>{inquiry.event_location}</span>
          <span>Received {new Date(inquiry.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
          {inquiry.delivery === "failed" && <span>Email notice failed</span>}
        </p>
        <p className="ws-inquiry__message">{inquiry.message}</p>
      </div>
      <div className="ws-row__actions">
        {inquiry.status !== "replied" && <button type="button" className="desk__action" disabled={busy} onClick={() => onStatus("replied")}>Mark replied</button>}
        {inquiry.status !== "archived" && <button type="button" className="desk__action" disabled={busy} onClick={() => onStatus("archived")}>Archive</button>}
        {inquiry.status !== "new" && <button type="button" className="desk__action" disabled={busy} onClick={() => onStatus("new")}>Mark new</button>}
        {confirming ? (
          <>
            <button type="button" className="desk__action desk__action--kill" disabled={busy} onClick={onDelete}>Delete for good</button>
            <button type="button" className="desk__action" onClick={() => setConfirming(false)}>Keep</button>
          </>
        ) : (
          <button type="button" className="desk__action" disabled={busy} onClick={() => setConfirming(true)}>Delete</button>
        )}
      </div>
    </li>
  );
}

function BookingsBody({ workspace }: { workspace: EntityWorkspace }) {
  const djId = workspace.entity.id;
  const queryClient = useQueryClient();
  const key = ["dj-booking-inbox", djId];
  const inbox = useQuery({ queryKey: key, queryFn: () => fetchDjBookingInbox(djId) });
  const [status, setStatus] = useState("");
  const refresh = () => queryClient.invalidateQueries({ queryKey: key });

  const settings = useMutation({
    mutationFn: (enabled: boolean) => saveDjBookingSettings(djId, enabled),
    onSuccess: async (_data, enabled) => {
      await refresh();
      await queryClient.invalidateQueries({ queryKey: ["public-entity-detail", "dj"] });
      setStatus(enabled ? "Book This DJ is on. Inquiries arrive here and at your account email." : "Book This DJ is off. The form no longer shows on your profile.");
    },
    onError: (error) => setStatus(errorMessage(error)),
  });
  const change = useMutation({
    mutationFn: ({ inquiryId, next, remove }: { inquiryId: string; next: BookingInquiryStatus | null; remove: boolean }) => updateDjBookingInquiry(inquiryId, next, remove),
    onSuccess: async (_data, { remove }) => { await refresh(); setStatus(remove ? "Inquiry deleted." : "Inquiry updated."); },
    onError: (error) => setStatus(errorMessage(error)),
  });

  if (inbox.isPending || inbox.isError) return <WorkspaceQueryState pending={inbox.isPending} error={inbox.error} pendingLabel="Loading inquiries…" />;
  const { enabled, items } = inbox.data;
  const open = items.filter((item) => item.status !== "archived");
  const archived = items.filter((item) => item.status === "archived");
  const row = (inquiry: BookingInquiry) => (
    <InquiryRow
      key={inquiry.id}
      inquiry={inquiry}
      busy={change.isPending}
      onStatus={(next) => change.mutate({ inquiryId: inquiry.id, next, remove: false })}
      onDelete={() => change.mutate({ inquiryId: inquiry.id, next: null, remove: true })}
    />
  );

  return (
    <div className="ws-body ws-body--measure ws-bookings">
      <section className="ws-bookings__setting" aria-labelledby="ws-bookings-setting">
        <h2 id="ws-bookings-setting">Book This DJ</h2>
        <p className="ws-note">
          {enabled
            ? "Your profile shows a Book This DJ form. Organizers’ inquiries arrive here and as an email to your account address, which stays private. Reply from your own email."
            : "Turn this on to show a Book This DJ form on your public profile. Inquiries reach only you: here and at your account email, which is never shown."}
        </p>
        <label className="ws-bookings__toggle">
          <input type="checkbox" checked={enabled} disabled={settings.isPending} onChange={(event) => settings.mutate(event.target.checked)} />
          <span>
            Accept booking inquiries on <a href={publicEntityPath("dj", workspace.entity.slug)} target="_blank" rel="noopener noreferrer">my public profile</a>
          </span>
        </label>
      </section>

      <section aria-labelledby="ws-bookings-inbox">
        <h2 id="ws-bookings-inbox">Inquiries{open.length > 0 ? ` · ${open.length}` : ""}</h2>
        {open.length === 0 ? (
          <p className="ws-note">{enabled ? "No inquiries yet. They appear here as soon as someone sends one." : "No inquiries. Turn on Book This DJ to receive them."}</p>
        ) : (
          <ul className="ws-list">{open.map(row)}</ul>
        )}
        {archived.length > 0 && (
          <details className="ws-bookings__archive">
            <summary>Archived · {archived.length}</summary>
            <ul className="ws-list">{archived.map(row)}</ul>
          </details>
        )}
        <p className="ws-note">Inquiries are deleted automatically after 12 months.</p>
      </section>
      <p className={settings.isError || change.isError ? "ws-status ws-status--error" : "ws-status"} role="status">{status}</p>
    </div>
  );
}
