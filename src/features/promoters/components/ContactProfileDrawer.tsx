import { useEffect, useRef, type ReactNode } from "react";

export interface ContactDetail {
  label: string;
  value: string;
}

export interface ContactProfile {
  displayName: string;
  details?: ContactDetail[];
  source?: string;
  tags?: string[];
  /** What events they came to, as supplied. */
  eventInteractions?: ContactDetail[];
  /** Consent from the parent, per channel. Never derived from attendance. */
  consent?: { channel: string; state: string }[];
}

export interface ContactProfileDrawerProps {
  open: boolean;
  onClose: () => void;
  contact?: ContactProfile | null;
  actions?: ReactNode;
  restricted?: boolean;
  restrictedMessage?: string;
  loading?: boolean;
  error?: string | null;
  missing?: boolean;
}

export function ContactProfileDrawer({ open, onClose, contact, actions, restricted = false, restrictedMessage, loading = false, error = null, missing = false }: ContactProfileDrawerProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <aside role="dialog" aria-modal="true" aria-label="Contact">
      <header>
        <h2>{contact?.displayName ?? "Contact"}</h2>
        <button ref={closeRef} type="button" onClick={onClose} aria-label="Close">
          ×
        </button>
      </header>
      {loading ? (
        <p role="status">Loading contact…</p>
      ) : error ? (
        <p role="alert">{error}</p>
      ) : missing ? (
        <p>This contact is no longer available.</p>
      ) : restricted ? (
        <p role="status">{restrictedMessage ?? "You do not have access to this contact."}</p>
      ) : contact ? (
        <>
          {contact.details && contact.details.length > 0 && (
            <dl>
              {contact.details.map((d) => (
                <div key={d.label}>
                  <dt>{d.label}</dt>
                  <dd>{d.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {contact.source && <p>Source: {contact.source}</p>}
          {contact.tags && contact.tags.length > 0 && (
            <p>Tags: {contact.tags.join(", ")}</p>
          )}
          <section aria-label="Event history">
            <h3>Events attended</h3>
            <p>Attending an event is not the same as agreeing to marketing; see consent below.</p>
            {contact.eventInteractions && contact.eventInteractions.length > 0 ? (
              <ul>
                {contact.eventInteractions.map((e) => (
                  <li key={e.label}>
                    {e.label}: {e.value}
                  </li>
                ))}
              </ul>
            ) : (
              <p>No events recorded.</p>
            )}
          </section>
          <section aria-label="Marketing consent">
            <h3>Marketing consent</h3>
            {contact.consent && contact.consent.length > 0 ? (
              <ul>
                {contact.consent.map((c) => (
                  <li key={c.channel}>
                    {c.channel}: {c.state}
                  </li>
                ))}
              </ul>
            ) : (
              <p>No consent information was supplied. Do not assume they agreed.</p>
            )}
          </section>
          {actions && <div>{actions}</div>}
        </>
      ) : null}
    </aside>
  );
}
export default ContactProfileDrawer;
