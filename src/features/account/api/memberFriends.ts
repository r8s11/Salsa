import { supabase } from "../../../lib/supabase";

/**
 * Mutual member friend requests (session 34), keyed by the public username:
 * the server resolves the username to a public member and enforces the same
 * visibility rules as public_member_profile.
 */
export type MemberFriendStateName =
  | "none"
  | "outgoing_pending"
  | "incoming_pending"
  | "friends"
  | "declined_outgoing"
  | "declined_incoming";

export interface MemberFriendState {
  state: MemberFriendStateName;
  canFriend: boolean;
  isSelf: boolean;
}

export interface MemberFriendRequestRef {
  username: string;
  displayName: string | null;
  createdAt: string | null;
}

const STATE_NAMES: Record<string, true> = {
  none: true,
  outgoing_pending: true,
  incoming_pending: true,
  friends: true,
  declined_outgoing: true,
  declined_incoming: true,
};

/** Lenient parse: a malformed payload resolves to null (control stays hidden). */
export function parseMemberFriendState(payload: unknown): MemberFriendState | null {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  const row = payload as Record<string, unknown>;
  if (typeof row.state !== "string" || STATE_NAMES[row.state] !== true) return null;
  return {
    state: row.state as MemberFriendStateName,
    canFriend: row.can_friend === true,
    isSelf: row.is_self === true,
  };
}

export function parseMemberFriendRequests(payload: unknown): MemberFriendRequestRef[] {
  if (!Array.isArray(payload)) return [];
  const refs: MemberFriendRequestRef[] = [];
  for (const item of payload) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const row = item as Record<string, unknown>;
    if (typeof row.username !== "string" || row.username.trim() === "") continue;
    refs.push({
      username: row.username,
      displayName: typeof row.display_name === "string" && row.display_name.trim() !== "" ? row.display_name : null,
      createdAt: typeof row.created_at === "string" ? row.created_at : null,
    });
  }
  return refs;
}

export async function fetchMyMemberFriendState(username: string): Promise<MemberFriendState | null> {
  const { data, error } = await supabase.rpc("my_member_friend_state", { p_username: username });
  if (error) throw new Error(error.message);
  return parseMemberFriendState(data);
}

export async function requestMemberFriend(username: string): Promise<void> {
  const { error } = await supabase.rpc("member_friend_request", { p_username: username });
  if (error) throw new Error(error.message);
}

export async function respondMemberFriend(username: string, accept: boolean): Promise<void> {
  const { error } = await supabase.rpc("member_friend_respond", { p_username: username, p_accept: accept });
  if (error) throw new Error(error.message);
}

export async function removeMemberFriend(username: string): Promise<void> {
  const { error } = await supabase.rpc("member_friend_remove", { p_username: username });
  if (error) throw new Error(error.message);
}

export async function fetchMyMemberFriendRequests(): Promise<MemberFriendRequestRef[]> {
  const { data, error } = await supabase.rpc("my_member_friend_requests", {});
  if (error) throw new Error(error.message);
  return parseMemberFriendRequests(data);
}
