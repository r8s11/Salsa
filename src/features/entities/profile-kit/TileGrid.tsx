import type { ReactNode } from "react";
import "./TileGrid.css";

/** Responsive grid of ProfileTile items. Children should be <li> elements. */
export default function TileGrid({ children, twoOnMobile = false }: { children: ReactNode; twoOnMobile?: boolean }) {
  return <ul className={`pf-tiles${twoOnMobile ? " pf-tiles--mobile-2" : ""}`}>{children}</ul>;
}
