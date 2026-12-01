import { useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { TOP_FRIEND_LABELS, topFriendHref, type TopFriend } from "../../entities/model";
import { errorMessage, useSaveTopFriends, useTopFriendSearch } from "../hooks/useEntityWorkspace";
import type { DjProfile, TopFriendInput, WorkspaceTopFriend } from "../model";
import WorkspaceField from "./WorkspaceField";

const POSITIONS = [1, 2, 3, 4, 5, 6, 7] as const;

type Candidate = Omit<TopFriend, "position">;
type Slots = Record<number, Candidate | null>;

/** Saved picks by position; picks that stopped being public are left out, so a save drops them. */
function slotsFrom(saved: WorkspaceTopFriend[] | undefined): Slots {
  const slots: Slots = {};
  for (const position of POSITIONS) slots[position] = null;
  for (const friend of saved ?? []) {
    if (friend.available && friend.name && friend.slug) {
      slots[friend.position] = { kind: friend.kind, id: friend.id, name: friend.name, slug: friend.slug, image_url: friend.image_url ?? null };
    }
  }
  return slots;
}

const sameFriend = (a: Candidate, b: Candidate) => a.kind === b.kind && (a.kind === "member" ? a.slug.toLowerCase() === b.slug.toLowerCase() : a.id === b.id);

function toInput(slots: Slots): TopFriendInput[] {
  return POSITIONS.flatMap((position) => {
    const pick = slots[position];
    if (!pick) return [];
    return [pick.kind === "member" ? { position, kind: pick.kind, username: pick.slug } : { position, kind: pick.kind, id: pick.id }];
  });
}

/**
 * The Top 7 on a DJ's public page: seven numbered spots, each an existing
 * public profile. Spots keep their number, so a pick at #5 stays #5 even when
 * earlier spots are empty. Nothing changes publicly until Save.
 */
export default function DjTopSevenEditor({ dj }: { dj: DjProfile }) {
  const save = useSaveTopFriends(dj.id);
  const [slots, setSlots] = useState<Slots>(() => slotsFrom(dj.top_friends));
  const [dirty, setDirty] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState("");
  const search = useTopFriendSearch(dj.id, submitted);
  const unavailable = (dj.top_friends ?? []).filter((friend) => !friend.available);
  const openSpot = POSITIONS.find((position) => !slots[position]);

  const change = (next: Slots, message: string) => {
    setSlots(next);
    setDirty(true);
    setAnnouncement(message);
    save.reset();
  };

  const move = (position: number, delta: -1 | 1) => {
    const target = position + delta;
    const pick = slots[position];
    if (!pick || target < 1 || target > 7) return;
    change({ ...slots, [position]: slots[target], [target]: pick }, `${pick.name} moved to #${target}.`);
  };

  const add = (pick: Candidate) => {
    if (!openSpot) return;
    change({ ...slots, [openSpot]: pick }, `${pick.name} added at #${openSpot}.`);
  };

  const remove = (position: number) => {
    const pick = slots[position];
    if (!pick) return;
    change({ ...slots, [position]: null }, `${pick.name} removed from #${position}.`);
  };

  const runSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(query.trim());
  };

  const persist = async () => {
    try {
      await save.mutateAsync(toInput(slots));
      setDirty(false);
      setAnnouncement("Top 7 saved.");
    } catch {
      // The server's words render below the button.
    }
  };

  const results = (search.data ?? []).filter((result) => !(result.kind === "dj" && result.id === dj.id));

  return (
    <section className="ws-top7" aria-labelledby="ws-top7-title">
      <h2 id="ws-top7-title">Top 7</h2>
      <p className="ws-note">
        Pick up to seven Salsa Segura profiles: DJs, artists, instructors, schools, organizers, venues, or members
        with a public profile. They show on your page in this order.
      </p>
      {unavailable.length > 0 && (
        <p className="ws-note" role="status">
          {unavailable.length === 1 ? "One saved pick is" : `${unavailable.length} saved picks are`} no longer public
          (#{unavailable.map((friend) => friend.position).join(", #")}). Saving removes{" "}
          {unavailable.length === 1 ? "it" : "them"}.
        </p>
      )}

      <ol className="ws-top7__slots">
        {POSITIONS.map((position) => {
          const pick = slots[position];
          return (
            <li key={position} className={`ws-top7__slot${pick ? "" : " ws-top7__slot--empty"}`}>
              <span className="ws-top7__rank">#{position}</span>
              {pick ? (
                <>
                  <span className="ws-top7__pick">
                    <a href={topFriendHref(pick)} target="_blank" rel="noopener noreferrer">{pick.name}</a>
                    <span>{TOP_FRIEND_LABELS[pick.kind]}</span>
                  </span>
                  <span className="ws-row__move">
                    <button type="button" className="desk__action ws-row__icon" aria-label={`Move ${pick.name} up`} disabled={position === 1} onClick={() => move(position, -1)}>
                      <ArrowUp size={15} aria-hidden />
                    </button>
                    <button type="button" className="desk__action ws-row__icon" aria-label={`Move ${pick.name} down`} disabled={position === 7} onClick={() => move(position, 1)}>
                      <ArrowDown size={15} aria-hidden />
                    </button>
                  </span>
                  <button type="button" className="desk__action" aria-label={`Remove ${pick.name}`} onClick={() => remove(position)}>
                    Remove
                  </button>
                </>
              ) : (
                <span className="ws-top7__pick">Open spot</span>
              )}
            </li>
          );
        })}
      </ol>

      <form className="ws-top7__search" role="search" onSubmit={runSearch}>
        <WorkspaceField label="Find a profile" hint="Search by name, or type a member’s exact @username.">
          {(control) => (
            <input {...control} className="admin-input" type="search" value={query} maxLength={80} onChange={(event) => setQuery(event.target.value)} />
          )}
        </WorkspaceField>
        <button type="submit" className="desk__action" disabled={query.trim().length < 2}>
          Search
        </button>
      </form>

      {submitted.length >= 2 && (
        <div className="ws-top7__results" aria-live="polite">
          {search.isPending ? (
            <p className="ws-note">Searching…</p>
          ) : search.isError ? (
            <p className="ws-status ws-status--error" role="alert">{errorMessage(search.error)}</p>
          ) : results.length === 0 ? (
            <p className="ws-note">No public profiles match “{submitted}”.</p>
          ) : (
            <ul>
              {results.map((result) => {
                const already = POSITIONS.some((position) => { const slot = slots[position]; return slot !== null && sameFriend(slot, result); });
                return (
                  <li key={`${result.kind}:${result.id ?? result.slug}`}>
                    <span className="ws-top7__pick">
                      <strong>{result.name}</strong>
                      <span>{TOP_FRIEND_LABELS[result.kind]}{result.kind === "member" ? ` · @${result.slug}` : ""}</span>
                    </span>
                    <button type="button" className="desk__action" disabled={already || !openSpot} onClick={() => add(result)}>
                      {already ? "In your Top 7" : openSpot ? `Add at #${openSpot}` : "Top 7 is full"}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      <div className="ws-form__actions">
        <button type="button" className="desk__action desk__action--primary" disabled={save.isPending || (!dirty && unavailable.length === 0)} onClick={() => void persist()}>
          {save.isPending ? "Saving…" : "Save Top 7"}
        </button>
        {save.isError ? (
          <p className="ws-status ws-status--error" role="alert">{errorMessage(save.error)}</p>
        ) : (
          <p className="ws-status" role="status">{announcement}</p>
        )}
      </div>
    </section>
  );
}
