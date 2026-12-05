import { supabase } from "../../../lib/supabase";
import { prepareDjPhoto } from "./djMedia";

/** Re-encodes on the client, then uploads to the instructor image function. */
export async function uploadInstructorPhoto(instructorId: string, slot: "portrait" | "cover", photo: File): Promise<string> {
  const prepared = await prepareDjPhoto(photo);
  const { data, error } = await supabase.functions.invoke("instructor-profile-photo", {
    body: prepared,
    headers: { "Content-Type": "image/jpeg", "x-instructor-id": instructorId, "x-photo-slot": slot },
  });
  if (error || typeof data?.url !== "string") throw Error("Photo upload failed. Check your access and try again.");
  return data.url as string;
}