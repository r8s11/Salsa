import type { City } from "../../events/model/types";
import type { NotificationPrefs } from "../model/account";
export type FormState = {
  display_name: string;
  avatar_url: string;
  cover_url: string;
  bio: string;
  city: City | "";
  dance_styles: string[];
  instagram: string;
  website: string;
  public_profile: boolean;
  stats_public: boolean;
  notification_prefs: NotificationPrefs;
};

export interface ProfilePrivacySectionProps {
  form: FormState;
  patchForm: (patch: Partial<FormState>) => void;
}

export function ProfilePrivacySection({ form, patchForm }: ProfilePrivacySectionProps) {
  return (
    <section className="profile-edit-page__card" aria-labelledby="profile-edit-privacy-heading">
      <h2 id="profile-edit-privacy-heading" className="profile-edit-page__section-title">
        PRIVACY
      </h2>
      <p className="profile-edit-page__hint">
        A public profile can be opened by anyone with its address, including visitors who are not
        signed in. Activity numbers appear only on a public profile.
      </p>
      <div className="profile-edit-page__toggles">
        <div className="profile-edit-page__toggle-row">
          <span className="profile-edit-page__toggle-label">Make my profile public</span>
          <button
            type="button"
            className={
              form.public_profile
                ? "profile-edit-page__switch profile-edit-page__switch--on"
                : "profile-edit-page__switch"
            }
            role="switch"
            aria-checked={form.public_profile}
            aria-label="Make my profile public"
            onClick={() => patchForm({ public_profile: !form.public_profile })}
          >
            <span className="profile-edit-page__switch-knob" aria-hidden="true" />
          </button>
        </div>
        <div className="profile-edit-page__toggle-row">
          <span className="profile-edit-page__toggle-label">
            Show my activity numbers on my profile
          </span>
          <button
            type="button"
            className={
              form.stats_public
                ? "profile-edit-page__switch profile-edit-page__switch--on"
                : "profile-edit-page__switch"
            }
            role="switch"
            aria-checked={form.stats_public}
            aria-label="Show my activity numbers on my profile"
            onClick={() => patchForm({ stats_public: !form.stats_public })}
          >
            <span className="profile-edit-page__switch-knob" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
