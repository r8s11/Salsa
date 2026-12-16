import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, Diamond } from "lucide-react";
import { resolveIdentity } from "../../../features/account/model/account";
import { useAuth } from "../../../contexts/useAuth";
import { useCity } from "../../../contexts/useCity";
import { useEscapeKey } from "../../../features/calendar/hooks/useEscapeKey";
import { useOwnProfile } from "../../../features/account/hooks/useOwnProfile";
import MetroExplorer from "../../../features/metros/components/MetroExplorer";
import SalsaSeguraLogo from "../../ui/SalsaSeguraLogo";
import AccountAvatar from "../AccountAvatar";
import ButtonLink from "../../ui/ButtonLink";
import { resolveEventCreateDestination } from "../../../lib/eventCreateDestination";
import { useCart } from "../../../features/shopify/cart/useCart";
import { useAccessibleDialog } from "../../../shared/a11y/useAccessibleDialog";
import { useHostCapabilities } from "../../../features/host/hooks/useHostCapabilities";
import NotificationBell from "../../../features/notifications/components/NotificationBell";
import "./Header.css";
import "./Header.shop.css";
import { HeaderAccountMenu } from "./HeaderAccountMenu";
import { HeaderShopMenu } from "./HeaderShopMenu";
import { HeaderMobileCitySection } from "./HeaderMobileCitySection";

const PRIMARY_LINKS = [
  { to: "/calendar", label: "Calendar" },
  { to: "/discover", label: "Discover" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
  { to: "/shop", label: "Shop" },
] as const;

/** Scroll distance after which the bar turns to glass and condenses. */
const CONDENSE_AFTER_PX = 100;

function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [signOutPending, setSignOutPending] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const accountDisclosure = useRef<HTMLDetailsElement>(null);
  const navigationRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const { user, isModerator, isAdmin, isOrganizer, signOut } = useAuth();
  // Listing owners and managers reach /host too, not only the organizer role.
  const { hasHostAccess } = useHostCapabilities();
  const { profile } = useOwnProfile(user?.id);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { calendarPath = "/calendar" } = useCity();
  const { cart, setOpen: setCartOpen } = useCart();
  const cartCount = cart?.totalQuantity ?? 0;
  const shopRef = useRef<HTMLLIElement>(null);
  const shopTriggerRef = useRef<HTMLAnchorElement>(null);
  // Who opened the panel decides who may close it: hover-opened panels close
  // when the pointer leaves, keyboard-opened ones stay until Escape or focus leaves.
  const shopOpenedBy = useRef<"pointer" | "keyboard">("pointer");
  const focusFirstShopItem = useRef(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  // The drawer's Shop group starts collapsed, except inside the shop where it
  // shows the current collection.
  const [mobileShopOpen, setMobileShopOpen] = useState(pathname.startsWith("/shop"));
  const [shopPath, setShopPath] = useState(pathname);
  if (shopPath !== pathname) {
    // Route change dismisses the panels (adjusting state during render, not an effect).
    setShopPath(pathname);
    setShopOpen(false);
    setBellOpen(false);
    setMobileShopOpen(pathname.startsWith("/shop"));
  }
  const identity = resolveIdentity({
    display_name: profile?.display_name ?? null,
    username: profile?.username ?? null,
  });
  const roleLabel = isAdmin
    ? "Admin"
    : isModerator
      ? "Moderator"
      : isOrganizer
        ? "Organizer"
        : "Member";
  // Admins author platform events directly; everyone else uses the moderated
  // public submission flow.
  const eventCreateTo = resolveEventCreateDestination(isAdmin ? "admin" : null);

  // Labelled by which dashboard they open — the group heading already says
  // "Dashboard", so repeating the word in every item reads as a stutter.
  const dashboardLinks: ReadonlyArray<{ to: string; label: string; detail: string }> = [
    ...(hasHostAccess
      ? [{ to: "/host", label: "Host", detail: "Your events, listings & guests" }]
      : []),
    ...(isAdmin
      ? [{ to: "/admin", label: "Admin", detail: "Runs Salsa Segura operations" }]
      : []),
    ...(!isAdmin && isModerator
      ? [{ to: "/admin", label: "Moderator", detail: "Review & approve submissions" }]
      : []),
  ];

  const closeNavigation = useCallback(() => {
    setMobileOpen(false);
    accountDisclosure.current?.removeAttribute("open");
  }, []);

  // One open surface at a time: the bell panel and the drawer both hang from the bar.
  const changeBellOpen = useCallback(
    (open: boolean) => {
      if (open) closeNavigation();
      setBellOpen(open);
    },
    [closeNavigation]
  );

  useEscapeKey(() => {
    const wasAccountOpen = accountDisclosure.current?.open;
    closeNavigation();
    if (wasAccountOpen) accountDisclosure.current?.querySelector("summary")?.focus();
    if (shopOpen) {
      // Only pull focus back when it was inside the panel; a hover-opened panel
      // must not steal focus from wherever the user actually is.
      const hadFocus = shopRef.current?.contains(document.activeElement);
      setShopOpen(false);
      if (hadFocus) shopTriggerRef.current?.focus();
    }
  });
  const { onKeyDown: onNavigationKeyDown } = useAccessibleDialog({
    dialogRef: navigationRef,
    initialFocusRef: menuButtonRef,
    isOpen: mobileOpen,
    onDismiss: closeNavigation,
  });

  useEffect(() => {
    const closeOnDesktop = () => {
      if (window.innerWidth >= 1024) closeNavigation();
    };
    window.addEventListener("resize", closeOnDesktop);
    return () => window.removeEventListener("resize", closeOnDesktop);
  }, [closeNavigation]);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > CONDENSE_AFTER_PX);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  useEffect(() => {
    const dismissOutside = (event: PointerEvent | FocusEvent) => {
      if (!(event.target instanceof Node)) return;
      const disclosure = accountDisclosure.current;
      if (disclosure?.open && !disclosure.contains(event.target)) {
        disclosure.removeAttribute("open");
      }
      if (shopRef.current && !shopRef.current.contains(event.target)) setShopOpen(false);
    };
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("focusin", dismissOutside);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("focusin", dismissOutside);
    };
  }, []);

  useEffect(() => {
    if (!shopOpen || !focusFirstShopItem.current) return;
    focusFirstShopItem.current = false;
    shopRef.current?.querySelector<HTMLElement>(".shop-menu__link")?.focus();
  }, [shopOpen]);

  const openShop = (by: "pointer" | "keyboard") => {
    shopOpenedBy.current = by;
    setShopOpen(true);
  };

  // The same <li> is a hover/keyboard dropdown on desktop and a collapsible group
  // in the mobile sheet, so none of the open behaviour applies while that sheet is up.
  const handleShopPointer = (event: ReactPointerEvent<HTMLLIElement>, entering: boolean) => {
    if (mobileOpen || event.pointerType === "touch") return;
    if (entering) {
      if (!shopOpen) openShop("pointer");
    } else if (shopOpenedBy.current === "pointer") {
      setShopOpen(false);
    }
  };

  const handleShopKeyDown = (event: ReactKeyboardEvent<HTMLLIElement>) => {
    if (mobileOpen) return;
    const items = Array.from(
      shopRef.current?.querySelectorAll<HTMLElement>(".shop-menu__link") ?? []
    );
    if (event.target === shopTriggerRef.current) {
      // Enter keeps its native job (navigate to /shop); the panel opens with
      // ArrowDown or Space.
      if (event.key === "ArrowDown") {
        event.preventDefault();
        if (shopOpen) items[0]?.focus();
        else {
          focusFirstShopItem.current = true;
          openShop("keyboard");
        }
      } else if (event.key === " ") {
        event.preventDefault();
        if (shopOpen) setShopOpen(false);
        else openShop("keyboard");
      }
      return;
    }
    const index = items.indexOf(event.target as HTMLElement);
    if (index < 0) return;
    const next =
      event.key === "ArrowDown"
        ? (index + 1) % items.length
        : event.key === "ArrowUp"
          ? (index - 1 + items.length) % items.length
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? items.length - 1
              : -1;
    if (next < 0) return;
    event.preventDefault();
    items[next].focus();
  };

  const chooseShopDestination = () => {
    setShopOpen(false);
    closeNavigation();
  };

  const handleSignOut = async () => {
    if (signOutPending) return;
    setSignOutPending(true);
    setSignOutError(null);
    try {
      const result = await signOut("global");
      if (result?.error) {
        setSignOutError("We couldn't sign you out. Please try again.");
        return;
      }
      closeNavigation();
      navigate("/");
    } catch {
      setSignOutError("We couldn't sign you out. Please try again.");
    } finally {
      setSignOutPending(false);
    }
  };

  return (
    <div
      ref={navigationRef}
      className="site-header"
      // The open menu sheet hangs from the bar, so the bar stays full height and glass.
      data-glass={scrolled || mobileOpen}
      data-condensed={scrolled && !mobileOpen}
      role={mobileOpen ? "dialog" : "banner"}
      aria-modal={mobileOpen ? true : undefined}
      aria-label={mobileOpen ? "Site navigation" : undefined}
      onKeyDown={onNavigationKeyDown}
    >
      <nav className="container" aria-label="Main navigation">
        <Link to="/" className="logo" onClick={closeNavigation}>
          <SalsaSeguraLogo variant="full" size="lg" tone="brand" />
        </Link>

        <ul id="site-navigation" className={`nav-links ${mobileOpen ? "active" : ""}`}>
          {PRIMARY_LINKS.map(({ to, label }, index) => {
            const ordinal = String(index + 1).padStart(2, "0");
            if (to !== "/shop") {
              return (
                <li key={to}>
                  <NavLink to={to === "/calendar" ? calendarPath : to} onClick={closeNavigation}>
                    <span className="nav-links__num" aria-hidden="true">
                      {ordinal}
                    </span>
                    <span className="nav-links__label">{label}</span>
                    <Diamond
                      size={12}
                      fill="currentColor"
                      className="nav-links__marker"
                      aria-hidden="true"
                    />
                  </NavLink>
                </li>
              );
            }
            return (
              <li
                key={to}
                ref={shopRef}
                className="nav-links__shop"
                data-mobile-open={mobileShopOpen}
                onPointerEnter={(event) => handleShopPointer(event, true)}
                onPointerLeave={(event) => handleShopPointer(event, false)}
                onKeyDown={handleShopKeyDown}
              >
                <NavLink
                  ref={shopTriggerRef}
                  to={to}
                  aria-controls={mobileOpen ? undefined : "shop-menu"}
                  aria-expanded={mobileOpen ? undefined : shopOpen}
                  onClick={chooseShopDestination}
                >
                  <span className="nav-links__num" aria-hidden="true">
                    {ordinal}
                  </span>
                  <span className="nav-links__label">{label}</span>
                  <ChevronDown size={14} className="nav-links__chevron" aria-hidden="true" />
                  <Diamond
                    size={12}
                    fill="currentColor"
                    className="nav-links__marker"
                    aria-hidden="true"
                  />
                </NavLink>
                {mobileOpen && (
                  <button
                    type="button"
                    className="nav-links__shop-toggle"
                    aria-expanded={mobileShopOpen}
                    aria-controls="shop-menu"
                    aria-label="Shop collections"
                    onClick={() => setMobileShopOpen((open) => !open)}
                  >
                    <ChevronDown size={20} aria-hidden="true" />
                  </button>
                )}
                <HeaderShopMenu
                  shopOpen={shopOpen}
                  chooseShopDestination={chooseShopDestination}
                  cartCount={cartCount}
                  setCartOpen={setCartOpen}
                />
              </li>
            );
          })}
          <HeaderMobileCitySection
            closeNavigation={closeNavigation}
            user={user}
            eventCreateTo={eventCreateTo}
            isAdmin={isAdmin}
            dashboardLinks={dashboardLinks}
            profile={profile}
            identity={identity}
            handleSignOut={handleSignOut}
            signOutPending={signOutPending}
            mobileOpen={mobileOpen}
            signOutError={signOutError}
          />
        </ul>

        <MetroExplorer variant="compact" className="metro-explorer--end" />

        <div className="desktop-nav-actions">
          {user ? (
            <ButtonLink to={eventCreateTo} size="compact" onClick={closeNavigation}>
              {isAdmin ? "Add Event" : "Submit Event"}
            </ButtonLink>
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
        </div>

        {user && (
          <NotificationBell userId={user.id} open={bellOpen} onOpenChange={changeBellOpen} />
        )}

        {user && (
          <details ref={accountDisclosure} className="account-disclosure">
            <summary aria-label="Open account menu">
              <AccountAvatar
                avatarUrl={profile?.avatar_url}
                displayName={profile?.display_name}
                username={profile?.username}
                email={user.email}
              />
            </summary>
            <HeaderAccountMenu
              profile={profile}
              user={user}
              identity={identity}
              roleLabel={roleLabel}
              dashboardLinks={dashboardLinks}
              closeNavigation={closeNavigation}
              handleSignOut={handleSignOut}
              signOutPending={signOutPending}
              signOutError={signOutError}
            />
          </details>
        )}
        <button
          ref={menuButtonRef}
          type="button"
          className={`hamburger ${mobileOpen ? "active" : ""}`}
          onClick={() => {
            setBellOpen(false);
            setMobileOpen((open) => !open);
          }}
          aria-controls="site-navigation"
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
        >
          <span />
          <span />
          <span />
        </button>
      </nav>
    </div>
  );
}

export default Header;
