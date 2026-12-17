import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../../../lib/supabase";
import type { MembershipKind } from "../../../workspaces/model";

/** Listing kinds an access invite can name, as the RPCs accept them. */
export type AccessInviteKind = MembershipKind | "organizer";

/** The newest access invite for one listing, as the admin panel reads it. */
export type AccessInviteState = {
  id: string;
  entity_kind: AccessInviteKind;
  entity_id: string;
  state: "created" | "opened" | "redeemed" | "revoked";
  first_opened_at: string | null;
  opened_count: number;
  redeemed_at: string | null;
  redeemed_by_email: string | null;
  revoked_at: string | null;
  created_at: string;
  created_by_email: string | null;
};

export async function call<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export function useAdminAccessInvite(kind: AccessInviteKind, id: string | null) {
  return useQuery({
    queryKey: ["admin", "access-invite", kind, id],
    queryFn: () => call<AccessInviteState | null>("admin_entity_access_invite", { p_kind: kind, p_id: id }),
    enabled: id !== null,
  });
}

export function useAccessInviteActions(kind: AccessInviteKind, id: string) {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["admin", "access-invite", kind, id] });
  return {
    create: useMutation({
      mutationFn: () => call<{ id: string; token: string }>("admin_entity_access_invite_create", { p_kind: kind, p_id: id }),
      onSuccess: refresh,
    }),
    reset: useMutation({
      mutationFn: (inviteId: string) => call<{ id: string; token: string }>("admin_entity_access_invite_reset", { p_invite_id: inviteId }),
      onSuccess: refresh,
    }),
    revoke: useMutation({
      mutationFn: (inviteId: string) => call<void>("admin_entity_access_invite_revoke", { p_invite_id: inviteId }),
      onSuccess: refresh,
    }),
  };
}

export const ACCESS_INVITE_STATE_LABELS: Record<AccessInviteState["state"], string> = {
  created: "Not opened",
  opened: "Opened (link fetched)",
  redeemed: "Redeemed",
  revoked: "Revoked",
};

/** Local date and time of an invite timestamp, empty for a null one. */
export function inviteWhen(value: string | null): string {
  return value ? new Date(value).toLocaleString() : "";
}
