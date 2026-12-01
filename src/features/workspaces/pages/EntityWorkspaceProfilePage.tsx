import { useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { featuredMusic } from "../../entities/featuredMusic";
import { SOCIAL_NETWORKS, socialLink, type SocialNetwork } from "../../entities/socialLinks";
import DjTopSevenEditor from "../components/DjTopSevenEditor";
import WorkspaceField from "../components/WorkspaceField";
import WorkspaceFrame from "../components/WorkspaceFrame";
import { errorMessage, useSaveProfile } from "../hooks/useEntityWorkspace";
import {
  canEditProfile,
  workspacePath,
  type EntityWorkspace,
  type DjProfile,
  type InstructorProfile,
  type ManagedKind,
  type ProfilePatch,
  type SchoolProfile,
  type VenueProfile,
} from "../model";
import { PUBLIC_PATH_PREFIX } from "../offeringForm";

type FieldSpec = {
  key: string;
  label: string;
  /** `lines`: one value per line; `commas`: a comma-separated list. Both save as arrays. */
  kind?: "textarea" | "url" | "tel" | "lines" | "commas";
  hint?: string;
  secureOnly?: boolean;
  maxLength?: number;
};

const SOCIAL_PREFIX = "social_links.";

const WEBSITE: FieldSpec = { key: "website", label: "Website", kind: "url", hint: "Start with https://" };
const INSTAGRAM: FieldSpec = { key: "instagram", label: "Instagram", hint: "A handle like @salsalab, or the profile link." };
const IMAGE: FieldSpec = { key: "image_url", label: "Image link", kind: "url", hint: "A full https:// link to a photo you have the rights to use." };

/** Exactly the fields entity_profile_save accepts for each kind. */
const PROFILE_FIELDS: Record<ManagedKind, FieldSpec[]> = {
  school: [
    { key: "description", label: "Description", kind: "textarea" },
    IMAGE,
    WEBSITE,
    INSTAGRAM,
    { key: "phone", label: "Phone", kind: "tel" },
    { key: "address_line1", label: "Street address" },
    { key: "postal_code", label: "Postal code" },
  ],
  venue: [
    { key: "description", label: "Description", kind: "textarea", maxLength: 1200, hint: "Shown on your public page. Plain text, up to 1,200 characters." },
    { key: "image_url", label: "Image link", kind: "url", secureOnly: true, maxLength: 2048, hint: "A full https:// link to a photo of your venue that you took or have written permission to publish. Don't use another site's photo or a flyer, or a photo that identifies people who haven't agreed. Shown at the top of your public page." },
    WEBSITE,
    INSTAGRAM,
    { key: "phone", label: "Phone", kind: "tel", hint: "Not shown on your public page. Salsa Segura staff can see it." },
    { key: "address_line1", label: "Street address", hint: "Shown on your public page." },
    { key: "address_line2", label: "Address line 2", hint: "Not shown on your public page. Salsa Segura staff can see it." },
    { key: "postal_code", label: "Postal code", hint: "Not shown on your public page. Salsa Segura staff can see it." },
  ],
  instructor: [
    { key: "description", label: "Bio", kind: "textarea" },
    IMAGE,
    WEBSITE,
    INSTAGRAM,
    { key: "organization", label: "Organization" },
  ],
  dj: [
    { key: "tagline", label: "Status", maxLength: 140, hint: "One line under your name, like “Booking spring weddings”. Up to 140 characters." },
    { key: "description", label: "About me", kind: "textarea", hint: "Shown in your Blurbs." },
    { key: "specialties", label: "Specialties", kind: "commas", hint: "Up to 8, separated by commas, like Salsa dura, Bachata, Timba." },
    { key: "influences", label: "Influences", kind: "textarea", maxLength: 1000, hint: "Who shaped your sound. Up to 1,000 characters." },
    { key: "interests", label: "Interests", kind: "textarea", maxLength: 1000, hint: "Anything else you want dancers to know. Up to 1,000 characters." },
    IMAGE,
    { key: "cover_image_url", label: "Cover image link", kind: "url", secureOnly: true, maxLength: 2048, hint: "A wide https:// photo you have the rights to use. Shown across the top of your page." },
    WEBSITE,
    INSTAGRAM,
    { key: "music_links", label: "On My Turntable", kind: "lines", hint: "Up to 6 public links, one per line, from Spotify, SoundCloud, Apple Music, YouTube, Mixcloud or Bandcamp. The first one shows first. Paste the page link, not embed code. Nothing plays until a visitor presses play." },
    ...SOCIAL_NETWORKS.map(({ key, label, example }) => ({ key: `${SOCIAL_PREFIX}${key}`, label, kind: "url" as const, maxLength: 512, hint: `Your ${label} profile, like ${example}` })),
  ],
};

type ProfileEntity = SchoolProfile | VenueProfile | InstructorProfile | DjProfile;

function readField(entity: ProfileEntity, key: string): string {
  const fields = entity as Record<string, unknown>;
  if (key.startsWith(SOCIAL_PREFIX)) {
    const links = fields.social_links as Record<string, string> | undefined;
    return links?.[key.slice(SOCIAL_PREFIX.length)] ?? "";
  }
  // Before the turntable existed, a DJ had one featured link.
  const value = key === "music_links" && !Array.isArray(fields.music_links) ? fields.music_url : fields[key];
  if (Array.isArray(value)) return value.join(key === "specialties" ? ", " : "\n");
  return typeof value === "string" ? value : "";
}

function isWebLink(value: string, secureOnly = false): boolean {
  try {
    const url = new URL(value);
    return secureOnly
      ? url.protocol === "https:" && !/\s/.test(value) && value.length <= 2048
      : url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

type ProfilePageProps = { kind: ManagedKind };

export default function EntityWorkspaceProfilePage({ kind }: ProfilePageProps) {
  const { id = "" } = useParams();
  return (
    <WorkspaceFrame kind={kind} id={id} section="Profile">
      {(workspace) => <ProfileBody workspace={workspace} />}
    </WorkspaceFrame>
  );
}

function ProfileBody({ workspace }: { workspace: EntityWorkspace }) {
  const { kind, entity, role } = workspace;
  const fields = PROFILE_FIELDS[kind];
  const editable = canEditProfile(role);
  const save = useSaveProfile(kind, entity.id);

  const saved = Object.fromEntries(fields.map(({ key }) => [key, readField(entity, key)]));
  const [draft, setDraft] = useState<Record<string, string>>(saved);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [outcome, setOutcome] = useState<"idle" | "saved">("idle");

  const dirty = fields.some(({ key }) => draft[key].trim() !== saved[key].trim());

  const setField = (key: string, value: string) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
    setOutcome("idle");
    save.reset();
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found: Record<string, string> = {};
    const patch: Record<string, unknown> = {};
    const normalized: Record<string, string> = {};
    const social: Record<string, string> = {};
    for (const { key, label, kind: type, secureOnly } of fields) {
      const value = draft[key].trim();
      if (key.startsWith(SOCIAL_PREFIX)) {
        const network = key.slice(SOCIAL_PREFIX.length) as SocialNetwork;
        const link = value ? socialLink(network, value) : null;
        if (link) {
          social[network] = link;
          normalized[key] = link;
        } else if (value) {
          found[key] = `Use your ${label} profile link, like ${SOCIAL_NETWORKS.find((item) => item.key === network)?.example}.`;
        }
      } else if (type === "lines") {
        const links = value.split("\n").map((line) => line.trim()).filter(Boolean).map((line) => featuredMusic(line));
        const bad = links.findIndex((link) => !link);
        const hrefs = links.flatMap((link) => (link ? [link.href] : []));
        if (bad >= 0) found[key] = `Line ${bad + 1} is not a public Spotify, SoundCloud, Apple Music, YouTube, Mixcloud or Bandcamp link. Paste the page link, not embed code.`;
        else if (hrefs.length > 6) found[key] = "Add up to 6 music links.";
        else if (new Set(hrefs).size !== hrefs.length) found[key] = "Each music link can appear only once.";
        else {
          patch[key] = hrefs;
          normalized[key] = hrefs.join("\n");
        }
      } else if (type === "commas") {
        const items = value.split(",").map((item) => item.trim()).filter(Boolean);
        if (items.length > 8 || items.some((item) => item.length > 40) || new Set(items.map((item) => item.toLowerCase())).size !== items.length) {
          found[key] = "List up to 8 specialties, each 40 characters or fewer, without repeats.";
        } else {
          patch[key] = items;
          normalized[key] = items.join(", ");
        }
      } else {
        patch[key] = value;
        if (type === "url" && value !== "" && !isWebLink(value, secureOnly)) {
          found[key] = `${label} must be a full link starting with https://`;
        }
      }
    }
    if (fields.some(({ key }) => key.startsWith(SOCIAL_PREFIX))) patch.social_links = social;
    setErrors(found);
    if (Object.keys(found).length > 0) {
      const firstBad = fields.find(({ key }) => found[key]);
      if (firstBad) event.currentTarget.querySelector<HTMLElement>(`[name="${firstBad.key}"]`)?.focus();
      return;
    }
    try {
      await save.mutateAsync(patch as ProfilePatch[typeof kind]);
      // Show what was stored (canonical links, trimmed lists) unless the field changed meanwhile.
      setDraft((current) => {
        const next = { ...current };
        for (const [key, value] of Object.entries(normalized)) if (current[key] === draft[key]) next[key] = value;
        return next;
      });
      setOutcome("saved");
    } catch {
      setOutcome("idle");
    }
  };

  const publicPath = `${PUBLIC_PATH_PREFIX[kind]}/${entity.slug}`;

  return (
    <div className="ws-body ws-body--measure">
      <dl className="ws-identity">
        <dt>Name</dt>
        <dd>{entity.name}</dd>
        <dt>City</dt>
        <dd>{entity.city ?? "—"}</dd>
        <dt>Address</dt>
        <dd>
          <Link to={publicPath}>{publicPath}</Link>
        </dd>
      </dl>
      <p className="ws-note">
        The name, city and page address are set by Salsa Segura.{" "}
        {editable ? (
          <>
            <Link to={workspacePath(kind, entity.id, "requests")}>Request a change</Link> if one is wrong.
          </>
        ) : (
          "An owner or manager can request a change if one is wrong."
        )}
      </p>

      {!editable ? (
        <p className="ws-note" role="status">
          Editors keep the timetable, privates and prices up to date; only owners and managers
          change the public profile.
        </p>
      ) : (
        <form className="ws-form" aria-label="Public profile" noValidate onSubmit={submit}>
          <div className="ws-form__grid">
            {fields.map(({ key, label, kind: type, hint, maxLength }) => (
              <WorkspaceField
                key={key}
                label={label}
                hint={hint}
                error={errors[key] || undefined}
                wide={type === "textarea" || type === "lines"}
              >
                {(control) =>
                  type === "textarea" || type === "lines" ? (
                    <textarea
                      {...control}
                      name={key}
                      className="admin-textarea"
                      rows={type === "lines" ? 4 : 5}
                      maxLength={maxLength}
                      value={draft[key]}
                      onChange={(event) => setField(key, event.target.value)}
                    />
                  ) : (
                    <input
                      {...control}
                      name={key}
                      className="admin-input"
                      type={type === "url" ? "url" : type === "tel" ? "tel" : "text"}
                      maxLength={maxLength}
                      value={draft[key]}
                      onChange={(event) => setField(key, event.target.value)}
                    />
                  )
                }
              </WorkspaceField>
            ))}
          </div>

          <div className="ws-form__actions">
            <button
              type="submit"
              className="desk__action desk__action--primary"
              disabled={save.isPending || !dirty}
            >
              {save.isPending ? "Saving…" : "Save profile"}
            </button>
            {save.isError ? (
              <p className="ws-status ws-status--error" role="alert">
                {errorMessage(save.error)}
              </p>
            ) : (
              <p className="ws-status" role="status">
                {outcome === "saved" ? "Saved." : ""}
              </p>
            )}
          </div>
        </form>
      )}
      {editable && workspace.kind === "dj" && <DjTopSevenEditor dj={workspace.entity} />}
    </div>
  );
}
