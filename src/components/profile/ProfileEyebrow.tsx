import VerifiedBadge from "./VerifiedBadge";
import "./ProfileEyebrow.css";

/** "◆ DJ · New York City  ✓ Claimed profile" — control of the page, never a qualification. */
export default function ProfileEyebrow({ text, claimed }: { text: string; claimed?: boolean }) {
  return (
    <div className="pf-eyebrow">
      <span>◆ {text}</span>
      {claimed && <VerifiedBadge />}
    </div>
  );
}
