import { NavLink } from "react-router-dom";
import { LayoutDashboard, ChevronRight, Settings2, UserRound, LogOut } from "lucide-react";
import type { User } from "@supabase/auth-js";
import AccountAvatar from "../AccountAvatar";
import type { OwnProfile, ResolvedIdentity } from "../../../features/account/model/account";

export interface HeaderAccountMenuProps {
  profile: OwnProfile | null;
  user: User;
  identity: ResolvedIdentity;
  roleLabel: "Admin" | "Moderator" | "Organizer" | "Member";
  dashboardLinks: readonly { to: string; label: string }[];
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
        <div className="account-disclosure__dashboards">
          <span className="account-disclosure__dashboards-label">Dashboard</span>
          {dashboardLinks.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              className="account-menu__row account-menu__dashboard"
              aria-label={label}
              onClick={closeNavigation}
            >
              <LayoutDashboard size={20} aria-hidden="true" />
              <span className="account-menu__row-copy">
                <strong>{label}</strong>
                <small>Open your dashboard</small>
              </span>
              <ChevronRight size={16} className="account-menu__arrow" aria-hidden="true" />
            </NavLink>
          ))}
        </div>
      )}
      <div className="account-menu__links">
        <NavLink
          to="/account"
          className="account-menu__row"
          aria-label="My Account"
          onClick={closeNavigation}
        >
          <Settings2 size={20} aria-hidden="true" />
          <span className="account-menu__row-copy">
            <strong>My Account</strong>
            <small>Settings and preferences</small>
          </span>
          <ChevronRight size={16} className="account-menu__arrow" aria-hidden="true" />
        </NavLink>
        <NavLink
          to="/profile"
          className="account-menu__row"
          aria-label="My Profile"
          onClick={closeNavigation}
        >
          <UserRound size={20} aria-hidden="true" />
          <span className="account-menu__row-copy">
            <strong>My Profile</strong>
            <small>Your profile and activity</small>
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
