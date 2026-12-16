import Button from "../../../components/ui/Button";
import type { JSX } from "react";
import { removeMemberFriend, respondMemberFriend, requestMemberFriend } from "../api/memberFriends";
import type { MemberFriendState } from "../api/memberFriends";

export interface MemberFriendControlViewProps {
  state: MemberFriendState;
  busy: boolean;
  name: string;
  act: (run: () => Promise<void>, success: string) => Promise<void>;
  username: string;
  live: JSX.Element;
}

export function MemberFriendControlView({
  state,
  busy,
  name,
  act,
  username,
  live,
}: MemberFriendControlViewProps) {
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
            onClick={() =>
              void act(() => removeMemberFriend(username), `Removed ${name} from your friends.`)
            }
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
            onClick={() =>
              void act(() => removeMemberFriend(username), "Friend request withdrawn.")
            }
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
            onClick={() =>
              void act(
                () => respondMemberFriend(username, true),
                `You're now friends with ${name}.`
              )
            }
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
          onClick={() =>
            void act(() => requestMemberFriend(username), `Friend request sent to ${name}.`)
          }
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
