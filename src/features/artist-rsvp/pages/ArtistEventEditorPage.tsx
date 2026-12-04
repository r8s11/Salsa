import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../../contexts/useAuth";
import { useCity } from "../../../contexts/useCity";
import WorkspaceFrame from "../../workspaces/components/WorkspaceFrame";
import EventForm, { CAPABILITIES, type EventFormDraft } from "../../events/components/EventForm";
import EventFlyersField from "../../events/components/EventFlyersField";
import EventResponsibilityChecklist from "../../events/components/EventResponsibilityChecklist";
import EventShareControls from "../../events/components/EventShareControls";
import { buildPublicEventUrl } from "../../events/model/eventSharing";
import { emptyEventResponsibilityAck } from "../../events/model/eventResponsibility";
import { eventFlyerList, flyerPayload } from "../../events/model/eventFlyers";
import { uploadEventFlyers, removeEventFlyer } from "../../events/api/eventFlyers";
import { useHostFlyers, storedFlyerUrls, finalFlyerUrls } from "../../host/hooks/useHostFlyers";
import { buildAdminFormFromEvent, buildEmptyAdminForm } from "../../admin/model/adminEventForm";
import { createArtistEvent, publishArtistEvent, updateArtistEvent } from "../api";
import { useArtistEvent, useArtistEvents, useRefreshArtistRsvp } from "../hooks";
import { artistEventPayload, artistPublishRequirements, requiresArtistRsvp, type ArtistEvent, type ArtistRsvpSettings as Settings } from "../model";
import ArtistRsvpSettings from "../components/ArtistRsvpSettings";
import "../artist-rsvp.css";

function Editor({ artistId, event, userId }: { artistId: string; event?: ArtistEvent; userId: string }) {
  const { city } = useCity();
  const navigate = useNavigate();
  const location = useLocation();
  const refresh = useRefreshArtistRsvp();
  const [draft, setDraft] = useState<EventFormDraft>(() => event ? { ...buildAdminFormFromEvent(event), dance_styles: event.dance_styles ?? [] } : buildEmptyAdminForm(city ?? ""));
  const [settings, setSettings] = useState<Settings>(() => ({ rsvp_enabled: event?.rsvp_enabled ?? false, rsvp_closed: event?.rsvp_closed ?? false, rsvp_limit: event?.rsvp_limit ?? null }));
  const [ack, setAck] = useState(emptyEventResponsibilityAck);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(location.state?.flyerWarning ?? null);
  // What the last save asked for. The message reads the event the server returned,
  // so "published" is never shown for an event that is not public.
  const [outcome, setOutcome] = useState<"saved" | "publish" | null>(location.state?.outcome ?? null);
  const flyers = useHostFlyers(event ? eventFlyerList(event) : []);
  const base = `/host/instructors/${artistId}/events`;
  const canPublish = !event || event.status === "draft";
  const blockers = artistPublishRequirements(draft, settings, ack).filter((item) => !item.met);
  const updateDraft = (value: EventFormDraft) => {
    setDraft(value);
    if (requiresArtistRsvp(value)) setSettings((current) => ({ ...current, rsvp_enabled: true }));
  };
  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const publish = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value === "publish";
    setError(null); setMessage(null); setOutcome(null);
    // The first unmet requirement is the operator's next action. Nothing is
    // written on this path, so the draft is never lost. A draft save does not
    // owe the publication acknowledgements.
    const unmet = artistPublishRequirements(draft, settings, publish ? ack : null).find((item) => !item.met);
    if (unmet) {
      setError(unmet.label);
      if (unmet.focus) e.currentTarget.querySelector<HTMLElement>(unmet.focus)?.focus();
      return;
    }
    setBusy(true);
    try {
      const kept = storedFlyerUrls(flyers.entries);
      const content = { ...draft, image_url: kept[0] ?? "", image_urls: kept };
      let eventId = event?.id;
      let publishFailure: string | null = null;
      if (eventId) {
        await updateArtistEvent(eventId, artistEventPayload(content, settings, true));
        // The changes are saved; a refused publish leaves a private draft, not a lost one.
        if (publish) {
          try { await publishArtistEvent(eventId, ack); }
          catch (failure) { publishFailure = failure instanceof Error ? failure.message : "Please try again."; }
        }
      } else {
        eventId = await createArtistEvent(artistId, { ...artistEventPayload(content, settings), ...(publish ? { publication_ack: ack } : {}) }, publish);
      }
      let warning: string | null = null;
      let urls = kept;
      const files = flyers.entries.flatMap((entry) => entry.file ? [entry.file] : []);
      if (files.length) {
        try {
          const uploaded = await uploadEventFlyers({ files, ownerId: userId, eventId });
          const added = uploaded.map((item) => item.url);
          urls = finalFlyerUrls(flyers.entries, added);
          try { await updateArtistEvent(eventId, flyerPayload(urls)); }
          catch { await Promise.allSettled(added.map(removeEventFlyer)); urls = kept; warning = "Event saved, but we couldn’t attach the flyers. Add them again from this event."; }
        } catch { warning = "Event saved, but we couldn’t upload the flyers. Add them again from this event."; }
      }
      const removed = event ? eventFlyerList(event).filter((url) => !kept.includes(url)) : [];
      await Promise.allSettled(removed.map(removeEventFlyer));
      flyers.reset(urls);
      setDraft((value) => ({ ...value, image_urls: urls, image_url: urls[0] ?? "" }));
      await refresh();
      const result = publish && !publishFailure ? "publish" : "saved";
      if (!event) navigate(`${base}/${eventId}`, { state: { outcome: result, ...(warning ? { flyerWarning: warning } : {}) } });
      else {
        setOutcome(result);
        setMessage(warning);
        if (publishFailure) setError(`Your changes are saved and the event is still a private draft. Publishing failed: ${publishFailure}`);
      }
    } catch (failure) { setError(failure instanceof Error ? failure.message : "We couldn’t save this event. Please try again."); }
    finally { setBusy(false); }
  };
  return <section className="artist-rsvp-operator">
    <Link to={base}>← Artist events</Link>
    <header className="artist-rsvp-heading"><div><h2>{event ? "Edit artist event" : "Create artist event"}</h2><p>{event?.status === "approved" ? "Published event" : "Private draft until you publish"}. One dated event; no recurring registration.</p></div>{event?.rsvp_enabled && <Link to={`${base}/${event.id}/rsvps`}>Manage RSVPs</Link>}</header>
    {error && <p role="alert" className="admin-banner admin-banner--error">{error}</p>}
    {message && <p role="status">{message}</p>}
    {outcome && (
      <p role="status">
        {outcome === "publish"
          ? event?.status === "approved"
            ? "Event published. It is live on SalsaSegura."
            : "We couldn’t confirm the event is public yet. Refresh this page to check before sharing."
          : event?.status === "approved"
            ? "Changes saved to the published event."
            : "Draft saved. It stays private until you publish."}
      </p>
    )}
    <form onSubmit={save} className="admin-card artist-event-editor" noValidate>
      <fieldset disabled={busy} className="artist-rsvp-fields">
        <EventForm draft={draft} onChange={updateDraft} capabilities={{ ...CAPABILITIES.organizerCreate, recurrence: false }} renderRsvpField={() => <ArtistRsvpSettings draft={draft} settings={settings} onChange={setSettings} hasSignups={(event?.rsvp_state_version ?? 0) > 0} onLinkChange={(link) => setDraft({ ...draft, rsvp_link: link })} />} renderFlyerField={() => <EventFlyersField items={flyers.items} onAddFiles={flyers.addFiles} onRemove={flyers.remove} onMove={flyers.move} disabled={busy} />} />
        {canPublish && (
          <div className="artist-publish">
            <h3>Publish requirements</h3>
            {blockers.length === 0 ? (
              <p>Everything is set. Publish when you are ready.</p>
            ) : (
              <ul className="artist-publish__list">
                {blockers.map((item, index) => (
                  <li
                    key={item.key}
                    className={index === 0 ? "artist-publish__item artist-publish__item--next" : "artist-publish__item"}
                  >
                    {item.label}
                  </li>
                ))}
              </ul>
            )}
            <EventResponsibilityChecklist value={ack} onChange={setAck} disabled={busy} />
          </div>
        )}
        {event?.rsvp_enabled && <p>Date/time changes notify current guests. Cancellation withdraws artist acceptances. Delivered email cannot be recalled.</p>}
        <div className="artist-rsvp-actions"><button className="admin-btn admin-btn--secondary" type="submit" value="draft" disabled={busy}>{busy ? "Saving…" : event?.status === "approved" ? "Save changes" : "Save draft"}</button>{canPublish && <button className="admin-btn admin-btn--primary" type="submit" value="publish" disabled={busy}>Publish event</button>}</div>
      </fieldset>
    </form>
    {event?.status === "approved" && <><Link to={`/events/${event.slug || event.id}`}>View public event</Link><EventShareControls url={buildPublicEventUrl(event.slug || event.id)} title={event.title} location={event.location} /></>}
  </section>;
}

export default function ArtistEventEditorPage() {
  const { id = "", eventId = "" } = useParams();
  const { user } = useAuth();
  const detail = useArtistEvent(id, eventId);
  const list = useArtistEvents(eventId ? "" : id);
  const query = eventId ? detail : list;
  return <WorkspaceFrame kind="instructor" id={id} section={eventId ? "Edit event" : "Create event"}>{() => !user ? <p role="alert">Sign in again to open artist events.</p> : query.isPending ? <p role="status">Checking artist event access…</p> : query.error ? <p role="alert">{query.error.message}</p> : <Editor key={`${user.id}:${id}:${eventId}`} artistId={id} event={eventId ? detail.data : undefined} userId={user.id} />}</WorkspaceFrame>;
}
