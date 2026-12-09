import { BadgeCheck } from "lucide-react";
import "./VerifiedBadge.css";

/**
 * Profile control, not accreditation: the owner was approved to manage the page.
 * Callers choose wording that fits their surface; "Claimed profile" is the
 * default because it names the control instead of implying a qualification.
 */
export default function VerifiedBadge({ label = "Claimed profile" }: { label?: string }) {
  return (
    <span className="pf-verified">
      <BadgeCheck size={12} aria-hidden="true" /> {label}
    </span>
  );
}
