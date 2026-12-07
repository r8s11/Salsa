import { BadgeCheck } from "lucide-react";
import "./VerifiedBadge.css";

export default function VerifiedBadge() {
  return (
    <span className="pf-verified">
      <BadgeCheck size={12} aria-hidden="true" /> Verified
    </span>
  );
}
