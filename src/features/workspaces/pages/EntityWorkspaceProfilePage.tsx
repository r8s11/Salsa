import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { featuredMusic } from "../../entities/model/dj/featuredMusic";
import { linkedProfileHref } from "../../entities/model";
import { SOCIAL_NETWORKS, socialLink, type SocialNetwork } from "../../entities/model/dj/socialLinks";
import DjTopSevenEditor from "../components/DjTopSevenEditor";
import { DjDraftPreview } from "../components/DjDraftPreview";
import { DJ_APPEARANCE, type DjFavoriteRecord } from "../../entities/model/dj/djAppearance";
import { prepareDjPhoto, uploadDjPhoto } from "../api/djMedia";
import { uploadEntityImage } from "../api/entityMedia";
import { PhotoPicker } from "../../account/components/PhotoPicker";
import {
  decideArtistDjLink,
  fetchMyProfileLinkRequests,
  unlinkArtistDjProfiles,
} from "../../entities/api/entitiesRepo";
import { useDjUnsavedWarning } from "../hooks/useDjUnsavedWarning";
import type { WorkspaceTopFriend } from "../model";
import "./DjEditor.css";
import WorkspaceField from "../components/WorkspaceField";
import { ImagePositionPicker } from "../components/ImagePositionPicker";
import WorkspaceFrame from "../components/WorkspaceFrame";
import MemberConnectPromptSlot from "../components/MemberConnectPromptSlot";
import WorkspaceStatus from "../components/WorkspaceStatus";
import InstructorTeachingEditor from "../components/InstructorTeachingEditor";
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
  kind?: "textarea" | "url" | "tel" | "lines" | "commas" | "email" | "photo" | "select" | "position";
  options?: Record<string,string>;
  hint?: string;
  secureOnly?: boolean;
  maxLength?: number;
};

const SOCIAL_PREFIX = "social_links.";
const PHOTO_POSITION: Record<string, string> = { image_url: "image_position", cover_image_url: "cover_position" };
const DJ_SECTIONS = [
  { label: "Identity", keys: ["display_name", "tagline", "personal_status", "description", "specialties", "influences", "interests"] },
  { label: "Photos", keys: ["image_url", "cover_image_url"] },
  { label: "Music", keys: ["music_links", "currently_listening", "musical_mood"] },
  { label: "Links", keys: ["booking_email", "website", "instagram", ...SOCIAL_NETWORKS.map(({ key }) => `${SOCIAL_PREFIX}${key}`)] },
  { label: "Appearance", keys: ["theme", "accent", "pattern", "panel_header"] },
];


const WEBSITE: FieldSpec = { key: "website", label: "Website", kind: "url", hint: "Start with https://" };
const INSTAGRAM: FieldSpec = { key: "instagram", label: "Instagram", hint: "A handle like @salsalab, or the profile link." };
const IMAGE: FieldSpec = { key: "image_url", label: "Profile photo", kind: "photo", hint: "Shown at the top of your public page. Choose a file; you can frame it after." };

/** Exactly the fields entity_profile_save accepts for each kind. */
const PROFILE_FIELDS: Record<ManagedKind, FieldSpec[]> = {
  school: [
    { key: "description", label: "Description", kind: "textarea" },
    IMAGE,
    WEBSITE,
    INSTAGRAM,
    { key: "phone", label: "Phone", kind: "tel", hint: "Not shown on your public page. Salsa Segura staff can see it." },
    { key: "address_line1", label: "Street address", hint: "Shown on your public page." },
    { key: "postal_code", label: "Postal code", hint: "Not shown on your public page. Salsa Segura staff can see it." },
  ],
  venue: [
    { key: "description", label: "Description", kind: "textarea", maxLength: 1200, hint: "Shown on your public page. Plain text, up to 1,200 characters." },
    { key: "visit_access_note", label: "Visit and access note", kind: "textarea", maxLength: 600, hint: "Optional. Public on a published listing. Describe entrance steps, lifts, where to park or a public venue contact. Do not promise parking availability or include anyone’s personal needs or private details." },
    { key: "image_url", label: "Venue photo", kind: "photo", hint: "A photo of your venue that you took or have written permission to publish. Don't use another site's photo, a flyer, or a photo that identifies people who haven't agreed. Shown at the top of your public page." },
    WEBSITE,
    INSTAGRAM,
    { key: "phone", label: "Phone", kind: "tel", hint: "Not shown on your public page. Salsa Segura staff can see it." },
    { key: "address_line1", label: "Street address", hint: "Shown on your public page." },
    { key: "address_line2", label: "Address line 2", hint: "Not shown on your public page. Salsa Segura staff can see it." },
    { key: "postal_code", label: "Postal code", hint: "Not shown on your public page. Salsa Segura staff can see it." },
  ],
  instructor: [
    { key: "description", label: "Bio", kind: "textarea" },
    { key: "specialties", label: "Artist specialties", kind: "commas", hint: "Choose Instructor, Musician and Dance performer. Separate with commas." },
    IMAGE,
    WEBSITE,
    INSTAGRAM,
    { key: "organization", label: "Organization" },
  ],
  dj: [
    { key: "display_name", label: "Stage display name", maxLength: 100, hint: "Leave blank to use your directory name. Your profile address stays the same." },
    { key: "tagline", label: "Tagline", maxLength: 140 },
    { key: "personal_status", label: "Personal status", maxLength: 140, hint: "A short update for visitors." },
    { key: "description", label: "About me", kind: "textarea", hint: "Shown in your Blurbs." },
    { key: "specialties", label: "Specialties", kind: "commas", hint: "Up to 8, added one at a time, like Salsa dura or Bachata." },
    { key: "influences", label: "Influences", kind: "textarea", maxLength: 1000, hint: "Who shaped your sound. Up to 1,000 characters." },
    { key: "interests", label: "Interests", kind: "textarea", maxLength: 1000, hint: "Anything else you want dancers to know. Up to 1,000 characters." },
    { key: "image_url", label: "Profile photograph", kind: "photo", hint: "After choosing a photo, drag it to frame your face in the square." },
    { key: "cover_image_url", label: "Cover photograph", kind: "photo", hint: "Runs across the top of your page. Drag it to choose what stays in view; phones show a little more height than wide screens." },
    // Framing for the two photos; edited through the photo fields, not shown as fields.
    { key: "image_position", label: "Profile photograph position", kind: "position" },
    { key: "cover_position", label: "Cover photograph position", kind: "position" },
    { key: "booking_email", label: "Public booking email", kind: "email", maxLength: 254, hint: "Optional. Anyone can use this address. We never fill it from your account." },
    WEBSITE,
    INSTAGRAM,
    { key: "music_links", label: "On My Turntable", kind: "lines", hint: "Up to 6 public links, one per line, from Spotify, SoundCloud, Apple Music, YouTube, Mixcloud or Bandcamp. The first one shows first. Paste the page link, not embed code. Nothing plays until a visitor presses play." },
    { key: "currently_listening", label: "Currently listening", maxLength: 80 },
    { key: "musical_mood", label: "Musical mood", maxLength: 40 },
    ...SOCIAL_NETWORKS.map(({ key, label, example }) => ({ key: `${SOCIAL_PREFIX}${key}`, label, kind: "url" as const, maxLength: 512, hint: `Your ${label} profile, like ${example}` })),
    { key: "theme", label: "Profile theme", kind: "select", options: DJ_APPEARANCE.theme },
    { key: "accent", label: "Accent color", kind: "select", options: DJ_APPEARANCE.accent },
    { key: "pattern", label: "Background pattern", kind: "select", options: DJ_APPEARANCE.pattern },
    { key: "panel_header", label: "Panel headers", kind: "select", options: DJ_APPEARANCE.panel_header },
  ],
};

type ProfileEntity = SchoolProfile | VenueProfile | InstructorProfile | DjProfile;

function readField(entity: ProfileEntity, key: string): string {
  const fields = entity as Record<string, unknown>;
  if (key in DJ_APPEARANCE && !fields[key]) return key === "theme" ? "original" : "preset";
  if (key.startsWith(SOCIAL_PREFIX)) {
    const links = fields.social_links as Record<string, string> | undefined;
    return links?.[key.slice(SOCIAL_PREFIX.length)] ?? "";
  }
  // Before the turntable existed, a DJ had one featured link.
  const value = key === "music_links" && !Array.isArray(fields.music_links) ? fields.music_url : fields[key];
  if (Array.isArray(value)) return value.join("\n");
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

function ProfileLinkDesk({ kind, entity }: {
  kind: "instructor" | "dj";
  entity: InstructorProfile | DjProfile;
}) {
  const client = useQueryClient();
  const requests = useQuery({
    queryKey: ["profile-link-requests"],
    queryFn: fetchMyProfileLinkRequests,
  });
  const decide = useMutation({
    mutationFn: ({ id, approve }: { id: string; approve: boolean }) =>
      decideArtistDjLink(id, approve),
    onSuccess: () => client.invalidateQueries({ queryKey: ["profile-link-requests"] }),
  });
  const unlink = useMutation({
    mutationFn: () => {
      const artistId = entity.artist_id;
      if (!artistId) throw new Error("This profile does not have an Artist identity yet.");
      const djId = kind === "dj" ? entity.id : entity.linked_profile?.id;
      if (!djId) throw new Error("No DJ profile is linked.");
      return unlinkArtistDjProfiles(artistId, djId);
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ["profile-link-requests"] }),
  });
  const linked = entity.linked_profile;
  const mine = (requests.data ?? []).filter((request) =>
    kind === "dj"
      ? request.dj_id === entity.id
      : request.artist_id === entity.artist_id
  );
  if (!linked && mine.length === 0) return null;
  return (
    <section className="ws-profile-links" aria-labelledby="profile-link-heading">
      <h2 id="profile-link-heading">DJ and Artist profiles</h2>
      {linked && (
        <p>
          Linked profile:{" "}
          <Link to={linkedProfileHref(linked)}>
            {linked.name}
          </Link>
        </p>
      )}
      {linked && (
        <button type="button" className="desk__action" disabled={unlink.isPending} onClick={() => unlink.mutate()}>
          Unlink profiles
        </button>
      )}
      {mine.map((request) => (
        <div key={request.id} className="ws-profile-link-request">
          <p>{request.requesting_side === "dj" ? `DJ ${request.dj_name}` : `Artist ${request.artist_name}`} requested a link.</p>
          <button type="button" className="desk__action" disabled={decide.isPending} onClick={() => decide.mutate({ id: request.id, approve: true })}>
            Approve
          </button>
          <button type="button" className="desk__action" disabled={decide.isPending} onClick={() => decide.mutate({ id: request.id, approve: false })}>
            Decline
          </button>
        </div>
      ))}
      {requests.isError && <p role="alert">{errorMessage(requests.error)}</p>}
      {unlink.isError && <p role="alert">{errorMessage(unlink.error)}</p>}
      {decide.isError && <p role="alert">{errorMessage(decide.error)}</p>}
    </section>
  );
}

type ProfilePageProps = { kind: ManagedKind };

export default function EntityWorkspaceProfilePage({ kind }: ProfilePageProps) {
  const { id = "" } = useParams();
  return (
    <WorkspaceFrame kind={kind} id={id} section="Profile">
      {(workspace) => <ProfileBody key={`${workspace.kind}:${workspace.entity.id}:${workspace.role}`} workspace={workspace} />}
    </WorkspaceFrame>
  );
}

function ProfileBody({ workspace }: { workspace: EntityWorkspace }) {
  const { kind, entity, role } = workspace;
  const fields = PROFILE_FIELDS[kind];
  const editable = kind === "dj" ? role === "owner" || role === "admin" : canEditProfile(role);
  const save = useSaveProfile(kind, entity.id);

  const saved = Object.fromEntries(fields.map(({ key }) => [key, readField(entity, key)]));
  const [draft, setDraft] = useState<Record<string, string>>(saved);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [outcome, setOutcome] = useState<"idle" | "saved">("idle");
  const [specialty, setSpecialty] = useState("");
  const specialtyInput = useRef<HTMLInputElement>(null);
  const specialties = kind === "dj" && draft.specialties ? draft.specialties.split("\n") : [];

  const [picks, setPicks] = useState<WorkspaceTopFriend[]>();
  const [favoriteRecords, setFavoriteRecords] = useState<DjFavoriteRecord[]>();
  const [visitCounter, setVisitCounter] = useState<boolean>();
  const savedRecords = workspace.kind === "dj" ? workspace.entity.favorite_records : undefined;
  const savedVisitCounter = workspace.kind === "dj" && workspace.entity.show_visit_counter === true;
  const records = favoriteRecords ?? savedRecords ?? [];
  const [busy, setBusy] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const staged = useRef(new Map<string,{photo:Blob;url:string}>());
  useEffect(() => {
    const images = staged.current;
    return () => { for (const {url} of images.values()) URL.revokeObjectURL(url); };
  }, []);
  const dirty = picks !== undefined || favoriteRecords !== undefined || Boolean(specialty.trim()) ||
    (visitCounter ?? savedVisitCounter) !== savedVisitCounter ||
    fields.some(({ key }) => draft[key].trim() !== saved[key].trim());
  const leaveDialog = useDjUnsavedWarning(kind === "dj" && dirty);

  function clearPhoto(key:string) {
    const image = staged.current.get(key);
    if (image) URL.revokeObjectURL(image.url);
    staged.current.delete(key);
  }
  async function stagePhoto(key:string, file:File) {
    setBusy(true);
    setUploadError("");
    try {
      const photo = await prepareDjPhoto(file);
      const url = URL.createObjectURL(photo);
      clearPhoto(key);
      staged.current.set(key,{photo,url});
      setField(key,url);
      // A new photo starts centred; the owner frames it before saving.
      setField(PHOTO_POSITION[key],"");
    } catch (error) { setUploadError(errorMessage(error)); }
    finally { setBusy(false); }
  }
  function cancel() {
    for (const key of staged.current.keys()) clearPhoto(key);
    setFavoriteRecords(undefined);
    setVisitCounter(undefined);
    setSpecialty("");
    setDraft(saved); setPicks(undefined); setErrors({}); setOutcome("idle"); setUploadError(""); save.reset();
  }

  const setField = (key: string, value: string) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
    setOutcome("idle");
    save.reset();
  };

  function addSpecialty() {
    const entry = specialty.trim();
    if (!entry || specialties.length >= 8) return;
    if (specialties.some((item) => item.toLowerCase() === entry.toLowerCase())) {
      setErrors((current) => ({ ...current, specialties: "That specialty is already on the list." }));
    } else {
      setField("specialties", [...specialties, entry].join("\n"));
      setSpecialty("");
    }
    specialtyInput.current?.focus();
  }

  function changeRecords(next: DjFavoriteRecord[]) {
    setFavoriteRecords(next);
    setErrors({});
    setOutcome("idle");
    save.reset();
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || !editable) return;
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
        // DJ specialties are chips stored one per line; other kinds take a comma list.
        const items = value.split(/[\n,]/).map((item) => item.trim()).filter(Boolean);
        if (kind === "dj" && key === "specialties" && specialty.trim()) items.push(specialty.trim());
        if (key === "specialties" && kind === "instructor") {
          const allowed = new Set(["instructor", "musician", "dance_performer", "Instructor", "Musician", "Dance performer"]);
          const specialtyKeys = items.map((item) => ({
            "Instructor": "instructor",
            "Musician": "musician",
            "Dance performer": "dance_performer",
          } as Record<string,string>)[item] ?? item);
          if (items.length > 3 || items.some((item) => !allowed.has(item)) || new Set(specialtyKeys).size !== specialtyKeys.length) {
            found[key] = "Choose only Instructor, Musician or Dance performer, with no repeats.";
          } else {
            const specialties = specialtyKeys.includes("instructor") ? specialtyKeys : [...specialtyKeys, "instructor"];
            patch[key] = specialties;
            normalized[key] = specialties.map((item) =>
              item === "musician" ? "Musician" : item === "dance_performer" ? "Dance performer" : "Instructor"
            ).join(", ");
          }
        } else if (items.length > 8 || items.some((item) => item.length > 40) || new Set(items.map((item) => item.toLowerCase())).size !== items.length) {
          found[key] = "List up to 8 specialties, each 40 characters or fewer, without repeats.";
        } else {
          patch[key] = items;
          normalized[key] = items.join(", ");
        }
      } else {
        patch[key] = value;
        if (type === "email" && value && !/^[A-Za-z0-9._%+'-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,63}$/.test(value)) found[key] = "Enter a booking email such as bookings@example.com, or leave it blank.";
        if (type === "url" && value !== "" && !isWebLink(value, secureOnly)) {
          found[key] = `${label} must be a full link starting with https://`;
        }
      }
    }
    if (fields.some(({ key }) => key.startsWith(SOCIAL_PREFIX))) patch.social_links = social;
    // The artist's photo is a URL, so its framing rides along with the save.
    if (kind === "instructor") patch.image_position = draft.image_position ?? "";
    if (kind === "dj") {
      if (visitCounter !== undefined) patch.show_visit_counter = visitCounter;
      if (favoriteRecords) patch.favorite_records = favoriteRecords.map((record, index) => {
        const title = record.title.trim();
        const artist = record.artist.trim();
        const url = record.url?.trim();
        if (!title) found[`record-${index}-title`] = "Enter a title.";
        if (!artist) found[`record-${index}-artist`] = "Enter an artist.";
        if (url && (!/^https:\/\//i.test(url) || !isWebLink(url, true))) {
          found[`record-${index}-url`] = "Enter a full HTTPS link, or leave it blank.";
        }
        return { title, artist, ...(url ? { url } : {}) };
      });
    }
    setErrors(found);
    if (Object.keys(found).length > 0) {
      const firstBad = fields.find(({ key }) => found[key])?.key ?? Object.keys(found)[0];
      event.currentTarget.querySelector<HTMLElement>(`[name="${firstBad}"]`)?.focus();
      return;
    }
    try {
      setBusy(true); setUploadError("");
      if (picks) patch.top_friends = picks.map(p => p.kind === "member" ? {position:p.position,kind:p.kind,username:p.slug} : {position:p.position,kind:p.kind,id:p.id});
      for (const [key,{photo}] of staged.current) {
        // A DJ has a dedicated photo function; every other listing stores its
        // photo in the entity-images bucket under its own workspace.
        normalized[key] = kind === "dj"
          ? await uploadDjPhoto(entity.id,key === "image_url" ? "portrait" : "cover",photo)
          : await uploadEntityImage(kind, entity.id, new File([photo], `${key}.jpg`, { type: "image/jpeg" }), key);
        patch[key] = normalized[key];
      }
      await save.mutateAsync(patch as ProfilePatch[typeof kind]);
      // Show what was stored (canonical links, trimmed lists) unless the field changed meanwhile.
      setDraft((current) => {
        const next = { ...current };
        for (const [key, value] of Object.entries(normalized)) if (current[key] === draft[key]) next[key] = value;
        return next;
      });
      for (const key of staged.current.keys()) clearPhoto(key);
      setPicks(undefined);
      setFavoriteRecords(undefined);
      setVisitCounter(undefined);
      setSpecialty("");
      setOutcome("saved");
    } catch (error) {
      setUploadError(errorMessage(error)); setOutcome("idle");
    } finally { setBusy(false); }
  };

  const publicPath = `${PUBLIC_PATH_PREFIX[kind]}/${entity.slug}`;
  // A public URL is offered only for a published listing; an unpublished
  // listing's address is shown as text so nothing private is linked.
  const live = entity.status === "active";

  return (
    <div className={`ws-body ${kind === "dj" ? "ws-dj-editor" : "ws-body--measure"}`}>
      {leaveDialog}
      <MemberConnectPromptSlot kind={kind} id={entity.id} name={entity.name} role={role} />
      <dl className="ws-identity">
        <dt>Name</dt>
        <dd>{entity.name}</dd>
        <dt>City</dt>
        <dd>{entity.city ?? "—"}</dd>
        <dt>Page address</dt>
        <dd>
          {live ? (
            <Link to={publicPath}>{publicPath}</Link>
          ) : (
            <>
              <span>{publicPath}</span>{" "}
              <span className="ws-identity__private">
                {entity.status === "needs_review" ? "· Not public until Salsa Segura approves it" : "· Not public"}
              </span>
            </>
          )}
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
          {kind === "dj" ? "Only the verified owner or an administrator can edit this DJ profile." : "Editors keep the timetable, privates and prices up to date; only owners and managers change the public profile."}
        </p>
      ) : (
        <fieldset disabled={busy} className="ws-dj-fields">
        <form id="workspace-profile" className="ws-form" aria-label="Public profile" noValidate onSubmit={submit}>
          {kind === "dj" && <nav className="ws-dj-jumps" aria-label="Profile sections">
            {[...DJ_SECTIONS.map(({ label }) => label), "Preview"].map((label) => <a key={label} href={`#dj-section-${label.toLowerCase()}`} onClick={() => document.getElementById(`dj-section-${label.toLowerCase()}`)?.focus()}>{label}</a>)}
          </nav>}
          {(kind === "dj" ? DJ_SECTIONS : [{ label: "", keys: fields.map((field) => field.key) }]).map(({ label, keys }) => {
            const Group = kind === "dj" ? "fieldset" : "div";
            return <Group key={label} className={kind === "dj" ? "ws-dj-section" : undefined} id={label ? `dj-section-${label.toLowerCase()}` : undefined} tabIndex={label ? -1 : undefined}>
              {label && <legend>{label}</legend>}
              <div className="ws-form__grid">
            {fields.filter(({ key }) => keys.includes(key)).map(({ key, label, kind: type, hint, maxLength, options }) => (
              <WorkspaceField
                key={key}
                label={label}
                hint={hint}
                error={errors[key] || undefined}
                wide={type === "textarea" || type === "lines" || type === "photo"}
              >
                {(control) =>
                  type === "select" ? <select {...control} className="admin-select" name={key} value={draft[key]} onChange={e=>setField(key,e.target.value)}>
                    {Object.entries(options!).map(([value,title])=><option key={value} value={value}>{title}</option>)}
                  </select> : type === "photo" && kind !== "dj" ? (
                    // A school, venue or instructor photo: pick a file, frame it, stored under the listing.
                    <PhotoPicker
                      label={label}
                      hint={hint}
                      shape={key === "image_url" ? "portrait" : "cover"}
                      slot={key}
                      ownerId={entity.id}
                      value={draft[key]}
                      position={draft[PHOTO_POSITION[key]]}
                      onPositionChange={(value) => setField(PHOTO_POSITION[key], value)}
                      onChange={(url) => setField(key, url)}
                      upload={(blob) => uploadEntityImage(kind, entity.id, new File([blob], `${key}.webp`, { type: "image/webp" }), key)}
                      error={errors[key] || undefined}
                      disabled={busy}
                    />
                  ) : type === "photo" ? <>
                    <input {...control} name={key} type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{const file=e.target.files?.[0]; e.target.value=""; if(file) void stagePhoto(key,file);}} />
                    {draft[key] && (type === "photo" || (kind === "instructor" && key === "image_url")) && <ImagePositionPicker src={draft[key]} value={draft[PHOTO_POSITION[key]]} shape={key === "image_url" ? "portrait" : "cover"} label={label} onChange={value=>setField(PHOTO_POSITION[key],value)} />}
                    {draft[key] && <button className="desk__action" type="button" onClick={()=>{clearPhoto(key);setField(key,"");setField(PHOTO_POSITION[key],"");}}>Remove {label.toLowerCase()}</button>}
                  </> : kind === "dj" && key === "specialties" ? <>
                    <input
                      {...control}
                      ref={specialtyInput}
                      className="admin-input"
                      name={key}
                      maxLength={40}
                      value={specialty}
                      onChange={(event) => {
                        setSpecialty(event.target.value);
                        setErrors((current) => ({ ...current, specialties: "" }));
                        setOutcome("idle");
                      }}
                      onKeyDown={(event) => {
                        if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                        event.preventDefault();
                        addSpecialty();
                      }}
                    />
                    <button type="button" className="desk__action" onClick={addSpecialty}
                      disabled={!specialty.trim() || specialties.length >= 8}>Add specialty</button>
                    {specialties.length > 0 && (
                      <ul className="ws-compact-list">
                        {specialties.map((item, index) => (
                          <li key={index}>
                            {item}{" "}
                            <button type="button" className="desk__action" aria-label={`Remove ${item}`} onClick={() => {
                              setField(key, specialties.filter((_, i) => i !== index).join("\n"));
                              specialtyInput.current?.focus();
                            }}>Remove</button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </> : type === "textarea" || type === "lines" ? (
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
                    <>
                      <input
                        {...control}
                        name={key}
                        className="admin-input"
                        type={type === "url" || type === "tel" || type === "email" ? type : "text"}
                        maxLength={maxLength}
                        value={draft[key]}
                        onChange={(event) => setField(key, event.target.value)}
                      />
                      {kind === "instructor" && key === "image_url" && draft[key] && <ImagePositionPicker src={draft[key]} value={draft.image_position} shape="portrait" label={label} onChange={value=>setField("image_position",value)} />}
                    </>
                  )
                }
              </WorkspaceField>
            ))}
            {label === "Music" && (
              <fieldset className="ws-field--wide ws-dj-records">
                <legend>Favorite records</legend>
                {records.map((record, index) => (
                  <div className="ws-form__grid" key={index}>
                    {(["title", "artist", "url"] as const).map((key) => {
                      const name = `record-${index}-${key}`;
                      return <WorkspaceField key={key} label={`Record ${index + 1} ${key === "url" ? "link" : key}`}
                        hint={key === "url" ? "Optional HTTPS link." : undefined} error={errors[name]}>
                        {(control) => <input {...control} className="admin-input" name={name}
                          type={key === "url" ? "url" : "text"} maxLength={key === "url" ? 2048 : 80}
                          value={record[key] ?? ""} onChange={(event) => changeRecords(records.map((item, i) =>
                            i === index ? { ...item, [key]: event.target.value } : item))} />}
                      </WorkspaceField>;
                    })}
                    <button type="button" className="desk__action"
                      onClick={() => changeRecords(records.filter((_, i) => i !== index))}>Remove record {index + 1}</button>
                  </div>
                ))}
                <button type="button" className="desk__action" disabled={records.length >= 10}
                  onClick={() => changeRecords([...records, { title: "", artist: "" }])}>Add record</button>
              </fieldset>
            )}
            {label === "Appearance" && (
              <label className="ws-dj-counter ws-field--wide">
                <input type="checkbox" checked={visitCounter ?? savedVisitCounter}
                  onChange={(event) => { setVisitCounter(event.target.checked); setOutcome("idle"); save.reset(); }} />
                Show visit counter
              </label>
            )}
              </div>
            </Group>;
          })}
        </form>
        {(workspace.kind === "dj" || workspace.kind === "instructor") && (
          <ProfileLinkDesk kind={workspace.kind} entity={workspace.entity} />
        )}
        {workspace.kind === "dj" && <>
          <DjTopSevenEditor dj={workspace.entity} picks={picks ?? workspace.entity.top_friends} onChange={value=>{setPicks(value);setOutcome("idle");}} />
          <DjDraftPreview workspace={workspace} draft={draft} picks={picks ?? workspace.entity.top_friends} records={records} />
        </>}

          <div className="ws-form__actions">
            <button
              type="submit"
              form="workspace-profile"
              className="desk__action desk__action--primary"
              disabled={busy || save.isPending || !dirty}
            >
              {busy || save.isPending ? "Saving…" : "Save profile"}
            </button>
            {kind === "dj" && <button type="button" className="desk__action" disabled={!dirty || busy} onClick={cancel}>Cancel changes</button>}
            {save.isError || uploadError ? (
              <WorkspaceStatus error>{uploadError || errorMessage(save.error)}</WorkspaceStatus>
            ) : (
              <WorkspaceStatus>
                {outcome === "saved" ? (
                  live ? (
                    <>
                      Saved. <Link to={publicPath}>View your public page</Link>
                    </>
                  ) : (
                    "Saved. The listing stays private until it is published."
                  )
                ) : dirty ? (
                  live ? "Unsaved changes. Your public page still shows the last saved version." : "Unsaved changes."
                ) : (
                  ""
                )}
              </WorkspaceStatus>
            )}
          </div>
        </fieldset>
      )}
      {kind === "instructor" && <InstructorTeachingEditor instructorId={entity.id} role={role} />}
    </div>
  );
}
