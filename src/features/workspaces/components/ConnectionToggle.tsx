import { useSetMemberConnection } from "../hooks/useMemberConnections";
import type { MemberConnectionKind } from "../model";

/**
 * Connect or disconnect one listing on the member's public page. The two
 * rules are deliberately stated apart: connecting changes what /u/:username
 * shows, disconnecting never changes access.
 */
export default function ConnectionToggle({ kind, id, connected }: {
  kind: MemberConnectionKind;
  id: string;
  connected: boolean;
}) {
  const { mutate, isPending, error } = useSetMemberConnection();
  const next = !connected;
  return (
    <span className="ws-connection">
      <button
        type="button"
        className="host-desk__row-action"
        aria-pressed={connected}
        disabled={isPending}
        aria-describedby={`ws-connection-rule-${kind}-${id}`}
        onClick={() => mutate({ kind, id, connected: next })}
      >
        {connected ? "Remove from my member page" : "Show on my member page"}
      </button>
      <span id={`ws-connection-rule-${kind}-${id}`} className="ws-connection__rule">
        {connected
          ? "Hidden from your member page. Your access to this listing does not change."
          : "Shown on your member page. Your workspace access is not affected."}
      </span>
      {error ? (
        <span role="alert" className="ws-connection__error">
          {error instanceof Error ? error.message : "Could not save. Try again."}
        </span>
      ) : null}
    </span>
  );
}
