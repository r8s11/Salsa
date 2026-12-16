import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Outlet, Link, useLocation } from "react-router-dom";
import { ChevronRight, Globe2, LogOut, Menu, Palette, Settings2, X } from "lucide-react";
import { useAuth } from "../contexts/useAuth";
import { useTheme } from "../contexts/useTheme";
import AdminThemeOptions from "../features/admin/components/shell/AdminThemeOptions";
import AdminSidebar from "../features/admin/components/shell/AdminSidebar";
import AdminRoleBadge from "../features/admin/components/users/AdminRoleBadge";
import AccountAvatar from "../components/layout/AccountAvatar";
import EntitySwitcher from "../features/admin/components/shell/EntitySwitcher";
import { useOwnProfile } from "../features/account/hooks/useOwnProfile";
import { resolveIdentity } from "../features/account/model/account";
import { useAccessibleDialog } from "../shared/a11y/useAccessibleDialog";
import SkipLink from "../shared/a11y/SkipLink";
import { sectionLabelFor } from "../features/admin/components/shell/sectionLabelFor";
import "../styles/admin.css";
import "./AdminLayout.css";

const COLLAPSE_STORAGE_KEY = "admin-sidebar-collapsed";
/** Browser chrome colours: the site's ground, and a light desk's surface. */
const PUBLIC_CHROME = "#0b1326";
const ADMIN_LIGHT_CHROME = "#f8fafc";

function readStoredCollapsed(): boolean {
  return window.localStorage.getItem(COLLAPSE_STORAGE_KEY) === "true";
}

export default function AdminLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(readStoredCollapsed);
  const [signOutState, setSignOutState] = useState<"idle" | "pending" | "error">("idle");
  const accountRef = useRef<HTMLDetailsElement>(null);
  const signOutRef = useRef<HTMLDivElement>(null);
  const closeAccount = useCallback((restoreFocus = false) => {
    const account = accountRef.current;
    if (!account?.open) return;
    account.open = false;
    if (restoreFocus) account.querySelector("summary")?.focus();
  }, []);
  const { pathname } = useLocation();
  const { user, role, signOut } = useAuth();
  const { profile } = useOwnProfile(user?.id);
  const identity = resolveIdentity({
    display_name: profile?.display_name ?? null,
    username: profile?.username ?? null,
  });

  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  const drawerId = useId();
  // The drawer is a non-modal container: it stays in the document so its
  // navigation landmark is reachable, and closes through the shared dialog
  // mechanics instead of the native top layer.
  const drawerRef = useRef<HTMLDivElement>(null);
  const {
    onKeyDown: onDrawerKeyDown,
    onBackdropClick: onDrawerBackdropClick,
    onDialogClick: onDrawerDialogClick,
  } = useAccessibleDialog({
    dialogRef: drawerRef,
    isOpen: drawerOpen,
    onDismiss: closeDrawer,
  });
  useEffect(() => {
    if (!drawerOpen) return;
    // CSS hides the drawer at this breakpoint; its focus trap must stop too.
    const desktop = window.matchMedia("(min-width: 1024px)");
    const dismissOnDesktop = () => {
      if (desktop.matches) closeDrawer();
    };
    desktop.addEventListener("change", dismissOnDesktop);
    dismissOnDesktop();
    return () => desktop.removeEventListener("change", dismissOnDesktop);
  }, [drawerOpen, closeDrawer]);
  useEffect(() => {
    const dismissOutside = (event: Event) => {
      const account = accountRef.current;
      if (account?.open && !account.contains(event.target as Node)) closeAccount();
    };
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("focusin", dismissOutside);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("focusin", dismissOutside);
    };
  }, [closeAccount]);
  useEffect(() => closeAccount(), [pathname, closeAccount]);
  useLayoutEffect(() => {
    if (signOutState === "error" && accountRef.current?.open) {
      signOutRef.current?.scrollIntoView({ block: "nearest" });
    }
  }, [signOutState]);

  useEffect(() => {
    window.localStorage.setItem(COLLAPSE_STORAGE_KEY, String(sidebarCollapsed));
  }, [sidebarCollapsed]);
  // The public site never changes scheme, so the only per-scheme chrome is the
  // desk's: a light desk paints a light bar, and leaving restores the site's.
  const shellRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const shell = shellRef.current;
    if (!meta || !shell) return;
    const previous = meta.content;
    const sync = () => {
      meta.content = shell.dataset.theme === "light" ? ADMIN_LIGHT_CHROME : PUBLIC_CHROME;
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(shell, { attributes: true, attributeFilter: ["data-theme"] });
    return () => {
      observer.disconnect();
      meta.content = previous;
    };
  }, []);
  const { effectiveTheme } = useTheme();
  useLayoutEffect(() => {
    shellRef.current?.setAttribute("data-theme", effectiveTheme);
  }, [effectiveTheme]);

  const handleSignOut = async () => {
    if (signOutState === "pending") return;
    setSignOutState("pending");
    try {
      const { error } = await signOut("global");
      setSignOutState(error ? "error" : "idle");
      if (!error) closeAccount(true);
    } catch {
      setSignOutState("error");
    }
  };
  const sectionLabel = sectionLabelFor(pathname);
  const rolePrefix =
    role === "moderator" ? "Moderator" : role === "organizer" ? "Organizer" : "Admin";
  const isHostRoute = pathname === "/host" || pathname.startsWith("/host/");
  const breadcrumbLabel = isHostRoute
    ? sectionLabel
    : pathname === "/admin"
      ? `${rolePrefix} · ${sectionLabel}`
      : sectionLabel;
  // Host and Admin share this shell; the mode drives the navigation landmark
  // name. Below 1024px both modes navigate through the labelled drawer; the
  // fixed sidebar (and its user-collapsible rail) appears at 1024px.
  const mode = isHostRoute ? "host" : "admin";

  return (
    <div
      ref={shellRef}
      className="admin-shell"
      data-mode={mode}
      data-collapsed={sidebarCollapsed}
    >
      <SkipLink targetId="admin-main">Skip to content</SkipLink>
      <AdminSidebar
        variant="fixed"
        mode={mode}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((value) => !value)}
      />
      <div className="admin-drawer" data-open={drawerOpen} onClick={onDrawerBackdropClick}>
        <div
          ref={drawerRef}
          id={drawerId}
          className="admin-drawer__panel"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation"
          tabIndex={-1}
          onKeyDown={onDrawerKeyDown}
          onClick={onDrawerDialogClick}
        >
          <button
            type="button"
            className="admin-drawer__close"
            onClick={closeDrawer}
            aria-label="Close navigation"
          >
            <X size={20} aria-hidden="true" />
          </button>
          <AdminSidebar variant="drawer" mode={mode} onNavigate={closeDrawer} />
        </div>
      </div>

      <header className="admin-topbar">
        <div className="admin-topbar__left">
          <button
            type="button"
            className="admin-topbar__burger"
            onClick={() => setDrawerOpen((open) => !open)}
            aria-label="Open navigation"
            aria-expanded={drawerOpen}
            aria-controls={drawerId}
          >
            <Menu size={20} aria-hidden="true" />
          </button>
          <nav className="admin-breadcrumbs" aria-label="Breadcrumb">
            <ol>
              {!isHostRoute && pathname !== "/admin" && (
                <li>
                  <Link
                    to="/admin"
                    className="admin-breadcrumbs__crumb"
                    onClick={() => closeDrawer()}
                  >
                    {rolePrefix}
                  </Link>
                  <ChevronRight className="admin-breadcrumbs__sep" size={14} aria-hidden="true" />
                </li>
              )}
              <li>
                <span
                  className="admin-breadcrumbs__crumb admin-breadcrumbs__current"
                  aria-current="page"
                >
                  {breadcrumbLabel}
                </span>
              </li>
            </ol>
          </nav>
        </div>

        <details
          ref={accountRef}
          className="admin-account"
          onToggle={(event) => {
            if (
              event.target === event.currentTarget &&
              event.currentTarget.open &&
              signOutState === "error"
            ) {
              signOutRef.current?.scrollIntoView({ block: "nearest" });
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape" && accountRef.current?.open) {
              event.preventDefault();
              event.stopPropagation();
              closeAccount(true);
            }
          }}
        >
          <summary className="admin-account__trigger" role="button" aria-label="Account menu">
            <span className="admin-account__avatar">
              <AccountAvatar
                avatarUrl={profile?.avatar_url}
                displayName={profile?.display_name}
                username={profile?.username}
                email={user?.email}
              />
            </span>
          </summary>
          <div className="admin-account__menu">
            <div className="admin-account__identity">
              <span className="admin-account__avatar admin-account__avatar--large">
                <AccountAvatar
                  avatarUrl={profile?.avatar_url}
                  displayName={profile?.display_name}
                  username={profile?.username}
                  email={user?.email}
                />
              </span>
              <div className="admin-account__identity-copy">
                <strong className="admin-account__name" title={identity.name}>
                  {identity.name}
                </strong>
                {user?.email && (
                  <p className="admin-account__email" title={user.email}>
                    {user.email}
                  </p>
                )}
                <AdminRoleBadge role={role ?? "user"} />
              </div>
            </div>
            <div className="admin-account__links">
              <Link
                to="/account"
                className="admin-account__row"
                aria-label="Account"
                onClick={() => closeAccount()}
              >
                <Settings2 size={20} aria-hidden="true" />
                <span className="admin-account__row-copy">
                  <strong>Account</strong>
                  <small>Settings and preferences</small>
                </span>
                <ChevronRight size={16} className="admin-account__arrow" aria-hidden="true" />
              </Link>
              <Link
                to="/"
                className="admin-account__row"
                aria-label="View site"
                onClick={() => closeAccount()}
              >
                <Globe2 size={20} aria-hidden="true" />
                <span className="admin-account__row-copy">
                  <strong>View site</strong>
                  <small>Back to Salsa Segura</small>
                </span>
                <ChevronRight size={16} className="admin-account__arrow" aria-hidden="true" />
              </Link>
            </div>
            <EntitySwitcher />

            <div className="admin-account__preferences">
              <details className="admin-account__appearance">
                <summary className="admin-account__row" aria-label="Appearance">
                  <Palette size={20} aria-hidden="true" />
                  <span className="admin-account__row-copy">
                    <strong>Appearance</strong>
                    <small>System, light or dark</small>
                  </span>
                  <ChevronRight size={16} className="admin-account__arrow" aria-hidden="true" />
                </summary>
                <AdminThemeOptions name="admin-theme" />
              </details>
            </div>
            <div ref={signOutRef} className="admin-account__footer">
              {signOutState === "error" && (
                <p role="alert" className="admin-account__error">
                  We couldn't sign you out on all devices. Try again.
                </p>
              )}
              <button
                type="button"
                className="admin-account__row admin-account__signout"
                onClick={handleSignOut}
                disabled={signOutState === "pending"}
              >
                <LogOut size={20} aria-hidden="true" />
                <strong>
                  {signOutState === "pending" ? "Signing out…" : "Sign out on all devices"}
                </strong>
              </button>
            </div>
          </div>
        </details>
      </header>

      <main id="admin-main" className="admin-main" tabIndex={-1}>
        <div className="admin-main__inner">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
