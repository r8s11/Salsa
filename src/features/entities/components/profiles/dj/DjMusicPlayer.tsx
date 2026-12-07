import { useState } from "react";
import { ArrowUpRight, Disc3, Music2, Play } from "lucide-react";
import { featuredMusic, type MusicLink } from "../../../model/dj/featuredMusic";
import EmptyBlock from "../../../profile-kit/EmptyBlock";
import ProfileSection from "../../../profile-kit/ProfileSection";

/** Provider players get scripts and their own origin, never top-level navigation. */
const PLAYER_SANDBOX = "allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation";

function trackList(links: readonly (string | null | undefined)[]): MusicLink[] {
  const seen = new Set<string>();
  return links.flatMap((link) => {
    const music = featuredMusic(link);
    if (!music || seen.has(music.href)) return [];
    seen.add(music.href);
    return [music];
  });
}

/**
 * "On My Turntable": up to six saved music links. Nothing loads from a provider
 * until the visitor asks for that player, and nothing autoplays.
 */
export function DjMusicPlayer({ links, onPlay }: { links: readonly (string | null | undefined)[]; onPlay?: () => void }) {
  const tracks = trackList(links);
  const [selected, setSelected] = useState(0);
  const [loaded, setLoaded] = useState<string>();
  const selectionNote = <span className="pf-muted">Selected by the DJ</span>;
  if (tracks.length === 0) {
    return (
      <ProfileSection id="dj-music" title="On my turntable" aside={selectionNote}>
        <EmptyBlock icon={<Music2 size={20} />} title="No track on the turntable" text="This DJ hasn't shared a music link." />
      </ProfileSection>
    );
  }
  const current = tracks[Math.min(selected, tracks.length - 1)];
  const labels = tracks.map((track, index) => {
    const repeat = tracks.slice(0, index).filter((other) => other.kind === track.kind).length;
    return repeat ? `${track.kind} ${repeat + 1}` : track.kind;
  });

  return (
    <ProfileSection id="dj-music" title="On my turntable" aside={selectionNote}>
      <div className="dj-retro__panel dj-retro__music">
        {tracks.length > 1 && (
          <div className="dj-retro__records" role="group" aria-label="Choose a record">
            {tracks.map((track, index) => (
              <button key={track.href} type="button" aria-pressed={track === current} onClick={() => setSelected(index)}>
                {labels[index]}
              </button>
            ))}
          </div>
        )}
        {current.embed && loaded === current.embed ? (
          <iframe
            src={current.embed}
            title={`${current.provider} music player`}
            width="480"
            height={current.height}
            data-provider={current.provider}
            allow="encrypted-media; fullscreen; picture-in-picture"
            sandbox={PLAYER_SANDBOX}
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : current.embed ? (
          <button type="button" className="dj-retro__load" onClick={() => { setLoaded(current.embed ?? undefined); onPlay?.(); }}>
            <Disc3 size={48} aria-hidden="true" />
            <span>
              Load {current.provider} player
              <small>{labels[tracks.indexOf(current)]}</small>
            </span>
            <Play size={20} aria-hidden="true" />
          </button>
        ) : (
          <a className="dj-retro__load" href={current.href} target="_blank" rel="noopener noreferrer" onClick={onPlay}>
            <Disc3 size={48} aria-hidden="true" />
            <span>
              Listen on {current.provider}
              <small>{labels[tracks.indexOf(current)]} · opens in a new tab</small>
            </span>
            <ArrowUpRight size={20} aria-hidden="true" />
          </a>
        )}
        {current.embed && (
          <a className="pf-link dj-retro__open" href={current.href} target="_blank" rel="noopener noreferrer" onClick={onPlay}>
            Open on {current.provider} <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        )}
        <p className="pf-muted djp__none">Nothing plays until you press play.</p>
      </div>
    </ProfileSection>
  );
}
