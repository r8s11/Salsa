import { supabase } from "../../../lib/supabase";
import { normalizeToWebp, validateProfileImage, withCacheBust } from "../../account/api/profileMedia";
import type { ManagedKind } from "../model";

export const ENTITY_IMAGES_BUCKET = "entity-images";

/**
 * Stores one listing photo and returns its public URL.
 *
 * The object key is content-addressed (a random id per upload), so a
 * replacement never changes the URL of an older photo still shown elsewhere,
 * and a stale CDN entry can never serve the wrong image under the same key.
 * The bucket's insert policy authorizes the caller by the `<kind>/<id>`
 * prefix against their workspace role, so the client chooses no authority.
 */
export async function uploadEntityImage(
  kind: ManagedKind,
  entityId: string,
  file: File,
  folder: string
): Promise<string> {
  const invalid = validateProfileImage(file);
  if (invalid) throw new Error(invalid);
  const blob = await normalizeToWebp(file, 1600, 1000);
  const path = `${kind}/${entityId}/${folder}/${crypto.randomUUID()}.webp`;
  const { error } = await supabase.storage
    .from(ENTITY_IMAGES_BUCKET)
    .upload(path, blob, { contentType: "image/webp", upsert: false });
  if (error) {
    throw new Error(
      /row-level security|permission|policy|unauthorized/i.test(error.message)
        ? "You don't have permission to change this photo. Sign in again and try once more."
        : "We couldn't store this photo. Check your connection and try again."
    );
  }
  const { data } = supabase.storage.from(ENTITY_IMAGES_BUCKET).getPublicUrl(path);
  return withCacheBust(data.publicUrl);
}
