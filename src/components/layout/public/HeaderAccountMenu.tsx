import { NavLink } from "react-router-dom";
import { LayoutDashboard, ChevronRight, Settings2, UserRound, PencilLine, LogOut } from "lucide-react";
import type { User } from "@supabase/auth-js";
import AccountAvatar from "../AccountAvatar";
import type { OwnProfile, ResolvedIdentity } from "../../../features/account/model/account";

export interface HeaderAccountMenuProps {
  profile: OwnProfile | null;
  user: User;
  identity: ResolvedIdentity;
  roleLabel: "Admin" | "Moderator" | "Organizer" | "Member";
  dashboardLinks: readonly { to: string; label: string; detail?: string }[];
  closeNavigation: () => void;
  handleSignOut: () => Promise<void>;
  signOutPending: boolean;
  signOutError: string | null;
}

export function HeaderAccountMenu({
  profile,
  user,
  identity,
  roleLabel,
  dashboardLinks,
  closeNavigation,
  handleSignOut,
  signOutPending,
  signOutError,
}: HeaderAccountMenuProps) {
  return (
    <div className="account-disclosure__menu">
      <div className="account-menu__identity">
        <AccountAvatar
          avatarUrl={profile?.avatar_url}
          displayName={profile?.display_name}
          username={profile?.username}
          email={user.email}
        />
        <div className="account-menu__identity-copy">
          <strong className="account-menu__name" title={identity.name}>
            {identity.name}
          </strong>
          {user.email && (
            <span className="account-menu__email" title={user.email}>
              {user.email}
            </span>
          )}
          <span className="account-menu__role">{roleLabel}</span>
        </div>
      </div>
      {dashboardLinks.length > 0 && (
        <div className="account-menu__group account-menu__group--desk">
          <span className="account-menu__group-label">Your desk</span>
          {dashboardLinks.map(({ to, label, detail }) => (
            <NavLink
              key={to}
              to={to}
              className="account-menu__row account-menu__dashboard"
              aria-label={`${label} desk`}
              onClick={closeNavigation}
            >
              <LayoutDashboard size={20} aria-hidden="true" />
              <span className="account-menu__row-copy">
                <strong>{label} desk</strong>
                <small>{detail ?? "Open your dashboard"}</small>
              </span>
              <ChevronRight size={16} className="account-menu__arrow" aria-hidden="true" />
            </NavLink>
          ))}
        </div>
      )}
      <div className="account-menu__group">
        <span className="account-menu__group-label">Your profile</span>
        <NavLink
          to="/profile"
          className="account-menu__row"
          aria-label="View my profile"
          onClick={closeNavigation}
        >
          <UserRound size={20} aria-hidden="true" />
          <span className="account-menu__row-copy">
            <strong>View profile</strong>
            <small>What dancers see</small>
          </span>
          <ChevronRight size={16} className="account-menu__arrow" aria-hidden="true" />
        </NavLink>
        <NavLink
          to="/profile/edit"
          className="account-menu__row"
          aria-label="Edit my profile"
          onClick={closeNavigation}
        >
          <PencilLine size={20} aria-hidden="true" />
          <span className="account-menu__row-copy">
            <strong>Edit profile</strong>
            <small>Photos, about & links</small>
          </span>
          <ChevronRight size={16} className="account-menu__arrow" aria-hidden="true" />
        </NavLink>
      </div>
      <div className="account-menu__group">
        <span className="account-menu__group-label">Your account</span>
        <NavLink
          to="/account"
          className="account-menu__row"
          aria-label="Account settings"
          onClick={closeNavigation}
        >
          <Settings2 size={20} aria-hidden="true" />
          <span className="account-menu__row-copy">
            <strong>Account settings</strong>
            <small>Notifications, security & sessions</small>
          </span>
          <ChevronRight size={16} className="account-menu__arrow" aria-hidden="true" />
        </NavLink>
      </div>
      <div className="account-menu__footer">
        <button
          type="button"
          className="account-menu__row account-menu__signout"
          aria-label="Sign Out"
          onClick={handleSignOut}
          disabled={signOutPending}
        >
          <LogOut size={20} aria-hidden="true" />
          <span className="account-menu__row-copy">
            <strong>{signOutPending ? "Signing out…" : "Sign Out"}</strong>
            <small>On all devices</small>
          </span>
        </button>
        {signOutError && (
          <p className="account-menu__error" role="alert">
            {signOutError}
          </p>
        )}
      </div>
    </div>
  );
}
