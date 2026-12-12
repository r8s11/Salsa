import { useState } from "react";
import { Link } from "react-router-dom";
import type { ProfileMedia } from "../../model";
import { SafeImage } from "@/components/profile/sections/sectionTypes";
import "./ProfileMediaStrip.css";


function Tile({ item, onFail }: { item: ProfileMedia; onFail: () => void }) {
  const img = <SafeImage src={item.src} alt={item.alt} decoding="async" onFail={onFail} />;
  // The caption is the image's own meaningful text (the night and its date),
  // visible to people and readable by image search; never a file name.
  const caption = <span className="profile-media__caption">{item.alt}</span>;
  return item.to
    ? <Link className="profile-media__tile" to={item.to}>{img}{caption}</Link>
    : <span className="profile-media__tile">{img}{caption}</span>;
}

/** A row of photo tiles under a profile hero; scrolls sideways on a phone. */
export function ProfileMediaStrip({ items, label }: { items: ProfileMedia[]; label: string }) {
  const [failed, setFailed] = useState<Set<string>>(() => new Set());
  const shown = items.filter((item) => !failed.has(item.src));
  if (shown.length === 0) return null;
  return (
    <ul className="profile-media" aria-label={label}>
      {shown.map((item) => (
        <li key={item.src}>
          <Tile item={item} onFail={() => setFailed((prev) => new Set(prev).add(item.src))} />
        </li>
      ))}
    </ul>
  );
}
