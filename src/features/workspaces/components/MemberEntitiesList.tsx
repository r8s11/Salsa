import { Link } from "react-router-dom";
import { useMyOrganizers } from "../../host/hooks/useMyOrganizers";
import { useMyEntityMemberships } from "../hooks/useMyEntityMemberships";
import { useMyMemberConnections } from "../hooks/useMemberConnections";
import {
  canEditProfile,
  connectionFor,
  type EntityMemberRole,
  type MemberConnectionKind,
} from "../model";
import { MEMBERSHIP_KIND_LABELS, membershipPath } from "../membership";
import ConnectionToggle from "./ConnectionToggle";
import WorkspaceStatus from "./WorkspaceStatus";

type Row = {
  kind: MemberConnectionKind;
  id: string;
  name: string;
  kindLabel: string;
  role: EntityMemberRole;
  path: string;
  /** Owner or manager may connect; editors may only manage. */
  canConnect: boolean;
};

const ROLE_LABELS: Record<EntityMemberRole, string> = {
  owner: "Owner",
  manager: "Manager",
  editor: "Editor",
};

/**
 * Every listing the member manages, from entity memberships and organizer
 * memberships, with manage and show kept as separate controls.
 */
export default function MemberEntitiesList() {
  const memberships = useMyEntityMemberships();
  const organizers = useMyOrganizers();
  const connections = useMyMemberConnections();

  const loading = memberships.isLoading || organizers.isLoading || connections.isLoading;
  const failed = memberships.isError || organizers.isError || connections.isError;
  const rows: Row[] = [
    ...(memberships.data ?? []).map((membership) => ({
      kind: membership.kind,
      id: membership.id,
      name: membership.name,
      kindLabel: MEMBERSHIP_KIND_LABELS[membership.kind],
      role: membership.member_role,
      path: membershipPath(membership.kind, membership.id),
      canConnect: membership.member_role === "owner" || membership.member_role === "manager",
    })),
    ...(organizers.data ?? []).map((organizer) => ({
      kind: "organizer" as const,
      id: organizer.organizerId,
      name: organizer.organizerName,
      kindLabel: "Organizer",
      role: organizer.memberRole,
      path: "/host/events",
      canConnect: organizer.memberRole === "owner" || organizer.memberRole === "manager",
    })),
  ];

  if (loading) return <WorkspaceStatus>Loading your listings…</WorkspaceStatus>;
  if (failed) {
    return (
      <>
        <WorkspaceStatus error>We couldn't load your listings.</WorkspaceStatus>
        <button
          type="button"
          className="host-desk__row-action"
          onClick={() => {
            void memberships.refetch();
            void organizers.refetch();
            void connections.refetch();
          }}
        >
          Try again
        </button>
      </>
    );
  }
  if (rows.length === 0) {
    return (
      <p className="host-desk__note">
        No listings yet. <Link to="/request-listing">Request a listing</Link> to manage a school,
        venue, artist, DJ, series or organizer.
      </p>
    );
  }

  return (
    <ul className="desk__list" role="list">
      {rows.map((row) => (
        <li key={`${row.kind}:${row.id}`} className="host-desk__listing">
          <div className="host-desk__listing-main">
            <Link to={row.path}>
              <span className="host-desk__listing-kind">{row.kindLabel}</span>
              <span className="host-desk__listing-name">{row.name}</span>
              <span className="host-desk__listing-role">{ROLE_LABELS[row.role]}</span>
            </Link>
          </div>
          <div className="host-desk__listing-actions">
            <Link to={row.path} className="host-desk__row-action">
              Open workspace
            </Link>
            {canEditProfile(row.role) && row.kind !== "series" && row.kind !== "organizer" ? (
              <Link to={`${row.path}/profile`} className="host-desk__row-action">
                Edit profile
              </Link>
            ) : null}
            {row.canConnect ? (
              <ConnectionToggle
                kind={row.kind}
                id={row.id}
                connected={connectionFor(connections.data ?? [], row.kind, row.id)}
              />
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
