import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Button from "../components/ui/Button";
import ButtonLink from "../components/ui/ButtonLink";
import { useAuth } from "../contexts/useAuth";
import {
  fetchMyMemberFriendRequests,
  fetchMyMemberFriendState,
  removeMemberFriend,
  requestMemberFriend,
  respondMemberFriend,
} from "../features/account/api/memberFriends";
import "./MemberFriendControl.css";

/**
 * Friend actions on a public member page (/u/:username), session 34 minimal
 * v1: add / withdraw / accept / decline / remove, plus the signed-in member's
 * own incoming requests when viewing their own page. Signed out, the control
 * is a sign-in link; a malformed or failed state fetch renders nothing
 * loadable beyond a retry, never a wrong action.
 */
export default function MemberFriendControl({ username, name }: { username: string; name: string }) {
  const { user, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);

  const stateQuery = useQuery({
    queryKey: ["member-friend-state", username],
    queryFn: () => fetchMyMemberFriendState(username),
    enabled: !authLoading && user !== null,
    retry: false,
  });
  const state = stateQuery.data ?? null;
  const requestsQuery = useQuery({
    queryKey: ["member-friend-requests"],
    queryFn: fetchMyMemberFriendRequests,
    enabled: state?.isSelf === true,
    retry: false,
  });

  const act = async (run: () => Promise<void>, success: string) => {
    setBusy(true);
    setActionError(null);
    try {
      await run();
      setMessage(success);
      await queryClient.invalidateQueries({ queryKey: ["member-friend-state", username] });
      await queryClient.invalidateQueries({ queryKey: ["member-friend-requests"] });
      statusRef.current?.focus();
    } catch {
      setActionError("That didn't work. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  if (authLoading) return null;

  const live = (
    <>
      {message && (
        <p ref={statusRef} tabIndex={-1} className="member-friend-control__status" role="status">
          {message}
        </p>
      )}
      {actionError && (
        <p className="member-friend-control__error" role="alert">
          {actionError}
        </p>
      )}
    </>
  );

  if (!user) {
    return (
      <div className="member-friend-control">
        <ButtonLink to="/signin" variant="secondary" aria-label={`Sign in to add ${name} as a friend`}>
          Add friend
        </ButtonLink>
      </div>
    );
  }

  if (stateQuery.isPending) return null;
  if (stateQuery.isError) {
    return (
      <div className="member-friend-control">
        <p className="member-friend-control__error" role="alert">
          Couldn't load friend status.{" "}
          <button type="button" className="member-friend-control__retry" onClick={() => void stateQuery.refetch()}>
            Retry
          </button>
        </p>
      </div>
    );
  }
  if (!state) return null;

  if (state.isSelf) {
    const requests = requestsQuery.data ?? [];
    if (requests.length === 0) return live;
    return (
      <section className="member-friend-control" aria-labelledby="member-friend-requests-title">
        <h2 id="member-friend-requests-title" className="member-friend-control__title">
          Friend requests
        </h2>
        <ul className="member-friend-control__list">
          {requests.map((ref) => (
            <li key={ref.username} className="member-friend-control__item">
              <span>
                {ref.displayName ?? ref.username} <span className="member-friend-control__handle">@{ref.username}</span>
              </span>
              <span className="member-friend-control__actions">
                <Button
                  size="compact"
                  disabled={busy}
                  aria-label={`Accept friend request from ${ref.displayName ?? ref.username}`}
                  onClick={() => void act(() => respondMemberFriend(ref.username, true), `You're now friends with ${ref.displayName ?? ref.username}.`)}
                >
                  Accept
                </Button>
                <Button
                  size="compact"
                  variant="secondary"
                  disabled={busy}
                  aria-label={`Decline friend request from ${ref.displayName ?? ref.username}`}
                  onClick={() => void act(() => respondMemberFriend(ref.username, false), `Declined the friend request from ${ref.displayName ?? ref.username}.`)}
                >
                  Decline
                </Button>
              </span>
            </li>
          ))}
        </ul>
        {live}
      </section>
    );
  }

  if (!state.canFriend && state.state === "none") return null;

  return (
    <div className="member-friend-control">
      {state.state === "friends" && (
        <>
          <span className="member-friend-control__badge">Friends</span>
          <Button
            variant="secondary"
            size="compact"
            disabled={busy}
            aria-label={`Remove ${name} from friends`}
            onClick={() => void act(() => removeMemberFriend(username), `Removed ${name} from your friends.`)}
          >
            Remove friend
          </Button>
        </>
      )}
      {state.state === "outgoing_pending" && (
        <>
          <span className="member-friend-control__badge">Request sent</span>
          <Button
            variant="secondary"
            size="compact"
            disabled={busy}
            aria-label={`Withdraw friend request to ${name}`}
            onClick={() => void act(() => removeMemberFriend(username), "Friend request withdrawn.")}
          >
            Withdraw
          </Button>
        </>
      )}
      {state.state === "incoming_pending" && (
        <>
          <Button
            size="compact"
            disabled={busy}
            aria-label={`Accept friend request from ${name}`}
            onClick={() => void act(() => respondMemberFriend(username, true), `You're now friends with ${name}.`)}
          >
            Accept friend
          </Button>
          <Button
            variant="secondary"
            size="compact"
            disabled={busy}
            aria-label={`Decline friend request from ${name}`}
            onClick={() => void act(() => respondMemberFriend(username, false), "Declined.")}
          >
            Decline
          </Button>
        </>
      )}
      {(state.state === "none" || state.state === "declined_outgoing") && state.canFriend && (
        <Button
          variant="secondary"
          size="compact"
          disabled={busy}
          aria-label={`Add ${name} as a friend`}
          onClick={() => void act(() => requestMemberFriend(username), `Friend request sent to ${name}.`)}
        >
          Add friend
        </Button>
      )}
      {state.state === "declined_incoming" && (
        <span className="member-friend-control__badge">Request declined</span>
      )}
      {live}
    </div>
  );
}
