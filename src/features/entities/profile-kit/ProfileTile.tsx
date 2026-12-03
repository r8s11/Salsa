import { Link } from "react-router-dom";
import "./ProfileTile.css";

type Props = {
  href: string;
  name: string;
  /** Second line: "DJ", "School", "Salsa On2"... */
  meta: string;
  initials?: string;
  photoUrl?: string | null;
  /** "#3" above the art (Top 7). */
  rank?: number;
  /** circle for people, rounded for places (schools, venues). */
  shape?: "circle" | "rounded";
  /** feature: Top 7 tile (72px art, white initials). person: staff tile (76px art, gold initials). */
  variant?: "feature" | "person";
};

/** Linked card with round/rounded art, name and a meta line. Render inside TileGrid as <li>. */
export default function ProfileTile({ href, name, meta, initials, photoUrl, rank, shape = "circle", variant = "feature" }: Props) {
  const cls = ["pf-tile", `pf-tile--${variant}`].join(" ");
  const artCls = ["pf-tile__art", shape === "rounded" && "pf-tile__art--rounded"].filter(Boolean).join(" ");
  return (
    <Link to={href} className={cls}>
      {rank != null && <span className="pf-tile__rank">#{rank}</span>}
      <span className={artCls} aria-hidden="true">
        {photoUrl ? <img src={photoUrl} alt="" /> : <b>{initials}</b>}
      </span>
      <strong>{name}</strong>
      <span className="pf-muted pf-tile__meta">{meta}</span>
    </Link>
  );
}
