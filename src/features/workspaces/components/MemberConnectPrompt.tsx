import { Link } from "react-router-dom";
import { useMyMemberConnections, useSetMemberConnection } from "../hooks/useMemberConnections";
import { connectionFor, type MemberConnectionKind } from "../model";
import "./MemberConnectPrompt.css";

/**
 * One question after a listing is created: show it on the member page?
 * Creation never waits on this answer, and "Not now" only dismisses: the
 * same toggle stays on Mi Salsa for as long as the member manages it.
 */
export default function MemberConnectPrompt({
  kind,
  id,
  name,
  onDismiss,
}: {
  kind: MemberConnectionKind;
  id: string;
  name: string;
  onDismiss: () => void;
}) {
  // A missing or null payload means no connections yet, never a crash.
  const { data: list, isLoading } = useMyMemberConnections();
  const connections = list ?? [];
  const { mutate, isPending, error } = useSetMemberConnection();
  const connected = connectionFor(connections, kind, id);

  return (
    <div className="member-connect-prompt" role="region" aria-labelledby="member-connect-prompt-title">
      <p id="member-connect-prompt-title" className="member-connect-prompt__title">
        Show {name || "this listing"} on your member page?
      </p>
      <p className="member-connect-prompt__rule">
        Your member page lists the listings you choose to show. Your access to this listing is the
        same either way.
      </p>
      {connected ? (
        <p className="member-connect-prompt__done" role="status">
          Shown on your member page.{" "}
          <Link to="/host">Manage it in Mi Salsa</Link>
        </p>
      ) : (
        <div className="member-connect-prompt__actions">
          <button
            type="button"
            className="host-desk__row-action host-desk__row-action--primary"
            disabled={isPending || isLoading}
            onClick={() => mutate({ kind, id, connected: true })}
          >
            {isPending ? "Adding…" : "Yes, show it"}
          </button>
          <button type="button" className="host-desk__row-action" onClick={onDismiss}>
            Not now
          </button>
        </div>
      )}
      {error ? (
        <p role="alert" className="member-connect-prompt__error">
          {error instanceof Error ? error.message : "Could not save. Try again."}
        </p>
      ) : null}
    </div>
  );
}
