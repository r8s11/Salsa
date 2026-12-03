import VerifiedBadge from "./VerifiedBadge";
import "./ProfileEyebrow.css";

/** "◆ DJ · New York City  ✓ Verified" */
export default function ProfileEyebrow({ text, verified }: { text: string; verified?: boolean }) {
  return (
    <div className="pf-eyebrow">
      <span>◆ {text}</span>
      {verified && <VerifiedBadge />}
    </div>
  );
}
