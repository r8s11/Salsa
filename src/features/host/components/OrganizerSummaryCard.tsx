import { MapPin, Pencil, Globe, ExternalLink } from "lucide-react";
import { ORGANIZER_TYPE_LABEL, type OrganizerType } from "../../admin/model/organizerRequestsQuery";
import HostViewOnlyNote from "./HostViewOnlyNote";
import type { OrganizerMembership } from "../api/organizerAccessRepo";

function OrganizerInitials({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
  return (
    <div className="host-org__logo-fallback" aria-hidden="true">
      <span>{initials || "?"}</span>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const label = status === "active" ? "Active" : status === "suspended" ? "Suspended" : "Archived";
  return <span className={`host-org__status host-org__status--${status}`}>{label}</span>;
}

export interface OrganizerSummaryCardProps {
  organizer: OrganizerMembership;
  canEdit: boolean;
  startEditing: () => void;
  selectedMembership: OrganizerMembership | undefined;
}

export function OrganizerSummaryCard({
  organizer,
  canEdit,
  startEditing,
  selectedMembership,
}: OrganizerSummaryCardProps) {
  return (
    <article className="admin-card host-org__profile">
      <div className="host-org__header">
        {organizer.logoUrl ? (
          <img
            src={organizer.logoUrl}
            alt={`${organizer.organizerName} logo`}
            className="host-org__logo"
          />
        ) : (
          <OrganizerInitials name={organizer.organizerName} />
        )}
        <div className="host-org__header-text">
          <h2>{organizer.organizerName}</h2>
          {organizer.organizerType && (
            <p className="host-org__type">
              {ORGANIZER_TYPE_LABEL[organizer.organizerType as OrganizerType] ??
                organizer.organizerType}
            </p>
          )}
          {organizer.primaryCity && (
            <p className="host-org__city">
              <MapPin size={14} aria-hidden="true" />
              {organizer.primaryCity}
            </p>
          )}
          <StatusBadge status={organizer.organizerStatus} />
        </div>
        {canEdit && (
          <button
            type="button"
            className="admin-btn admin-btn--primary host-org__edit-btn"
            onClick={startEditing}
          >
            <Pencil size={14} aria-hidden="true" />
            Edit Organization
          </button>
        )}
        {!canEdit && <HostViewOnlyNote />}
      </div>

      <div className="host-org__fields">
        <div className="host-org__field">
          <h3>About</h3>
          <p>{organizer.description || "No description added yet."}</p>
        </div>
        <div className="host-org__field">
          <h3>Website</h3>
          {organizer.website ? (
            <a href={organizer.website} target="_blank" rel="noopener noreferrer">
              <Globe size={14} aria-hidden="true" />
              {organizer.website}
              <ExternalLink size={12} aria-hidden="true" />
            </a>
          ) : (
            <p>Not added.</p>
          )}
        </div>
        <div className="host-org__field">
          <h3>Instagram</h3>
          {organizer.instagram ? (
            <a
              href={`https://instagram.com/${organizer.instagram.replace(/^@/, "")}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              @{organizer.instagram.replace(/^@/, "")}
              <ExternalLink size={12} aria-hidden="true" />
            </a>
          ) : (
            <p>Not added.</p>
          )}
        </div>
        {selectedMembership && (
          <div className="host-org__field">
            <h3>Your Access</h3>
            <p>
              {selectedMembership.memberRole === "owner"
                ? "Owner"
                : selectedMembership.memberRole === "manager"
                  ? "Manager"
                  : "Editor"}
            </p>
          </div>
        )}
      </div>
    </article>
  );
}
