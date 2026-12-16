import { Link } from "react-router-dom";
import { ExternalLink, Mail, AtSign, Globe } from "lucide-react";
import type { DatabaseEvent } from "../../events/model/types";

export interface HostEventLinksCardProps {
  isPublic: boolean;
  event: DatabaseEvent;
}

export function HostEventLinksCard({ isPublic, event }: HostEventLinksCardProps) {
  return (
    <article className="admin-card host-event-detail__links">
      <h2>Links &amp; Contact</h2>
      <div className="host-event-detail__links-grid">
        {/* Public event */}
        {isPublic && (
          <div className="host-event-detail__link-card">
            <span className="host-event-detail__link-label">Public Event</span>
            <Link to={`/events/${event.id}`} className="admin-btn admin-btn--secondary">
              View public event
              <ExternalLink size={14} aria-hidden="true" />
            </Link>
          </div>
        )}

        {/* RSVP / Tickets */}
        <div className="host-event-detail__link-card">
          <span className="host-event-detail__link-label">RSVP / Tickets</span>
          {event.rsvp_link ? (
            <a
              href={event.rsvp_link}
              target="_blank"
              rel="noopener noreferrer"
              className="admin-btn admin-btn--secondary"
            >
              Open Link
              <ExternalLink size={14} aria-hidden="true" />
            </a>
          ) : (
            <p className="host-event-detail__empty-text">No ticket link added.</p>
          )}
        </div>

        {/* Contact Email */}
        <div className="host-event-detail__link-card">
          <span className="host-event-detail__link-label">
            <Mail size={14} aria-hidden="true" />
            Contact Email
          </span>
          {event.contact_email ? (
            <a href={`mailto:${event.contact_email}`} className="host-event-detail__contact-value">
              {event.contact_email}
            </a>
          ) : (
            <p className="host-event-detail__empty-text">No contact email added.</p>
          )}
        </div>

        {/* Instagram */}
        <div className="host-event-detail__link-card">
          <span className="host-event-detail__link-label">
            <AtSign size={14} aria-hidden="true" />
            Instagram
          </span>
          {event.contact_instagram ? (
            <a
              href={`https://instagram.com/${event.contact_instagram.replace("@", "")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="host-event-detail__contact-value"
            >
              {event.contact_instagram}
            </a>
          ) : (
            <p className="host-event-detail__empty-text">No Instagram added.</p>
          )}
        </div>

        {/* Website */}
        <div className="host-event-detail__link-card">
          <span className="host-event-detail__link-label">
            <Globe size={14} aria-hidden="true" />
            Website
          </span>
          {event.contact_website ? (
            <a
              href={event.contact_website}
              target="_blank"
              rel="noopener noreferrer"
              className="host-event-detail__contact-value"
            >
              {event.contact_website.replace(/^https?:\/\//, "")}
            </a>
          ) : (
            <p className="host-event-detail__empty-text">No website added.</p>
          )}
        </div>
      </div>
    </article>
  );
}
