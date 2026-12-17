import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ContextHelp } from "../../features/help/ContextHelp";
import { ArrowLeft, Camera } from "lucide-react";
import { useAuth } from "../../contexts/useAuth";
import { useOwnProfile } from "../../features/account/hooks/useOwnProfile";
import { useUpdateOwnProfile } from "../../features/account/hooks/useUpdateOwnProfile";
import { useChangeUsername } from "../../features/account/hooks/useChangeUsername";
import { useProfileMedia } from "../../features/account/hooks/useProfileMedia";
import {
  BIO_MAX_LENGTH,
  resolveIdentity,
  isDisplayablePhotoUrl,
  notificationPrefEnabled,
  NOTIFICATION_PREFS,
  SAFE_NAME_FALLBACK,
  type NotificationPrefKey,
  type OwnProfile,
} from "../../features/account/model/account";
import { DANCE_STYLES } from "../../features/admin/model/eventsQuery";
import { initials as sharedInitials } from "../../shared/utils/initials";
import { useMetros } from "../../features/metros/hooks/useMetros";
import type { City } from "../../features/events/model/types";
import "./ProfileEditPage.css";
import PageSkeleton from "../../components/account/PageSkeleton";
import UsernameEditor from "../../features/account/components/UsernameEditor";
import { PhotoPicker } from "../../features/account/components/PhotoPicker";
import {
  ProfilePrivacySection,
  type FormState,
} from "../../features/account/components/ProfilePrivacySection";
import { ProfileNotificationsSection } from "../../features/account/components/ProfileNotificationsSection";

type SavedNotice = { kind: "success"; message: string };

// The editor unlocks itself only when the loaded profile carries a
// `username_version`, which proves the DB01 migration reached this database.
// Without it `usernameVersion` is undefined and UsernameEditor stays locked.

function formStateFromProfile(profile: OwnProfile): FormState {
  return {
    display_name: profile.display_name ?? "",
    avatar_url: profile.avatar_url ?? "",
    cover_url: profile.cover_url ?? "",
    bio: profile.bio ?? "",
    city: profile.city ?? "",
    dance_styles: [...(profile.dance_styles ?? [])],
    instagram: instagramHandle(profile.instagram ?? ""),
    website: profile.website ?? "",
    public_profile: profile.public_profile,
    stats_public: profile.stats_public,
    notification_prefs: { ...(profile.notification_prefs ?? {}) },
  };
}

/**
 * The database stores links only as http(s) (profiles_instagram_http /
 * profiles_website_http / profiles_cover_url_http), so the editor rejects
 * anything else before the round-trip rather than surfacing a raw
 * constraint violation.
 */
function instagramHandle(value: string): string {
  return value
    .trim()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
    .replace(/^@/, "");
}

function instagramUrl(handle: string): string {
  return handle ? "https://instagram.com/" + handle : "";
}

function instagramLinkError(value: string): string | null {
  const handle = instagramHandle(value);
  if (handle.length === 0) return null;
  if (/\s/.test(handle)) return "No spaces allowed";
  if (handle.includes("/")) return "No slashes allowed";
  return null;
}

function linkError(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  return /^https?:\/\//i.test(trimmed) ? null : "Use a full link starting with https://";
}

export default function ProfileEditPage() {
  const { metros } = useMetros();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { profile, isLoading, error, refetch } = useOwnProfile(user?.id);
  const { update, isSaving, error: saveError } = useUpdateOwnProfile(user?.id);
  const changeUsername = useChangeUsername(user?.id);
  const media = useProfileMedia(user?.id);

  const displayNameId = useId();
  const displayNameErrorId = useId();
  const bioId = useId();
  const bioHintId = useId();
  const cityId = useId();
  const instagramId = useId();
  const instagramErrorId = useId();
  const websiteId = useId();
  const websiteErrorId = useId();
  const notificationsHelpId = useId();

  const [form, setForm] = useState<FormState | null>(null);
  const formSourceRef = useRef("");
  const [saved, setSaved] = useState<SavedNotice | null>(null);
  // The exact URL whose <img> raised onError. Comparing against the current
  // value means replacing the URL automatically re-attempts the load.
  const [failedPreviewUrl, setFailedPreviewUrl] = useState<string | null>(null);
  const [failedCoverPreviewUrl, setFailedCoverPreviewUrl] = useState<string | null>(null);
  const [searchParams] = useSearchParams();
  const focusTarget = searchParams.get("focus");

  // /profile puts "Change photo" and "Change cover" on the artwork itself and
  // links here with ?focus=. Landing on the matching section — rather than at
  // the top of a long form — is what makes those controls feel direct.
  const formReady = form !== null;
  useEffect(() => {
    if (!formReady || (focusTarget !== "photo" && focusTarget !== "cover")) return;
    const field = document.getElementById(
      focusTarget === "cover" ? "profile-edit-cover" : "profile-edit-avatar"
    );
    if (!field) return;
    field.focus({ preventScroll: true });
    // Inherit html's scroll-behavior so reduced-motion users jump instantly.
    field.scrollIntoView({ block: "center" });
  }, [focusTarget, formReady]);

  useEffect(() => {
    if (profile) {
      const nextForm = formStateFromProfile(profile);
      const source = JSON.stringify([profile.id, nextForm]);
      if (formSourceRef.current === source) return;
      formSourceRef.current = source;
      setForm(nextForm);
    }
  }, [profile]);

  const identity = profile ? resolveIdentity(profile) : null;
  const initials = identity ? sharedInitials(identity.name) : "·";
  const currentUsername = profile?.username ?? null;
  // Mirrors public.public_member_profile: the address resolves only for a
  // public profile of an onboarded account in good standing.
  const profileAddressResolves =
    currentUsername !== null &&
    profile?.public_profile === true &&
    profile.status === "active" &&
    profile.onboarding_completed_at !== null;

  const trimmedAvatarUrl = form?.avatar_url.trim() ?? "";
  const trimmedCoverUrl = form?.cover_url.trim() ?? "";
  const displayNameBlank = form !== null && form.display_name.trim().length === 0;
  // Preview only what the save path would also accept, and only if this exact
  // URL has not already failed to load.
  const showPreview =
    isDisplayablePhotoUrl(trimmedAvatarUrl) && failedPreviewUrl !== trimmedAvatarUrl;
  const showCoverPreview =
    isDisplayablePhotoUrl(trimmedCoverUrl) && failedCoverPreviewUrl !== trimmedCoverUrl;

  const instagramError = form ? instagramLinkError(form.instagram) : null;
  const websiteError = form ? linkError(form.website) : null;

  const notificationPrefsChanged = Boolean(
    form &&
    profile &&
    NOTIFICATION_PREFS.some(
      (pref) =>
        notificationPrefEnabled(form.notification_prefs, pref.key) !==
        notificationPrefEnabled(profile.notification_prefs, pref.key)
    )
  );

  const dirty =
    form !== null &&
    profile !== null &&
    (form.display_name !== (profile.display_name ?? "") ||
      form.avatar_url !== (profile.avatar_url ?? "") ||
      form.cover_url !== (profile.cover_url ?? "") ||
      form.bio !== (profile.bio ?? "") ||
      form.city !== (profile.city ?? "") ||
      form.instagram !== instagramHandle(profile.instagram ?? "") ||
      form.website !== (profile.website ?? "") ||
      form.public_profile !== profile.public_profile ||
      form.stats_public !== profile.stats_public ||
      form.dance_styles.length !== (profile.dance_styles ?? []).length ||
      form.dance_styles.some((style) => !(profile.dance_styles ?? []).includes(style)) ||
      notificationPrefsChanged);

  const canSave =
    !isSaving &&
    !media.avatar.isBusy &&
    !media.cover.isBusy &&
    form !== null &&
    profile !== null &&
    dirty &&
    form.display_name.trim().length > 0 &&
    !instagramError &&
    !websiteError;

  const patchForm = (patch: Partial<FormState>) => {
    setForm((current) => (current ? { ...current, ...patch } : current));
    setSaved(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form || !profile || !canSave) return;
    setSaved(null);

    const trimmedDisplayName = form.display_name.trim();
    const orNull = (value: string) => {
      const trimmed = value.trim();
      return trimmed.length > 0 ? trimmed : null;
    };

    try {
      await update({
        display_name: trimmedDisplayName.length > 0 ? trimmedDisplayName : null,
        avatar_url: orNull(form.avatar_url),
        cover_url: orNull(form.cover_url),
        bio: orNull(form.bio),
        city: form.city === "" ? null : form.city,
        dance_styles: form.dance_styles,
        instagram: form.instagram.trim()
          ? form.instagram.trim().startsWith("https://")
            ? form.instagram.trim()
            : instagramUrl(form.instagram.trim())
          : null,
        website: orNull(form.website),
        public_profile: form.public_profile,
        stats_public: form.stats_public,
        ...(notificationPrefsChanged ? { notification_prefs: form.notification_prefs } : {}),
      });
      setSaved({ kind: "success", message: "Saved. Your profile is up to date." });
    } catch {
      // The mutation surfaces the raw Supabase message via `saveError`; we
      // intentionally do not duplicate it as a thrown message.
    }
  };

  const handleCancel = () => {
    navigate("/profile");
  };

  // Media uploads save ONLY their own column straight to the profile row
  // (never the rest of the form) and then sync the local form value so the
  // editor does not go dirty with a stale URL.
  const toggleStyle = (value: string) => {
    if (!form) return;
    const next = form.dance_styles.includes(value)
      ? form.dance_styles.filter((style) => style !== value)
      : [...form.dance_styles, value];
    patchForm({ dance_styles: next });
  };

  const toggleNotification = (key: NotificationPrefKey) => {
    if (!form) return;
    patchForm({
      notification_prefs: {
        ...form.notification_prefs,
        [key]: !notificationPrefEnabled(form.notification_prefs, key),
      },
    });
  };

  return (
    // MainLayout owns the page's single <main> landmark; this section must
    // not introduce a second one.
    <div className="profile-edit-page">
      <div className="profile-edit-page__intro">
        <Link to="/profile" className="profile-edit-page__back">
          <ArrowLeft size={16} aria-hidden="true" />
          Back to my profile
        </Link>
        <h1 className="profile-edit-page__h1">Edit profile</h1>
        <p className="profile-edit-page__lede">Update how you appear across SalsaSegura.</p>
      </div>
      <ContextHelp context={{ surface: "profile" }} />

      {isLoading && (
        <PageSkeleton
          statusMessage="Loading your profile…"
          className="profile-edit-page__card profile-edit-page__skeleton"
          visuallyHiddenClassName="profile-edit-page__visually-hidden"
          avatarClassName="profile-edit-page__skel profile-edit-page__skel--avatar"
          linesClassName="profile-edit-page__skel-lines"
          lineClassName="profile-edit-page__skel profile-edit-page__skel--line"
          shortLineClassName="profile-edit-page__skel profile-edit-page__skel--line profile-edit-page__skel--short"
          lineCount={2}
        />
      )}

      {!isLoading && error && (
        <div className="profile-edit-page__card profile-edit-page__error" role="alert">
          <p>We couldn't load your profile.</p>
          <button
            type="button"
            className="profile-edit-page__btn profile-edit-page__btn--outline"
            onClick={() => refetch()}
          >
            Try Again
          </button>
        </div>
      )}

      {!isLoading && !error && profile && form && (
        <form className="profile-edit-page__form" onSubmit={handleSubmit} noValidate>
          {saved && (
            <p className="profile-edit-page__notice" role="status">
              {saved.message}
            </p>
          )}

          {/* Photos first, composed the way /profile renders them, so the
              cover and the avatar are judged against each other while you
              change them. */}
          <section
            className="profile-edit-page__card profile-edit-page__photos"
            aria-labelledby="profile-edit-photos-heading"
          >
            <h2 id="profile-edit-photos-heading" className="profile-edit-page__section-title">
              PHOTOS
            </h2>

            <div className="profile-edit-page__stage">
              <div className="profile-edit-page__cover-stage">
                {showCoverPreview ? (
                  <img
                    className="profile-edit-page__cover-preview"
                    src={trimmedCoverUrl}
                    alt=""
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={() => setFailedCoverPreviewUrl(trimmedCoverUrl)}
                  />
                ) : (
                  <span className="profile-edit-page__cover-empty">
                    {trimmedCoverUrl.length > 0
                      ? "That cover image didn't load"
                      : "No cover photo yet"}
                  </span>
                )}
                <span className="profile-edit-page__cover-scrim" aria-hidden="true" />
              </div>

              <div className="profile-edit-page__stage-avatar">
                {showPreview ? (
                  <img
                    className="profile-edit-page__avatar"
                    src={trimmedAvatarUrl}
                    alt=""
                    width={148}
                    height={148}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={() => setFailedPreviewUrl(trimmedAvatarUrl)}
                  />
                ) : (
                  <span
                    className="profile-edit-page__avatar profile-edit-page__avatar--initials"
                    aria-hidden="true"
                  >
                    <Camera size={22} />
                    <span className="profile-edit-page__avatar-initials">{initials}</span>
                  </span>
                )}
                <PhotoPicker
                  label="Profile photo"
                  inputId="profile-edit-avatar"
                  hint="Shown as a circle on your profile. Drag the photo to frame your face."
                  shape="square"
                  slot="avatar"
                  ownerId={user?.id ?? ""}
                  value={failedPreviewUrl === trimmedAvatarUrl ? "" : trimmedAvatarUrl}
                  save={async (blob) => {
                    const url = await media.avatar.upload(blob);
                    setFailedPreviewUrl(null);
                    patchForm({ avatar_url: url });
                  }}
                  error={media.avatar.error ?? undefined}
                  disabled={media.avatar.isBusy || profile === null}
                />
              </div>
            </div>

            <div className="profile-edit-page__photo-fields">
              <div className="profile-edit-page__field">
                <PhotoPicker
                  label="Cover photo"
                  inputId="profile-edit-cover"
                  hint="The wide banner at the top of your profile. Drag it to choose what stays in view."
                  shape="banner"
                  slot="cover"
                  ownerId={user?.id ?? ""}
                  value={failedCoverPreviewUrl === trimmedCoverUrl ? "" : trimmedCoverUrl}
                  save={async (blob) => {
                    const url = await media.cover.upload(blob);
                    setFailedCoverPreviewUrl(null);
                    patchForm({ cover_url: url });
                  }}
                  error={media.cover.error ?? undefined}
                  disabled={media.cover.isBusy || profile === null}
                />
              </div>
            </div>
          </section>

          <section
            className="profile-edit-page__card profile-edit-page__identity"
            aria-labelledby="profile-edit-identity-heading"
          >
            <h2 id="profile-edit-identity-heading" className="profile-edit-page__section-title">
              NAME
            </h2>

            <div className="profile-edit-page__identity-fields">
              <div className="profile-edit-page__field">
                <label htmlFor={displayNameId} className="profile-edit-page__label">
                  Display Name <span aria-hidden="true">*</span>
                </label>
                <input
                  id={displayNameId}
                  className="profile-edit-page__input"
                  type="text"
                  required
                  value={form.display_name}
                  onChange={(event) => patchForm({ display_name: event.target.value })}
                  placeholder={SAFE_NAME_FALLBACK}
                  maxLength={80}
                  aria-invalid={displayNameBlank ? true : undefined}
                  aria-describedby={displayNameBlank ? displayNameErrorId : undefined}
                />
                {displayNameBlank && (
                  <p id={displayNameErrorId} className="profile-edit-page__error" role="alert">
                    A display name is required.
                  </p>
                )}
              </div>

              <UsernameEditor
                currentUsername={currentUsername}
                usernameVersion={profile.username_version}
                publicProfile={profile.public_profile}
                profileAddressResolves={profileAddressResolves}
                onSave={changeUsername}
              />
            </div>
          </section>

          <section className="profile-edit-page__card" aria-labelledby="profile-edit-about-heading">
            <h2 id="profile-edit-about-heading" className="profile-edit-page__section-title">
              ABOUT YOU
            </h2>

            <div className="profile-edit-page__field">
              <label htmlFor={bioId} className="profile-edit-page__label">
                Bio
              </label>
              <textarea
                id={bioId}
                className="profile-edit-page__textarea"
                rows={4}
                value={form.bio}
                maxLength={BIO_MAX_LENGTH}
                onChange={(event) => patchForm({ bio: event.target.value })}
                placeholder="A couple of lines about how you dance and where you're usually found."
                aria-describedby={bioHintId}
              />
              <p id={bioHintId} className="profile-edit-page__hint">
                {form.bio.length} / {BIO_MAX_LENGTH} characters
              </p>
            </div>

            <div className="profile-edit-page__field">
              <label htmlFor={cityId} className="profile-edit-page__label">
                City
              </label>
              <select
                id={cityId}
                className="profile-edit-page__input profile-edit-page__select"
                value={form.city}
                onChange={(event) => patchForm({ city: event.target.value as City | "" })}
              >
                <option value="">No city set</option>
                {metros.map((metro) => (
                  <option key={metro.slug} value={metro.slug}>
                    {metro.name}
                  </option>
                ))}
              </select>
            </div>

            <fieldset className="profile-edit-page__fieldset">
              <legend className="profile-edit-page__label">Dance styles</legend>
              <div className="profile-edit-page__chips">
                {DANCE_STYLES.map((style) => {
                  const selected = form.dance_styles.includes(style.value);
                  return (
                    <button
                      key={style.value}
                      type="button"
                      className={
                        selected
                          ? "profile-edit-page__chip profile-edit-page__chip--on"
                          : "profile-edit-page__chip"
                      }
                      aria-pressed={selected}
                      onClick={() => toggleStyle(style.value)}
                    >
                      {style.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </section>

          <section className="profile-edit-page__card" aria-labelledby="profile-edit-links-heading">
            <h2 id="profile-edit-links-heading" className="profile-edit-page__section-title">
              SOCIAL LINKS
            </h2>

            <div className="profile-edit-page__field">
              <label htmlFor={instagramId} className="profile-edit-page__label">
                Instagram
              </label>
              <input
                id={instagramId}
                className="profile-edit-page__input"
                type="text"
                value={form.instagram}
                onChange={(event) => patchForm({ instagram: event.target.value })}
                placeholder="@username"
                aria-invalid={instagramError ? true : undefined}
                aria-describedby={instagramError ? instagramErrorId : undefined}
              />
              {instagramError && (
                <p id={instagramErrorId} className="profile-edit-page__error" role="alert">
                  {instagramError}
                </p>
              )}
            </div>

            <div className="profile-edit-page__field">
              <label htmlFor={websiteId} className="profile-edit-page__label">
                Website
              </label>
              <input
                id={websiteId}
                className="profile-edit-page__input"
                type="url"
                value={form.website}
                onChange={(event) => patchForm({ website: event.target.value })}
                placeholder="https://"
                aria-invalid={websiteError ? true : undefined}
                aria-describedby={websiteError ? websiteErrorId : undefined}
              />
              {websiteError && (
                <p id={websiteErrorId} className="profile-edit-page__error" role="alert">
                  {websiteError}
                </p>
              )}
            </div>
          </section>

          <ProfileNotificationsSection
            notificationsHelpId={notificationsHelpId}
            form={form}
            toggleNotification={toggleNotification}
          />

          <ProfilePrivacySection form={form} patchForm={patchForm} />

          <section
            className="profile-edit-page__card"
            aria-labelledby="profile-edit-account-heading"
          >
            <h2 id="profile-edit-account-heading" className="profile-edit-page__section-title">
              ACCOUNT
            </h2>
            <p className="profile-edit-page__hint">
              Email address and password are managed on your <Link to="/account">account page</Link>
              , where each change runs through its own confirmation flow.
            </p>
          </section>

          {saveError && (
            <p className="profile-edit-page__error" role="alert">
              We couldn't save your changes. Please try again.
            </p>
          )}

          <div className="profile-edit-page__actions">
            <button
              type="button"
              className="profile-edit-page__btn profile-edit-page__btn--outline"
              onClick={handleCancel}
              disabled={isSaving}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="profile-edit-page__btn profile-edit-page__btn--primary"
              disabled={!canSave}
            >
              {isSaving ? "Saving…" : "Save Changes"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
