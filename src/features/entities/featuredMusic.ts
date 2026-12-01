export type MusicProvider = "Spotify" | "SoundCloud" | "Apple Music" | "YouTube" | "Mixcloud" | "Bandcamp";

export type MusicLink = {
  provider: MusicProvider;
  /** What the link points at, e.g. "Spotify playlist". */
  kind: string;
  /** Canonical public page; the stored value. */
  href: string;
  /** Provider player URL, or null when the provider has no embed for this link. */
  embed: string | null;
  height: number;
};

const APPLE_SEGMENT = /^\/[a-z]{2}\/(?:(?:album|song)\/[\w.~%!$&()*+,;=-]+\/\d+|playlist\/[\w.~%!$&()*+,;=-]+\/pl\.[\w-]+)$/;

/**
 * Parses one pasted music link into its canonical page and provider player.
 * Only plain https page links are accepted: never embed code, scripts or other
 * schemes. Mirrors public.dj_music_url_is_valid, which re-checks every save.
 */
export function featuredMusic(value?: string | null): MusicLink | null {
  if (!value || value.length > 2048 || !/^https:\/\//i.test(value) || /[\s\\]/.test(value)) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.username || url.password || url.port) return null;
  const path = url.pathname.replace(/\/$/, "");
  switch (url.hostname) {
    case "open.spotify.com": {
      const match = /^(?:\/intl-[a-z-]+)?(\/(track|album|playlist)\/[a-zA-Z0-9]{22})$/.exec(path);
      if (!match) return null;
      return { provider: "Spotify", kind: `Spotify ${match[2]}`, href: url.origin + match[1], embed: `${url.origin}/embed${match[1]}`, height: 352 };
    }
    case "soundcloud.com": {
      if (!/^\/[\w-]+\/(?:sets\/[\w-]+|(?!sets$)[\w-]+)$/.test(path)) return null;
      const href = url.origin + path;
      const kind = path.includes("/sets/") ? "SoundCloud set" : "SoundCloud track";
      return { provider: "SoundCloud", kind, href, embed: `https://w.soundcloud.com/player/?url=${encodeURIComponent(href)}`, height: 166 };
    }
    case "music.apple.com": {
      if (!APPLE_SEGMENT.test(path)) return null;
      const track = url.searchParams.get("i");
      const resource = path + (path.includes("/album/") && track && /^\d+$/.test(track) ? `?i=${track}` : "");
      if ((url.origin + resource).length > 2048) return null;
      const kind = `Apple Music ${resource.split("/")[2] === "song" || resource.includes("?i=") ? "song" : resource.split("/")[2]}`;
      return { provider: "Apple Music", kind, href: url.origin + resource, embed: `https://embed.music.apple.com${resource}`, height: 450 };
    }
    case "youtube.com":
    case "www.youtube.com":
    case "m.youtube.com":
    case "youtu.be": {
      const id = url.hostname === "youtu.be" ? path.slice(1) : path === "/watch" ? url.searchParams.get("v") : null;
      if (!id || !/^[\w-]{11}$/.test(id)) return null;
      return { provider: "YouTube", kind: "YouTube video", href: `https://www.youtube.com/watch?v=${id}`, embed: `https://www.youtube-nocookie.com/embed/${id}`, height: 270 };
    }
    case "mixcloud.com":
    case "www.mixcloud.com":
    case "m.mixcloud.com": {
      if (!/^\/[\w-]+\/[\w-]+$/.test(path)) return null;
      const feed = `${path}/`;
      return {
        provider: "Mixcloud",
        kind: "Mixcloud show",
        href: `https://www.mixcloud.com${feed}`,
        embed: `https://player-widget.mixcloud.com/widget/iframe/?hide_cover=1&feed=${encodeURIComponent(feed)}`,
        height: 120,
      };
    }
    default: {
      // Bandcamp's player needs a numeric album id the page URL does not carry, so it opens on Bandcamp.
      const match = /^([a-z0-9-]+)\.bandcamp\.com$/.exec(url.hostname);
      const media = match && /^\/(album|track)\/[a-z0-9-]+$/.exec(path);
      if (!media) return null;
      return { provider: "Bandcamp", kind: `Bandcamp ${media[1]}`, href: url.origin + path, embed: null, height: 0 };
    }
  }
}
