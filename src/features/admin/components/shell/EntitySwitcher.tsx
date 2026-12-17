import { Link } from "react-router-dom";
import { Building2, User } from "lucide-react";
import { useMyEntityMemberships } from "../../../workspaces/hooks/useMyEntityMemberships";
import { MEMBERSHIP_KIND_LABELS, membershipPath } from "../../../workspaces/membership";
import { MEMBER_ROLE_LABELS, canEditProfile } from "../../../workspaces/model";
import "./EntitySwitcher.css";

/**
 * Quick access to every listing the signed-in person manages, rendered inside
 * the shared admin/host account menu. One row per membership opens that
 * entity's workspace; editors and owners additionally get an "Edit profile"
 * link straight to the listing settings.
 *
 * Hidden entirely when the account manages nothing, so it never shows an
 * empty section on pure platform or reviewer accounts.
 */
export default function EntitySwitcher() {
  const { data: memberships, isLoading, error } = useMyEntityMemberships();
  if (isLoading || error || !memberships || memberships.length === 0) return null;

  return (
    <section className="entity-switcher" aria-labelledby="entity-switcher-heading">
      <h2 id="entity-switcher-heading" className="entity-switcher__heading">Your listings</h2>
      <ul className="entity-switcher__list" role="list">
        {memberships.map((membership) => (
          <li key={`${membership.kind}:${membership.id}`} className="entity-switcher__item">
            <Link
              to={membershipPath(membership.kind, membership.id)}
              className="entity-switcher__row"
              aria-label={`Open ${membership.name} workspace`}
            >
              <Building2 size={16} aria-hidden className="entity-switcher__icon" />
              <span className="entity-switcher__row-copy">
                <strong className="entity-switcher__name">{membership.name}</strong>
                <span className="entity-switcher__kind">
                  {MEMBERSHIP_KIND_LABELS[membership.kind]} · {MEMBER_ROLE_LABELS[membership.member_role]}
                </span>
              </span>
            </Link>
            {canEditProfile(membership.member_role) && membership.kind !== "series" && (
              <Link
                to={`${membershipPath(membership.kind, membership.id)}/profile`}
                className="entity-switcher__row entity-switcher__row--profile"
                aria-label={`Edit ${membership.name} profile`}
              >
                <User size={14} aria-hidden className="entity-switcher__icon" />
                <span className="entity-switcher__row-copy">
                  <strong className="entity-switcher__label">Edit profile</strong>
                </span>
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
