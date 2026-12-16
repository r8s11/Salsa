import type { City } from "../../events/model/types";
export type UsernameStatus =
  | { state: "idle" }
  | { state: "checking" }
  | { state: "available" }
  | { state: "taken" }
  | { state: "invalid"; message: string };

export type FormState = {
  display_name: string;
  username: string;
  city: City | "";
  bio: string;
  avatar_file: File | null;
};

export interface OnboardingUsername {
  id: string;
  value: string;
  onChange: (value: string) => void;
  status: UsernameStatus;
  describedBy: string | undefined;
  statusText: string | null;
  statusId: string;
  statusClass:
    | "onboarding-page__username-status onboarding-page__username-status--available"
    | "onboarding-page__username-status onboarding-page__username-status--taken"
    | "onboarding-page__username-status onboarding-page__username-status--checking"
    | "onboarding-page__username-status";
}

export interface OnboardingUsernameFieldProps {
  username: OnboardingUsername;
}

export function OnboardingUsernameField({ username }: OnboardingUsernameFieldProps) {
  const {
    id: usernameId,
    value: usernameValue,
    onChange: handleUsernameChange,
    status: usernameStatus,
    describedBy: usernameDescribedBy,
    statusText: usernameStatusText,
    statusId: usernameStatusId,
    statusClass: usernameStatusClass,
  } = username;
  return (
    <div className="onboarding-page__field">
      <label htmlFor={usernameId} className="onboarding-page__label">
        Username <span aria-hidden="true">*</span>
      </label>
      <div className="onboarding-page__username-row">
        <div className="onboarding-page__username-input-wrap">
          <input
            id={usernameId}
            className="onboarding-page__input"
            type="text"
            required
            value={usernameValue}
            onChange={(e) => handleUsernameChange(e.target.value)}
            placeholder="DJSegura"
            maxLength={24}
            autoComplete="username"
            aria-invalid={
              usernameStatus.state === "taken" || usernameStatus.state === "invalid"
                ? true
                : undefined
            }
            aria-describedby={usernameDescribedBy}
          />
        </div>
        {usernameStatusText && (
          <span
            id={usernameStatusId}
            className={usernameStatusClass}
            role="status"
            aria-live="polite"
          >
            {usernameStatusText}
          </span>
        )}
      </div>
      <p className="onboarding-page__hint">
        3–24 characters. Letters, numbers, and underscores only.
      </p>
    </div>
  );
}
