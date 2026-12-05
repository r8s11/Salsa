import type { ProfileVideo, ProfileVideoProvider } from "../../model";

/** Mirrors public.instructor_videos_save: https only, canonical host, id shape. */
export function parseVideoLink(value: string): { provider: ProfileVideoProvider; video_id: string } | null {
  const raw = value.trim();
  if (!raw || raw.length > 512 || !/^https:\/\//i.test(raw) || /[\s\\]/.test(raw)) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.username || url.password || url.port || url.hash) return null;
  const host = url.hostname.toLowerCase();
  const path = url.pathname;
  const isYoutube = ["youtube.com", "www.youtube.com", "m.youtube.com"].includes(host);
  if (url.search && !isYoutube) return null;
  if (host === "youtu.be") {
    const id = path.slice(1);
    return /^[A-Za-z0-9_-]{1,40}$/.test(id) ? { provider: "youtube", video_id: id } : null;
  }
  if (isYoutube) {
    const match = /^\/(?:watch|embed|shorts)\/([A-Za-z0-9_-]{1,40})$/.exec(path);
    if (match) return { provider: "youtube", video_id: match[1] };
    const v = url.searchParams.get("v");
    if (path === "/watch" && v && /^[A-Za-z0-9_-]{1,40}$/.test(v)) return { provider: "youtube", video_id: v };
    return null;
  }
  if (["vimeo.com", "www.vimeo.com", "player.vimeo.com"].includes(host)) {
    const match = /^\/(?:video\/)?(\d{1,40})$/.exec(path);
    return match ? { provider: "vimeo", video_id: match[1] } : null;
  }
  return null;
}

export function videoKey(video: Pick<ProfileVideo, "provider" | "video_id">): string {
  return `${video.provider}/${video.video_id}`;
}