import { useState } from "react";
import { ArrowUpRight, Disc3, Play } from "lucide-react";
import { featuredMusic } from "../featuredMusic";

export function DjMusicPlayer({ url }: { url?: string | null }) {
  const music = featuredMusic(url);
  const [loaded, setLoaded] = useState<string>();
  if (!music) return null;
  return (
    <section className="dj-retro__panel dj-retro__music" aria-labelledby="dj-music">
      <h2 id="dj-music">Featured music</h2>
      {loaded === music.embed ? (
        <iframe src={music.embed} title={`${music.provider} music player`} width="480" height={music.provider === "Apple Music" ? 450 : music.provider === "Spotify" ? 352 : 240}
          allow="encrypted-media; fullscreen" referrerPolicy="strict-origin-when-cross-origin" />
      ) : (
        <button type="button" className="dj-retro__load" onClick={() => setLoaded(music.embed)}>
          <Disc3 size={48} aria-hidden="true" /><span>Load {music.provider} player</span><Play size={20} aria-hidden="true" />
        </button>
      )}
      <a href={music.href} target="_blank" rel="noopener noreferrer">Open on {music.provider} <ArrowUpRight size={14} aria-hidden="true" /></a>
    </section>
  );
}
