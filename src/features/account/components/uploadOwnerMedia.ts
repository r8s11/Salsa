import { supabase } from "../../../lib/supabase";
import { PROFILE_MEDIA_BUCKET, profileMediaPublicUrl, withCacheBust } from "../api/profileMedia";

/**
 * Stores one photo in the signed-in person's own folder of the shared public
 * media bucket and returns its versioned public URL.
 *
 * The bucket's insert policy admits an authenticated owner writing under
 * their own uid, which is exactly this path shape. The version query makes a
 * replaced photo fetch fresh instead of serving the cached old one.
 */
export async function uploadOwnerMedia({
  blob,
  ownerId,
  slot,
}: {
  blob: Blob;
  ownerId: string;
  slot: string;
}): Promise<string> {
  const path = `${ownerId}/${slot}.webp`;
  const { error } = await supabase.storage.from(PROFILE_MEDIA_BUCKET).upload(path, blob, {
    contentType: "image/webp",
    upsert: true,
  });
  if (error) {
    throw new Error(
      /row-level security|permission|policy|unauthorized/i.test(error.message)
        ? "You don't have permission to change this photo. Sign in again and try once more."
        : "We couldn't store this photo. Check your connection and try again."
    );
  }
  return withCacheBust(profileMediaPublicUrl(path));
}
