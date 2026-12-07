import ProfileAvatar from "../profile/ProfileAvatar";
import { resolveAvatarIdentity } from "../../features/account/model/account";
import type { OwnProfile } from "../../features/account/model/account";

interface AccountAvatarProps {
  avatarUrl?: string | null;
  displayName?: OwnProfile["display_name"];
  username?: OwnProfile["username"];
  email?: string | null;
}

/**
 * Compact circular avatar for the account menus: profile photo, or initials.
 * The photo/initials fallback is `ProfileAvatar`'s, so a broken URL degrades
 * the same way here as on every profile page.
 */
export default function AccountAvatar({
  avatarUrl,
  displayName = null,
  username = null,
  email,
}: AccountAvatarProps) {
  const { initials } = resolveAvatarIdentity({ display_name: displayName, username }, email);
  return (
    <ProfileAvatar
      className="account-avatar"
      emptyClassName="account-avatar--initials"
      photoUrl={avatarUrl}
      initials={initials}
      priority
    />
  );
}
