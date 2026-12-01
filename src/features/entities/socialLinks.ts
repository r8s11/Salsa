export const SOCIAL_NETWORKS = [
  { key: "facebook", label: "Facebook", example: "https://www.facebook.com/yourpage" },
  { key: "tiktok", label: "TikTok", example: "https://www.tiktok.com/@you" },
  { key: "youtube", label: "YouTube", example: "https://www.youtube.com/@you" },
  { key: "soundcloud", label: "SoundCloud", example: "https://soundcloud.com/you" },
  { key: "mixcloud", label: "Mixcloud", example: "https://www.mixcloud.com/you/" },
  { key: "spotify", label: "Spotify", example: "https://open.spotify.com/artist/…" },
  { key: "apple_music", label: "Apple Music", example: "https://music.apple.com/us/artist/you/123" },
  { key: "bandcamp", label: "Bandcamp", example: "https://you.bandcamp.com" },
] as const;

export type SocialNetwork = (typeof SOCIAL_NETWORKS)[number]["key"];
export type SocialLinks = Partial<Record<SocialNetwork, string>>;

/** Same patterns as public.dj_social_links_are_valid, which re-checks every save. */
const CANONICAL: Record<SocialNetwork, RegExp> = {
  facebook: /^https:\/\/www\.facebook\.com\/([A-Za-z0-9.]{5,}|profile\.php\?id=[0-9]+)$/,
  tiktok: /^https:\/\/www\.tiktok\.com\/@[A-Za-z0-9._]{2,24}$/,
  youtube: /^https:\/\/www\.youtube\.com\/(@[A-Za-z0-9._-]{3,30}|channel\/UC[A-Za-z0-9_-]{22}|c\/[A-Za-z0-9._-]+|user\/[A-Za-z0-9]+)$/,
  soundcloud: /^https:\/\/soundcloud\.com\/[A-Za-z0-9_-]+$/,
  mixcloud: /^https:\/\/www\.mixcloud\.com\/[A-Za-z0-9_-]+\/$/,
  spotify: /^https:\/\/open\.spotify\.com\/(artist|user)\/[A-Za-z0-9._-]+$/,
  apple_music: /^https:\/\/music\.apple\.com\/[a-z]{2}\/(artist|curator)\/[A-Za-z0-9._~%-]+\/[0-9]+$/,
  bandcamp: /^https:\/\/[a-z0-9-]+\.bandcamp\.com$/,
};

const HOSTS: Record<SocialNetwork, (host: string) => string | null> = {
  facebook: (host) => (/^(www\.|m\.)?facebook\.com$/.test(host) ? "www.facebook.com" : null),
  tiktok: (host) => (/^(www\.|m\.)?tiktok\.com$/.test(host) ? "www.tiktok.com" : null),
  youtube: (host) => (/^(www\.|m\.)?youtube\.com$/.test(host) ? "www.youtube.com" : null),
  soundcloud: (host) => (/^(www\.|m\.)?soundcloud\.com$/.test(host) ? "soundcloud.com" : null),
  mixcloud: (host) => (/^(www\.|m\.)?mixcloud\.com$/.test(host) ? "www.mixcloud.com" : null),
  spotify: (host) => (host === "open.spotify.com" ? host : null),
  apple_music: (host) => (host === "music.apple.com" ? host : null),
  bandcamp: (host) => (/^[a-z0-9-]+\.bandcamp\.com$/.test(host) && host !== "www.bandcamp.com" ? host : null),
};

/** The canonical profile link for one network, or null when the paste is not a profile on that site. */
export function socialLink(network: SocialNetwork, value: string): string | null {
  const raw = value.trim();
  if (!raw || raw.length > 512 || !/^https:\/\//i.test(raw) || /[\s\\]/.test(raw)) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.username || url.password || url.port) return null;
  const host = HOSTS[network](url.hostname);
  if (!host) return null;
  let path = url.pathname.replace(/\/+$/, "");
  if (network === "spotify") path = path.replace(/^\/intl-[a-z-]+/, "");
  if (network === "mixcloud") path += "/";
  const query = network === "facebook" && path === "/profile.php" && url.searchParams.get("id") ? `?id=${url.searchParams.get("id")}` : "";
  const canonical = `https://${host}${path}${query}`;
  return CANONICAL[network].test(canonical) ? canonical : null;
}

/** Saved links in display order, skipping anything the page should not link to. */
export function socialLinkList(links: SocialLinks | null | undefined): { key: SocialNetwork; label: string; href: string }[] {
  if (!links) return [];
  return SOCIAL_NETWORKS.flatMap(({ key, label }) => {
    const href = links[key];
    return href && CANONICAL[key].test(href) ? [{ key, label, href }] : [];
  });
}
