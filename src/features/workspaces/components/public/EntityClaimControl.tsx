import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../../../contexts/useAuth";
import { setAuthReturnDestination } from "../../../../lib/authReturnDestination";
import {
  useEntityHasOwner,
  useMyEntityClaims,
  useMyEntityMemberships,
} from "../../hooks/useMyEntityMemberships";
import type { ManagedKind } from "../../model";
import { EntityClaimDialog } from "./EntityClaimDialog";
import { ContextHelp } from "../../../help/ContextHelp";
import "./EntityClaimControl.css";

interface EntityClaimControlProps {
  kind: ManagedKind;
  entity: { id: string; name: string; slug: string };
}

export function EntityClaimControl({ kind, entity }: EntityClaimControlProps) {
  const { user } = useAuth();
  const location = useLocation();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const { data: memberships, isPending: membershipsPending } = useMyEntityMemberships();
  const { data: claims, isPending: claimsPending } = useMyEntityClaims();
  const { data: hasOwner, isPending: ownerPending } = useEntityHasOwner(kind, entity.id);

  // Wait for the owner lookup so an owned listing never flashes a claim prompt.
  if (ownerPending) return null;

  // 1. Signed out
  if (!user) {
    if (hasOwner) return null;
    const promptText =
      kind === "instructor" || kind === "dj" ? "Is this you?" : `Run this ${kind}?`;

    return (
      <div className="entity-claim-control" aria-label="Listing management">
        <p className="entity-claim-control__signed-out">
          <span className="entity-claim-control__prompt">{promptText}</span>{" "}
          <Link
            to="/signin"
            className="entity-claim-control__link"
            state={{ from: location.pathname }}
            onClick={() => {
              setAuthReturnDestination(location.pathname);
            }}
          >
            Sign in
          </Link>
        </p>
        <ContextHelp context={{ surface: "claim", kind, claim: "signed-out" }} />
      </div>
    );
  }

  // Wait for both lookups so a manager never sees a "claim" button flash first.
  if (membershipsPending || claimsPending) return null;

  // 2. Members reach the workspace from "Manage this listing" at the top of the page.
  if (memberships?.some((m) => m.kind === kind && m.id === entity.id)) return null;

  // 3 & 4. Signed in claims check
  const entityClaims =
    claims?.filter((c) => c.kind === kind && c.entity_id === entity.id) ?? [];
  const pendingClaim = entityClaims.find((c) => c.status === "pending");

  if (pendingClaim) {
    return (
      <div className="entity-claim-control" aria-label="Listing management">
        <p className="entity-claim-control__status">
          Your claim is waiting for review.
        </p>
        <Link to="/account/claims" className="entity-claim-control__link">See all your claims</Link>
        <ContextHelp context={{ surface: "claim", kind, claim: "pending" }} />
      </div>
    );
  }

  // One owner per listing: once a claim is approved, nobody else can claim it.
  if (hasOwner) return null;

  const rejectedClaim = entityClaims.find((c) => c.status === "rejected");
  const claimButtonLabel = `Claim this ${kind === "instructor" || kind === "dj" ? "profile" : kind}`;

  return (
    <div className="entity-claim-control" aria-label="Listing management">
      {rejectedClaim ? (
        <div className="entity-claim-control__rejected">
          <p className="entity-claim-control__rejected-title">
            Your previous claim was rejected.
          </p>
          {rejectedClaim.review_note && (
            <p className="entity-claim-control__review-note">
              Note: {rejectedClaim.review_note}
            </p>
          )}
          <button
            type="button"
            className="ui-button ui-button--secondary entity-claim-control__claim-btn"
            onClick={() => setIsDialogOpen(true)}
          >
            {claimButtonLabel}
          </button>
          <Link to="/account/claims" className="entity-claim-control__link">See all your claims</Link>
        </div>
      ) : (
        <button
          type="button"
          className="ui-button ui-button--secondary entity-claim-control__claim-btn"
          onClick={() => setIsDialogOpen(true)}
        >
          {claimButtonLabel}
        </button>
      )}
      {rejectedClaim && <ContextHelp context={{ surface: "claim", kind, claim: "rejected" }} />}

      <EntityClaimDialog
        kind={kind}
        entity={entity}
        isOpen={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
      />
    </div>
  );
}
