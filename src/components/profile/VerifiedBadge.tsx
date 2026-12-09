import { BadgeCheck } from "lucide-react";
import "./VerifiedBadge.css";

/**
 * Profile control, not accreditation: the owner was approved to manage the page.
 * The wording says so, because "Verified" implied a checked qualification.
 */
export default function VerifiedBadge() {
  return (
    <span className="pf-verified">
      <BadgeCheck size={12} aria-hidden="true" /> Claimed profile
    </span>
  );
}
