import type { ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { AttendeeStatusBadge } from "./AttendeeStatusBadge";

export interface AttendeeDetail {
  name: string;
  email?: string;
  ticketType?: string;
  registration?: string;
  attendance?: string;
  responses?: { question: string; answer: string }[];
}

export interface AttendeeDetailDrawerProps {
  open: boolean;
  onClose: () => void;
  attendee?: AttendeeDetail | null;
  loading?: boolean;
  error?: string | null;
  /** Contact and answers show only when the parent permits them. */
  showContact?: boolean;
  showResponses?: boolean;
  actions?: ReactNode;
  children?: ReactNode;
}

export function AttendeeDetailDrawer({
  open,
  onClose,
  attendee = null,
  loading = false,
  error = null,
  showContact = false,
  showResponses = false,
  actions,
  children,
}: AttendeeDetailDrawerProps) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay />
        <Dialog.Content aria-describedby="attendee-drawer-description">
          <Dialog.Title>{attendee?.name ?? "Attendee"}</Dialog.Title>
          <Dialog.Description id="attendee-drawer-description">
            Registration and attendance details for one guest.
          </Dialog.Description>
          <Dialog.Close asChild>
            <button type="button" aria-label="Close details">
              Close
            </button>
          </Dialog.Close>
          {loading ? (
            <p role="status">Loading attendee…</p>
          ) : error ? (
            <p role="alert">{error}</p>
          ) : !attendee ? (
            <p>This attendee could not be found. It may have been removed.</p>
          ) : (
            <div>
              <AttendeeStatusBadge registration={attendee.registration} attendance={attendee.attendance} />
              <dl>
                {attendee.ticketType && (
                  <div>
                    <dt>Ticket</dt>
                    <dd>{attendee.ticketType}</dd>
                  </div>
                )}
                {showContact && attendee.email && (
                  <div>
                    <dt>Email</dt>
                    <dd>{attendee.email}</dd>
                  </div>
                )}
              </dl>
              {showResponses && attendee.responses && attendee.responses.length > 0 && (
                <section aria-label="Registration answers">
                  <dl>
                    {attendee.responses.map((response) => (
                      <div key={response.question}>
                        <dt>{response.question}</dt>
                        <dd>{response.answer}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              )}
              {children}
              {actions && <div>{actions}</div>}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export default AttendeeDetailDrawer;
