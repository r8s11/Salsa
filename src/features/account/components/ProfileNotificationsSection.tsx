import { NOTIFICATION_PREFS, notificationPrefEnabled } from "../model/account";
import type { FormState } from "./ProfilePrivacySection";

export interface ProfileNotificationsSectionProps {
  notificationsHelpId: string;
  form: FormState;
  toggleNotification: (
    key:
      | "weekly_digest"
      | "email_dj_followers"
      | "email_dj_comments"
      | "instructor_announcements"
      | "instructor_workshops"
      | "instructor_availability"
      | "instructor_affiliation"
      | "lesson_reminders"
  ) => void;
}

export function ProfileNotificationsSection({
  notificationsHelpId,
  form,
  toggleNotification,
}: ProfileNotificationsSectionProps) {
  return (
    <section
      className="profile-edit-page__card"
      aria-labelledby="profile-edit-notifications-heading"
    >
      <h2 id="profile-edit-notifications-heading" className="profile-edit-page__section-title">
        NOTIFICATIONS
      </h2>
      <p id={notificationsHelpId} className="profile-edit-page__hint">
        Optional emails are off until you turn them on, and every one carries a one-click
        unsubscribe link. Instructor and lesson updates go only about instructors you follow or
        lessons you booked. DJ page emails go only to the page's verified owner. Emails about an
        event you submit always go to the address on that submission, and account, security and
        inquiry emails are always sent.
      </p>
      <div className="profile-edit-page__toggles">
        {NOTIFICATION_PREFS.map((pref) => {
          const on = notificationPrefEnabled(form.notification_prefs, pref.key);
          return (
            <div key={pref.key} className="profile-edit-page__toggle-row">
              <span className="profile-edit-page__toggle-label">{pref.label}</span>
              <button
                type="button"
                className={
                  on
                    ? "profile-edit-page__switch profile-edit-page__switch--on"
                    : "profile-edit-page__switch"
                }
                role="switch"
                aria-checked={on}
                aria-label={pref.label}
                aria-describedby={notificationsHelpId}
                onClick={() => toggleNotification(pref.key)}
              >
                <span className="profile-edit-page__switch-knob" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
