import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Header from "../components/layout/public/Header";
import Footer from "../components/layout/public/Footer";
import MobileTabBar from "../components/layout/public/MobileTabBar";
import FloatingCityPill from "../components/layout/public/FloatingCityPill";
import SkipLink from "../shared/a11y/SkipLink";
import CartProvider from "../features/shopify/cart/CartProvider";
import CartDrawer from "../features/shopify/cart/CartDrawer";
import PublicMetroScope from "./PublicMetroScope";
import { generateWebSiteStructuredData, injectStructuredData } from "../utils/seo";

/**
 * First focusable element on every public page. The home page's job is the
 * event feed, so there it jumps past the header and hero straight to it;
 * elsewhere it jumps to the page's main content.
 */
function PublicSkipLink() {
  const { pathname } = useLocation();
  const onHome = pathname === "/";
  const targetId = onHome ? "events" : "main-content";

  return (
    <SkipLink targetId={targetId}>
      {onHome ? "Skip to events" : "Skip to content"}
    </SkipLink>
  );
}

function MainLayout() {
  useEffect(() => {
    const id = "website-data";
    const data = generateWebSiteStructuredData();
    injectStructuredData(data.replace(/</g, "\\u003c"), id);
    return () => document.getElementById(id)?.remove();
  }, []);

  return (
    <PublicMetroScope>
      <CartProvider>
        <PublicSkipLink />
        <div className="app-layout">
          <Header />
          <main id="main-content" className="page-content">
            <Outlet />
          </main>
          <Footer />
        </div>
        <FloatingCityPill />
        <MobileTabBar />
        <CartDrawer />
      </CartProvider>
    </PublicMetroScope>
  );
}

export default MainLayout;
