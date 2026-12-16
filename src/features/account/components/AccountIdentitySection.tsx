import type { User } from "@supabase/auth-js";
import ProfileAvatar from "../../../components/profile/ProfileAvatar";
import { initials } from "../../../shared/utils/initials";
import { memberSinceLabel } from "../model/account";
import ButtonLink from "../../../components/ui/ButtonLink";
import type { OwnProfile, ResolvedIdentity } from "../model/account";

export interface AccountIdentitySectionProps {
  profile: OwnProfile;
  identity: ResolvedIdentity;
  roleLabel: string;
  user: User | null;
}

export function AccountIdentitySection({
  profile,
  identity,
  roleLabel,
  user,
}: AccountIdentitySectionProps) {
  return (
    <section className="account-page__card account-page__identity">
      <ProfileAvatar
        className=""
        imgClassName="account-page__avatar"
        emptyClassName="account-page__avatar--initials"
        photoUrl={profile.avatar_url ?? undefined}
        initials={initials(identity.name)}
        alt=""
      />

      <div className="account-page__identity-body">
        <div className="account-page__identity-name-row">
          <span className="account-page__name">{identity.name}</span>
          <span className="account-page__role-badge">{roleLabel}</span>
        </div>

        {identity.usernameLine && (
          <span className="account-page__muted">{identity.usernameLine}</span>
        )}
        {identity.usernameMissing && (
          <span className="account-page__muted account-page__username-missing">
            Username not set
          </span>
        )}

        {user?.email && (
          <span className="account-page__muted">
            <span className="account-page__meta-label">Account email:</span> {user.email}
          </span>
        )}
        <span className="account-page__hint">Used for sign-in and account security.</span>

        <span className="account-page__muted">
          Member since {memberSinceLabel(profile.created_at)}
        </span>
      </div>

      <div className="account-page__identity-actions">
        <ButtonLink to="/profile" variant="primary">
          View Profile
        </ButtonLink>
      </div>
    </section>
  );
}
