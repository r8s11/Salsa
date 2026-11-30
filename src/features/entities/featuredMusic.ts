export function featuredMusic(value?: string | null) {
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
      const media = /^(?:\/intl-[a-z-]+)?(\/(?:track|album|playlist)\/[a-zA-Z0-9]{22})$/.exec(path)?.[1];
      return media ? { provider: "Spotify", href: url.origin + media, embed: `${url.origin}/embed${media}` } : null;
    }
    case "soundcloud.com": {
      if (!/^\/[\w-]+\/(?:sets\/[\w-]+|(?!sets$)[\w-]+)$/.test(path)) return null;
      const href = url.origin + path;
      return { provider: "SoundCloud", href, embed: `https://w.soundcloud.com/player/?url=${encodeURIComponent(href)}` };
    }
    case "music.apple.com": {
      if (!/^\/[a-z]{2}\/(?:(?:album|song)\/[\w.~%!$&()*+,;=-]+\/\d+|playlist\/[\w.~%!$&()*+,;=-]+\/pl\.[\w-]+)$/.test(path)) return null;
      const track = url.searchParams.get("i");
      const resource = path + (path.includes("/album/") && track && /^\d+$/.test(track) ? `?i=${track}` : "");
      if ((url.origin + resource).length > 2048) return null;
      return { provider: "Apple Music", href: url.origin + resource, embed: `https://embed.music.apple.com${resource}` };
    }
    case "youtube.com":
    case "www.youtube.com":
    case "m.youtube.com":
    case "youtu.be": {
      const id = url.hostname === "youtu.be" ? path.slice(1) : path === "/watch" ? url.searchParams.get("v") : null;
      if (!id || !/^[\w-]{11}$/.test(id)) return null;
      return { provider: "YouTube", href: `https://www.youtube.com/watch?v=${id}`, embed: `https://www.youtube-nocookie.com/embed/${id}` };
    }
    default: return null;
  }
}
