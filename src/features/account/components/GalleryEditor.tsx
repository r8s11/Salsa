import { useState } from "react";
import { useAuth } from "../../../contexts/useAuth";
import {
  GALLERY_MAX,
  profileMediaErrorMessage,
  removeGalleryPhoto,
  uploadGalleryPhoto,
} from "../api/profileMedia";
import { useMyGallery, useSaveGallery } from "../../workspaces/hooks/useMemberConnections";
import type { ProfileGalleryPhoto } from "../../workspaces/model";
import WorkspaceStatus from "../../workspaces/components/WorkspaceStatus";

/**
 * Two or three personal photos with alt text, reordered or removed, saved
 * through one RPC. At the limit the add control is disabled with a reason.
 */
export default function GalleryEditor() {
  const { user } = useAuth();
  const gallery = useMyGallery();
  const save = useSaveGallery();
  const [pending, setPending] = useState<{ file: File; alt: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const photos = gallery.data ?? [];
  const full = photos.length >= GALLERY_MAX;

  const persist = async (next: ProfileGalleryPhoto[], removed: ProfileGalleryPhoto[] = []) => {
    setBusy(true);
    setError(null);
    try {
      await save.mutateAsync(next);
      if (user) for (const photo of removed) await removeGalleryPhoto(user.id, photo.url);
      return true;
    } catch (err) {
      setError(profileMediaErrorMessage(err));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const add = async () => {
    if (!user || !pending || !pending.alt.trim() || full) return;
    setBusy(true);
    setError(null);
    try {
      const url = await uploadGalleryPhoto(pending.file, user.id);
      const next = [...photos, { url, alt: pending.alt.trim(), position: photos.length }];
      if (await persist(next)) setPending(null);
    } catch (err) {
      setError(profileMediaErrorMessage(err));
      setBusy(false);
    }
  };

  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= photos.length) return;
    const next = [...photos];
    [next[index], next[target]] = [next[target], next[index]];
    void persist(next.map((photo, position) => ({ ...photo, position })));
  };

  return (
    <section className="host-desk__listings" aria-labelledby="host-gallery">
      <h2 id="host-gallery" className="desk__measure-title">
        Gallery
      </h2>
      {gallery.isLoading ? (
        <WorkspaceStatus>Loading your photos…</WorkspaceStatus>
      ) : gallery.isError ? (
        <WorkspaceStatus error>We couldn't load your photos.</WorkspaceStatus>
      ) : (
        <>
          {photos.length === 0 ? (
            <p className="host-desk__note">
              No photos yet. Add up to three photos for your member page.
            </p>
          ) : (
            <ul className="desk__list" role="list">
              {photos.map((photo, index) => (
                <li key={photo.url} className="host-desk__listing">
                  <img src={photo.url} alt={photo.alt} width={64} height={48} loading="lazy" />
                  <span className="host-desk__listing-main">{photo.alt}</span>
                  <div className="host-desk__listing-actions">
                    <button type="button" className="host-desk__row-action" disabled={busy || index === 0} onClick={() => move(index, -1)} aria-label={`Move ${photo.alt} earlier`}>Earlier</button>
                    <button type="button" className="host-desk__row-action" disabled={busy || index === photos.length - 1} onClick={() => move(index, 1)} aria-label={`Move ${photo.alt} later`}>Later</button>
                    <button type="button" className="host-desk__row-action" disabled={busy} onClick={() => void persist(photos.filter((_, i) => i !== index).map((photo, position) => ({ ...photo, position })), [photo])}>Remove</button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {pending ? (
            <div className="host-desk__listing">
              <label className="host-desk__listing-main">
                Describe the photo
                <input
                  type="text"
                  value={pending.alt}
                  maxLength={250}
                  autoFocus
                  onChange={(event) => setPending({ file: pending.file, alt: event.target.value })}
                />
              </label>
              <div className="host-desk__listing-actions">
                <button type="button" className="host-desk__row-action" disabled={busy || !pending.alt.trim()} onClick={() => void add()}>Save photo</button>
                <button type="button" className="host-desk__row-action" disabled={busy} onClick={() => setPending(null)}>Cancel</button>
              </div>
            </div>
          ) : (
            <label className="host-desk__row-action" aria-disabled={full || busy}>
              {full ? "Three photos is the limit" : "Add photo"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                hidden
                disabled={full || busy}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = "";
                  if (file) setPending({ file, alt: "" });
                }}
              />
            </label>
          )}
          {error ? <WorkspaceStatus error>{error}</WorkspaceStatus> : null}
        </>
      )}
    </section>
  );
}
