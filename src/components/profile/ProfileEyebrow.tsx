import VerifiedBadge from "./VerifiedBadge";
import "./ProfileEyebrow.css";

/** "◆ DJ · New York City  ✓ Claimed profile" — control of the page, never a qualification. */
export default function ProfileEyebrow({
  text,
  claimed,
  verifiedLabel,
}: {
  text: string;
  claimed?: boolean;
  verifiedLabel?: string;
}) {
  return (
    <div className="pf-eyebrow">
      <span>◆ {text}</span>
      {claimed && <VerifiedBadge label={verifiedLabel} />}
    </div>
  );
}
