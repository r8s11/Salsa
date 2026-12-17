/** React Query key for one invite link's preview. */
export const ACCESS_INVITE_KEY = "access-invite";

/** What `public_entity_access_invite` returns; anon-visible fields only. */
export type InvitePreview = {
  state: "valid" | "redeemed" | "revoked" | "unavailable" | "invalid";
  kind?: "school" | "venue" | "instructor" | "dj" | "series";
  name?: string;
  slug?: string;
  city?: string | null;
  image_url?: string | null;
  role_promise?: "owner" | "editor";
  has_owner?: boolean;
};
