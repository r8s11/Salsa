import { useProfilePreviewDraft } from "./profilePreviewDraft";
import { useRef, useState } from "react";
import { uploadInstructorPhoto } from "../../api/instructorMedia";
import { uploadEntityImage } from "../../api/entityMedia";
import { useSaveInstructorGallery, useSaveInstructorVideos } from "../../hooks/useInstructorMedia";
import { errorMessage } from "../../hooks/useEntityWorkspace";
import type { InstructorMediaManage, ManagedInstructorProfile, ProfileGalleryPhoto, ProfileVideo } from "../../model";
import TeachingPart from "../TeachingPart";
import WorkspaceField from "../WorkspaceField";
import WorkspaceStatus from "../WorkspaceStatus";
import ProfileGroupForm from "./ProfileGroupForm";
import { parseVideoLink, videoKey } from "./videoLinks";

type EditorProps = {
  instructorId: string;
  media: InstructorMediaManage;
  profile: ManagedInstructorProfile;
  onDirtyChange: (id: string, dirty: boolean) => void;
};

const MAX_PHOTOS = 12;
const MAX_VIDEOS = 6;

type PhotoRow = { key: string; url: string; alt: string };
const photoRows = (photos: ProfileGalleryPhoto[] | null | undefined): PhotoRow[] => (photos ?? []).map((p, i) => ({ key: p.id ?? `${p.url}-${i}`, url: p.url, alt: p.alt }));
const samePhotos = (a: PhotoRow[], b: PhotoRow[]) => JSON.stringify(a.map((p) => [p.url, p.alt])) === JSON.stringify(b.map((p) => [p.url, p.alt]));

export default function ProfileMediaEditor({ instructorId, media, onDirtyChange }: EditorProps) {
  return (
    <>
      <PhotoCover instructorId={instructorId} media={media} />
      <Gallery instructorId={instructorId} media={media} onDirtyChange={onDirtyChange} />
      <Videos instructorId={instructorId} media={media} onDirtyChange={onDirtyChange} />
    </>
  );
}

function PhotoCover({ instructorId, media }: { instructorId: string; media: InstructorMediaManage }) {
  const portrait = useRef<HTMLInputElement>(null);
  const cover = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"portrait" | "cover" | null>(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function upload(slot: "portrait" | "cover", file: File | undefined) {
    if (!file) return;
    setBusy(slot);
    setError("");
    setDone(false);
    try {
      await uploadInstructorPhoto(instructorId, slot, file);
      setDone(true);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <TeachingPart id="profile-photo-title" title="Photo and cover" note="A clear portrait and a wide cover. JPEG only, up to 4 MiB.">
      <div className="ws-media__slots">
        {(["portrait", "cover"] as const).map((slot) => {
          const url = slot === "portrait" ? media.photo_url : media.cover_url;
          return (
            <div key={slot} className="ws-media__slot">
              {url ? <img src={url} alt={`${slot} preview`} className="ws-media__preview" /> : <p className="ws-note">No {slot} yet.</p>}
              <input
                ref={slot === "portrait" ? portrait : cover}
                type="file"
                accept="image/jpeg"
                className="sr-only"
                aria-label={`Upload ${slot}`}
                onChange={(e) => upload(slot, e.target.files?.[0])}
              />
              <button type="button" className="desk__action" disabled={busy !== null} onClick={() => (slot === "portrait" ? portrait : cover).current?.click()}>
                {busy === slot ? "Uploading…" : `Upload ${slot}`}
              </button>
            </div>
          );
        })}
      </div>
      <WorkspaceStatus>{busy ? "" : done ? "Photo uploaded." : ""}</WorkspaceStatus>
      {error && <WorkspaceStatus error>{error}</WorkspaceStatus>}
    </TeachingPart>
  );
}

function Gallery({ instructorId, media, onDirtyChange }: { instructorId: string; media: InstructorMediaManage; onDirtyChange: EditorProps["onDirtyChange"] }) {
  const save = useSaveInstructorGallery(instructorId);
  const [savedRows, setSavedRows] = useState<PhotoRow[]>(photoRows(media.gallery));
  const [rows, setRows] = useState<PhotoRow[]>(savedRows);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);
  // Uploading a file is the normal way in; a pasted link stays available for
  // a photo already hosted somewhere.
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  async function addFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploadError("");
    setUploading(true);
    try {
      const added: PhotoRow[] = [];
      for (const file of Array.from(files).slice(0, MAX_PHOTOS - rows.length)) {
        const url = await uploadEntityImage("instructor", instructorId, file, "gallery");
        added.push({ key: url, url, alt: "" });
      }
      if (added.length > 0) {
        setDone(false);
        setRows((current) => [...current, ...added].slice(0, MAX_PHOTOS));
      }
    } catch (cause) {
      setUploadError(cause instanceof Error ? cause.message : "We couldn't upload that photo.");
    } finally {
      setUploading(false);
    }
  }
  const dirty = !samePhotos(rows, savedRows);
  useProfilePreviewDraft(() => ({ gallery: rows.map(({ url, alt }) => ({ url, alt: alt.trim() })) }));
  const move = (index: number, by: -1 | 1) => {
    setDone(false);
    setRows((current) => {
      const next = [...current];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });
  };

  function submit() {
    const found: Record<string, string> = {};
    rows.forEach((row) => {
      if (!row.alt.trim()) found[row.key] = "Describe this photo for readers who cannot see it.";
    });
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    save.mutate(rows.map(({ url, alt }) => ({ url, alt: alt.trim() })), {
      onSuccess: (next) => {
        const savedNext = photoRows(next);
        setRows(savedNext);
        setSavedRows(savedNext);
        setDone(true);
      },
    });
  }

  return (
    <ProfileGroupForm
      id="profile-gallery"
      title="Gallery"
      description="Alt text is required. Use the arrows to reorder; nothing is dragged."
      dirty={dirty}
      saving={save.isPending}
      saved={done}
      error={save.error}
      onSave={submit}
      onDirtyChange={onDirtyChange}
    >
      <div className="ws-field--wide ws-media__slots">
        <input
          ref={fileInput}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="sr-only"
          aria-label="Add gallery photos"
          onChange={(event) => {
            void addFiles(event.target.files);
            event.target.value = "";
          }}
        />
        <button
          type="button"
          className="desk__action"
          disabled={uploading || rows.length >= MAX_PHOTOS}
          onClick={() => fileInput.current?.click()}
        >
          {uploading ? "Uploading…" : "Add photos"}
        </button>
        {uploadError && <p className="ws-note" role="alert">{uploadError}</p>}
      </div>
      {rows.length === 0 && <p className="ws-note ws-field--wide">No gallery photos yet.</p>}
      <ol className="ws-media__list ws-field--wide">
        {rows.map((row, index) => (
          <li key={row.key} className="ws-media__row">
            <img src={row.url} alt="" className="ws-media__thumb" />
            <WorkspaceField label={`Alt text for photo ${index + 1}`} error={errors[row.key]}>
              {(control) => <input {...control} className="admin-input" maxLength={250} value={row.alt} onChange={(e) => { setDone(false); setRows((current) => current.map((r) => (r.key === row.key ? { ...r, alt: e.target.value } : r))); }} />}
            </WorkspaceField>
            <div className="ws-row__actions">
              <button type="button" className="desk__action" disabled={index === 0} onClick={() => move(index, -1)}>
                Move up<span className="sr-only">{` photo ${index + 1}`}</span>
              </button>
              <button type="button" className="desk__action" disabled={index === rows.length - 1} onClick={() => move(index, 1)}>
                Move down<span className="sr-only">{` photo ${index + 1}`}</span>
              </button>
              <button type="button" className="desk__action" onClick={() => { setDone(false); setRows((current) => current.filter((r) => r.key !== row.key)); }}>
                Remove<span className="sr-only">{` photo ${index + 1}`}</span>
              </button>
            </div>
          </li>
        ))}
      </ol>
      {rows.length >= MAX_PHOTOS && <p className="ws-field__hint ws-field--wide">Up to {MAX_PHOTOS} photos.</p>}
    </ProfileGroupForm>
  );
}

type VideoRow = { key: string; url: string; title: string };
const videoRows = (videos: ProfileVideo[] | null | undefined): VideoRow[] => (videos ?? []).map((v) => ({ key: videoKey(v), url: v.provider === "youtube" ? `https://www.youtube.com/watch?v=${v.video_id}` : `https://vimeo.com/${v.video_id}`, title: v.title ?? "" }));

function Videos({ instructorId, media, onDirtyChange }: { instructorId: string; media: InstructorMediaManage; onDirtyChange: EditorProps["onDirtyChange"] }) {
  const save = useSaveInstructorVideos(instructorId);
  const [savedRows, setSavedRows] = useState<VideoRow[]>(videoRows(media.videos));
  const [rows, setRows] = useState<VideoRow[]>(savedRows);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);
  const dirty = JSON.stringify(rows) !== JSON.stringify(savedRows);
  useProfilePreviewDraft(() => ({
    videos: rows.flatMap(({ url, title }) => {
      const video = parseVideoLink(url);
      return video ? [{ ...video, title: title.trim() || null }] : [];
    }),
  }));
  const move = (index: number, by: -1 | 1) => {
    setDone(false);
    setRows((current) => {
      const next = [...current];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });
  };

  function submit() {
    const found: Record<string, string> = {};
    const parsed: ProfileVideo[] = [];
    const seen = new Set<string>();
    rows.forEach((row) => {
      const video = parseVideoLink(row.url);
      if (!video || seen.has(videoKey(video))) {
        found[row.key] = video ? "Each video can be listed once." : "Use a YouTube or Vimeo video link.";
        return;
      }
      seen.add(videoKey(video));
      parsed.push({ ...video, title: row.title.trim() || null });
    });
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    save.mutate(parsed, {
      onSuccess: (next) => {
        const savedNext = videoRows(next);
        setRows(savedNext);
        setSavedRows(savedNext);
        setDone(true);
      },
    });
  }

  return (
    <ProfileGroupForm
      id="profile-videos"
      title="Videos"
      description="Instructional videos from YouTube or Vimeo. Up to six."
      dirty={dirty}
      saving={save.isPending}
      saved={done}
      error={save.error}
      onSave={submit}
      onDirtyChange={onDirtyChange}
    >
      {rows.length === 0 && <p className="ws-note ws-field--wide">No videos yet.</p>}
      <ol className="ws-media__list ws-field--wide">
        {rows.map((row, index) => (
          <li key={row.key} className="ws-media__row">
            <WorkspaceField label={`Video ${index + 1} link`} error={errors[row.key]}>
              {(control) => <input {...control} className="admin-input" value={row.url} onChange={(e) => { setDone(false); setRows((current) => current.map((r) => (r.key === row.key ? { ...r, url: e.target.value } : r))); }} />}
            </WorkspaceField>
            <WorkspaceField label="Title" hint="Optional.">
              {(control) => <input {...control} className="admin-input" maxLength={160} value={row.title} onChange={(e) => { setDone(false); setRows((current) => current.map((r) => (r.key === row.key ? { ...r, title: e.target.value } : r))); }} />}
            </WorkspaceField>
            <div className="ws-row__actions">
              <button type="button" className="desk__action" disabled={index === 0} onClick={() => move(index, -1)}>
                Move up<span className="sr-only">{` video ${index + 1}`}</span>
              </button>
              <button type="button" className="desk__action" disabled={index === rows.length - 1} onClick={() => move(index, 1)}>
                Move down<span className="sr-only">{` video ${index + 1}`}</span>
              </button>
              <button type="button" className="desk__action" onClick={() => { setDone(false); setRows((current) => current.filter((r) => r.key !== row.key)); }}>
                Remove<span className="sr-only">{` video ${index + 1}`}</span>
              </button>
            </div>
          </li>
        ))}
      </ol>
      <button type="button" className="desk__action ws-field--wide" disabled={rows.length >= MAX_VIDEOS} onClick={() => { setDone(false); setRows((current) => [...current, { key: `new-${current.length}`, url: "", title: "" }]); }}>
        Add video
      </button>
    </ProfileGroupForm>
  );
}