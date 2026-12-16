import { NavLink } from "react-router-dom";
import { LayoutDashboard, ChevronRight, UserRound, PencilLine, LogOut } from "lucide-react";
import type { User } from "@supabase/auth-js";
import MetroExplorer from "../../../features/metros/components/MetroExplorer";
import ButtonLink from "../../ui/ButtonLink";
import AccountAvatar from "../AccountAvatar";
import type { OwnProfile, ResolvedIdentity } from "../../../features/account/model/account";

export interface HeaderMobileCitySectionProps {
  closeNavigation: () => void;
  user: User | null;
  eventCreateTo: string;
  isAdmin: boolean;
  dashboardLinks: readonly { to: string; label: string; detail?: string }[];
  profile: OwnProfile | null;
  identity: ResolvedIdentity;
  handleSignOut: () => Promise<void>;
  signOutPending: boolean;
  mobileOpen: boolean;
  signOutError: string | null;
}

export function HeaderMobileCitySection({
  closeNavigation,
  user,
  eventCreateTo,
  isAdmin,
  dashboardLinks,
  profile,
  identity,
  handleSignOut,
  signOutPending,
  mobileOpen,
  signOutError,
}: HeaderMobileCitySectionProps) {
  return (
    <li className="mobile-nav-actions">
      <section className="mobile-nav__city" aria-labelledby="mobile-nav-city-label">
        <span id="mobile-nav-city-label" className="mobile-nav__label">
          Your city
        </span>
        <MetroExplorer
          variant="button"
          className="metro-explorer--full"
          onPicked={closeNavigation}
        />
      </section>
      <section className="mobile-nav__account" aria-labelledby="mobile-nav-account-label">
        <span id="mobile-nav-account-label" className="mobile-nav__label">
          Account
        </span>
        {user ? (
          <>
            <ButtonLink to={eventCreateTo} size="compact" onClick={closeNavigation}>
              {isAdmin ? "Add Event" : "Submit Event"}
            </ButtonLink>
            {dashboardLinks.length > 0 && (
              <div className="mobile-nav__dashboards">
                <span className="mobile-nav__dashboards-label">Your desk</span>
                {dashboardLinks.map(({ to, label, detail }) => (
                  <NavLink key={to} to={to} aria-label={`${label} desk`} onClick={closeNavigation}>
                    <LayoutDashboard size={18} aria-hidden="true" />
                    <span className="account-menu__row-copy">
                      <strong>{label} desk</strong>
                      <small>{detail ?? "Open your dashboard"}</small>
                    </span>
                    <ChevronRight size={16} className="account-menu__arrow" aria-hidden="true" />
                  </NavLink>
                ))}
              </div>
            )}
            <NavLink to="/account" className="mobile-nav__identity" onClick={closeNavigation}>
              <AccountAvatar
                avatarUrl={profile?.avatar_url}
                displayName={profile?.display_name}
                username={profile?.username}
                email={user.email}
              />
              <span className="mobile-nav__identity-text">
                <span className="mobile-nav__identity-name">{identity.name}</span>
                {user.email && <span className="mobile-nav__identity-email">{user.email}</span>}
              </span>
              <span className="mobile-nav__identity-cta" aria-hidden="true">
                Account
              </span>
            </NavLink>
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
            <button
              type="button"
              className="drawer-sign-out account-menu__row account-menu__signout"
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
            {mobileOpen && signOutError && (
              <p className="account-menu__error" role="alert">
                {signOutError}
              </p>
            )}
          </>
        ) : (
          <>
            <ButtonLink to="/submit" size="compact" onClick={closeNavigation}>
              Submit Event
            </ButtonLink>
            <ButtonLink to="/signin" size="compact" variant="secondary" onClick={closeNavigation}>
              Sign In
            </ButtonLink>
          </>
        )}
      </section>
    </li>
  );
}
