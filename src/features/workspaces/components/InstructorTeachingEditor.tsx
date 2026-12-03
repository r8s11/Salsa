import { useState, type FormEvent } from "react";
import {
  AUDIENCE_LABELS,
  DELIVERY_LABELS,
  INTAKE_LABELS,
  LEVEL_LABELS,
  PRICE_UNITS,
  PRICE_UNIT_LABELS,
  SERVICE_LABELS,
  TEACHING_LEVELS,
  TEACHING_SERVICES,
  WEEKDAYS,
  formatOfferPrice,
  offerTitle,
  zoneLabel,
  type PriceUnit,
  type TeachingAudience,
  type TeachingDelivery,
  type TeachingLevel,
  type TeachingService,
  type TeachingWindow,
} from "../../entities/model/teaching";
import { useMetros } from "../../metros/hooks/useMetros";
import { errorMessage } from "../hooks/useEntityWorkspace";
import { useDanceStyleOptions } from "../hooks/useDanceStyleOptions";
import {
  useDeleteInstructorOffer,
  useManageInstructorTeaching,
  useSaveInstructorHours,
  useSaveInstructorOffer,
  useSetInstructorIntake,
} from "../hooks/useInstructorTeaching";
import type { InstructorTeachingManage, ManagedTeachingOffer, TeachingOfferInput, WorkspaceRole } from "../model";
import WorkspaceField from "./WorkspaceField";
import "./InstructorTeachingEditor.css";

type OfferDraft = {
  service: TeachingService;
  title: string;
  description: string;
  audience: TeachingAudience;
  delivery: TeachingDelivery;
  levels: TeachingLevel[];
  style_ids: string[];
  metro_slug: string;
  price: string;
  price_currency: string;
  price_unit: PriceUnit | "";
  private_price: string;
  private_notes: string;
};

const EMPTY_OFFER: OfferDraft = {
  service: "private_lesson",
  title: "",
  description: "",
  audience: "private",
  delivery: "in_person",
  levels: [],
  style_ids: [],
  metro_slug: "",
  price: "",
  price_currency: "USD",
  price_unit: "",
  private_price: "",
  private_notes: "",
};

const centsText = (cents: number | null) => (cents === null ? "" : (cents / 100).toFixed(cents % 100 === 0 ? 0 : 2));

function draftFrom(offer: ManagedTeachingOffer): OfferDraft {
  return {
    service: offer.service,
    title: offer.title ?? "",
    description: offer.description ?? "",
    audience: offer.audience,
    delivery: offer.delivery,
    levels: offer.levels,
    style_ids: offer.styles.map((style) => style.id),
    metro_slug: offer.metro_slug ?? "",
    price: centsText(offer.price_cents),
    price_currency: offer.price_currency ?? "USD",
    price_unit: offer.price_unit ?? "",
    private_price: centsText(offer.private_price_cents),
    private_notes: offer.private_notes ?? "",
  };
}

/** "25" or "25.50" -> 2550; empty -> null; anything else -> undefined (invalid). */
function parseCents(value: string): number | null | undefined {
  const text = value.trim();
  if (!text) return null;
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(text)) return undefined;
  return Math.round(Number(text) * 100);
}

function toInput(draft: OfferDraft): { input?: TeachingOfferInput; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const price = parseCents(draft.price);
  const privatePrice = parseCents(draft.private_price);
  if (price === undefined) errors.price = "Enter an amount like 40 or 40.50.";
  if (privatePrice === undefined) errors.private_price = "Enter an amount like 40 or 40.50.";
  if (price !== null && price !== undefined && !draft.price_unit) errors.price_unit = "Choose what the price covers.";
  if (price === null && draft.price_unit) errors.price = "Enter the amount, or clear what it covers.";
  const currency = draft.price_currency.trim().toUpperCase();
  if (price !== null && !/^[A-Z]{3}$/.test(currency)) errors.price_currency = "Use a three-letter code like USD.";
  if (Object.keys(errors).length > 0) return { errors };
  const priced = price !== null && price !== undefined;
  return {
    errors,
    input: {
      service: draft.service,
      title: draft.title.trim() || null,
      description: draft.description.trim() || null,
      audience: draft.audience,
      delivery: draft.delivery,
      levels: draft.levels,
      style_ids: draft.style_ids,
      metro_slug: draft.metro_slug || null,
      price_cents: priced ? price : null,
      price_currency: priced ? currency : null,
      price_unit: priced ? (draft.price_unit as PriceUnit) : null,
      private_price_cents: privatePrice ?? null,
      private_notes: draft.private_notes.trim() || null,
    },
  };
}

const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);

function OfferForm({ instructorId, offer, onDone }: { instructorId: string; offer: ManagedTeachingOffer | null; onDone: () => void }) {
  const [draft, setDraft] = useState<OfferDraft>(offer ? draftFrom(offer) : EMPTY_OFFER);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useSaveInstructorOffer(instructorId);
  const styles = useDanceStyleOptions();
  const { metros } = useMetros();
  const set = <K extends keyof OfferDraft>(key: K, value: OfferDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    const { input, errors: found } = toInput(draft);
    setErrors(found);
    if (!input) return;
    try {
      await save.mutateAsync({ offerId: offer?.id ?? null, input });
      onDone();
    } catch {
      /* The mutation error is shown below. */
    }
  }

  return (
    <form className="ws-form" aria-label={offer ? `Edit ${offerTitle(offer)}` : "New offer"} noValidate onSubmit={submit}>
      <div className="ws-form__grid">
        <WorkspaceField label="Service">
          {(control) => (
            <select {...control} className="admin-select" value={draft.service} onChange={(e) => set("service", e.target.value as TeachingService)}>
              {TEACHING_SERVICES.map((service) => <option key={service} value={service}>{SERVICE_LABELS[service]}</option>)}
            </select>
          )}
        </WorkspaceField>
        <WorkspaceField label="Title" hint="Optional. Leave empty to use the service name.">
          {(control) => <input {...control} className="admin-input" maxLength={120} value={draft.title} onChange={(e) => set("title", e.target.value)} />}
        </WorkspaceField>
        <WorkspaceField label="Private or group">
          {(control) => (
            <select {...control} className="admin-select" value={draft.audience} onChange={(e) => set("audience", e.target.value as TeachingAudience)}>
              {(Object.keys(AUDIENCE_LABELS) as TeachingAudience[]).map((key) => <option key={key} value={key}>{AUDIENCE_LABELS[key]}</option>)}
            </select>
          )}
        </WorkspaceField>
        <WorkspaceField label="Format">
          {(control) => (
            <select {...control} className="admin-select" value={draft.delivery} onChange={(e) => set("delivery", e.target.value as TeachingDelivery)}>
              {(Object.keys(DELIVERY_LABELS) as TeachingDelivery[]).map((key) => <option key={key} value={key}>{DELIVERY_LABELS[key]}</option>)}
            </select>
          )}
        </WorkspaceField>
        <WorkspaceField label="City" hint="Where in-person lessons happen.">
          {(control) => (
            <select {...control} className="admin-select" value={draft.metro_slug} onChange={(e) => set("metro_slug", e.target.value)}>
              <option value="">Not specified</option>
              {metros.map((metro) => <option key={metro.slug} value={metro.slug}>{metro.name}</option>)}
            </select>
          )}
        </WorkspaceField>
        <fieldset className="ws-field ws-field--wide ws-choices">
          <legend>Student levels</legend>
          {TEACHING_LEVELS.map((level) => (
            <label key={level}>
              <input type="checkbox" checked={draft.levels.includes(level)} onChange={() => set("levels", toggle(draft.levels, level))} />
              {LEVEL_LABELS[level]}
            </label>
          ))}
        </fieldset>
        <fieldset className="ws-field ws-field--wide ws-choices">
          <legend>Styles</legend>
          {styles.isError && <p className="ws-field__error">Styles did not load.</p>}
          {(styles.data ?? []).map((style) => (
            <label key={style.id}>
              <input type="checkbox" checked={draft.style_ids.includes(style.id)} onChange={() => set("style_ids", toggle(draft.style_ids, style.id))} />
              {style.name}
            </label>
          ))}
        </fieldset>
        <WorkspaceField label="Description" hint="Optional. Up to 1000 characters." wide>
          {(control) => <textarea {...control} className="admin-input" rows={3} maxLength={1000} value={draft.description} onChange={(e) => set("description", e.target.value)} />}
        </WorkspaceField>
        <WorkspaceField label="Public price" hint="Optional. Leave empty if you do not list a price; students see “Price not listed”." error={errors.price}>
          {(control) => <input {...control} className="admin-input" inputMode="decimal" value={draft.price} onChange={(e) => set("price", e.target.value)} />}
        </WorkspaceField>
        <WorkspaceField label="Currency" error={errors.price_currency}>
          {(control) => <input {...control} className="admin-input" maxLength={3} value={draft.price_currency} onChange={(e) => set("price_currency", e.target.value)} />}
        </WorkspaceField>
        <WorkspaceField label="Price covers" error={errors.price_unit}>
          {(control) => (
            <select {...control} className="admin-select" value={draft.price_unit} onChange={(e) => set("price_unit", e.target.value as PriceUnit | "")}>
              <option value="">Not listed</option>
              {PRICE_UNITS.map((unit) => <option key={unit} value={unit}>{PRICE_UNIT_LABELS[unit]}</option>)}
            </select>
          )}
        </WorkspaceField>
        <WorkspaceField label="Private price" hint="Only your listing team sees this." error={errors.private_price}>
          {(control) => <input {...control} className="admin-input" inputMode="decimal" value={draft.private_price} onChange={(e) => set("private_price", e.target.value)} />}
        </WorkspaceField>
        <WorkspaceField label="Private notes" hint="Only your listing team sees this." wide>
          {(control) => <textarea {...control} className="admin-input" rows={2} maxLength={500} value={draft.private_notes} onChange={(e) => set("private_notes", e.target.value)} />}
        </WorkspaceField>
      </div>
      <div className="ws-form__actions">
        <button type="submit" className="desk__action desk__action--primary" disabled={save.isPending}>
          {save.isPending ? "Saving…" : offer ? "Save offer" : "Add offer"}
        </button>
        <button type="button" className="desk__action" onClick={onDone}>Cancel</button>
        {save.isError && <p className="ws-status ws-status--error" role="alert">{errorMessage(save.error)}</p>}
      </div>
    </form>
  );
}

function Offers({ instructorId, teaching }: { instructorId: string; teaching: InstructorTeachingManage }) {
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const remove = useDeleteInstructorOffer(instructorId);
  return (
    <section className="ws-teaching__part" aria-labelledby="teaching-offers">
      <h2 id="teaching-offers">Offers</h2>
      {teaching.offers.length === 0 && editing !== "new" && <p className="ws-note">No offers yet. Students see nothing about lessons until you add one.</p>}
      <ul className="ws-list">
        {teaching.offers.map((offer) => (
          <li key={offer.id} className={editing === offer.id ? "ws-row ws-row--editing" : "ws-row"}>
            {editing === offer.id ? (
              <OfferForm instructorId={instructorId} offer={offer} onDone={() => setEditing(null)} />
            ) : (
              <>
                <span className="ws-row__mark" aria-hidden="true" />
                <div className="ws-row__body">
                  <p className="ws-row__title">{offerTitle(offer)}</p>
                  <p className="ws-row__meta">
                    {[AUDIENCE_LABELS[offer.audience], DELIVERY_LABELS[offer.delivery], ...offer.levels.map((level) => LEVEL_LABELS[level]), ...offer.styles.map((style) => style.name), offer.metro_name]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  <p className="ws-row__meta">{formatOfferPrice(offer)}</p>
                </div>
                <div className="ws-row__actions">
                  <button type="button" className="desk__action" onClick={() => setEditing(offer.id)}>Edit<span className="sr-only"> {offerTitle(offer)}</span></button>
                  <button type="button" className="desk__action" disabled={remove.isPending} onClick={() => remove.mutate(offer.id)}>
                    Remove<span className="sr-only"> {offerTitle(offer)}</span>
                  </button>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
      {remove.isError && <p className="ws-status ws-status--error" role="alert">{errorMessage(remove.error)}</p>}
      {editing === "new" ? (
        <OfferForm instructorId={instructorId} offer={null} onDone={() => setEditing(null)} />
      ) : (
        <button type="button" className="desk__action" disabled={teaching.offers.length >= 30} onClick={() => setEditing("new")}>Add offer</button>
      )}
    </section>
  );
}

function zoneOptions(current: string): string[] {
  // Intl.supportedValuesOf is ES2022; the app's TS lib is ES2020, so read it defensively.
  const list: unknown = Reflect.get(Intl, "supportedValuesOf");
  const supported = typeof list === "function" ? (list.call(Intl, "timeZone") as string[]) : [];
  const zones = supported.length > 0 ? supported : ["America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles"];
  return current && !zones.includes(current) ? [current, ...zones] : zones;
}

function Hours({ instructorId, teaching }: { instructorId: string; teaching: InstructorTeachingManage }) {
  const [zone, setZone] = useState(teaching.time_zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? "America/New_York");
  const [windows, setWindows] = useState<TeachingWindow[]>(teaching.hours.map((w) => ({ ...w, end: w.end === "24:00" ? "00:00" : w.end })));
  const [saved, setSaved] = useState(false);
  const save = useSaveInstructorHours(instructorId);
  const change = (index: number, patch: Partial<TeachingWindow>) => {
    setSaved(false);
    setWindows((list) => list.map((w, i) => (i === index ? { ...w, ...patch } : w)));
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaved(false);
    try {
      const next = await save.mutateAsync({ timeZone: windows.length > 0 ? zone : teaching.time_zone ?? null, windows });
      setWindows(next.map((w) => ({ ...w, end: w.end === "24:00" ? "00:00" : w.end })));
      setSaved(true);
    } catch {
      /* Shown below; the saved week is unchanged. */
    }
  }

  return (
    <section className="ws-teaching__part" aria-labelledby="teaching-hours">
      <h2 id="teaching-hours">Usual hours</h2>
      <p className="ws-note">When you usually teach. Students read these as typical availability, never as a booked time. Add more than one window on a day if you need to; a window that ends after midnight continues into the next day.</p>
      <form className="ws-form" aria-label="Usual hours" noValidate onSubmit={submit}>
        <WorkspaceField label="Time zone" hint={`Shown to students as “${zoneLabel(zone)}”.`}>
          {(control) => (
            <select {...control} className="admin-select" value={zone} onChange={(e) => { setZone(e.target.value); setSaved(false); }}>
              {zoneOptions(zone).map((option) => <option key={option} value={option}>{zoneLabel(option)}</option>)}
            </select>
          )}
        </WorkspaceField>
        {windows.length === 0 && <p className="ws-note">No hours listed. Students see “Usual hours not listed”.</p>}
        <ul className="ws-list">
          {windows.map((window, index) => (
            <li key={index} className="ws-teaching__window">
              <WorkspaceField label={`Window ${index + 1} day`}>
                {(control) => (
                  <select {...control} className="admin-select" value={window.weekday} onChange={(e) => change(index, { weekday: Number(e.target.value) })}>
                    {WEEKDAYS.map((day, i) => <option key={day} value={i + 1}>{day}</option>)}
                  </select>
                )}
              </WorkspaceField>
              <WorkspaceField label={`Window ${index + 1} starts`}>
                {(control) => <input {...control} type="time" className="admin-input" value={window.start} onChange={(e) => change(index, { start: e.target.value })} />}
              </WorkspaceField>
              <WorkspaceField label={`Window ${index + 1} ends`}>
                {(control) => <input {...control} type="time" className="admin-input" value={window.end} onChange={(e) => change(index, { end: e.target.value })} />}
              </WorkspaceField>
              <button type="button" className="desk__action" onClick={() => { setSaved(false); setWindows((list) => list.filter((_, i) => i !== index)); }}>
                Remove window {index + 1}
              </button>
            </li>
          ))}
        </ul>
        <div className="ws-form__actions">
          <button type="button" className="desk__action" disabled={windows.length >= 42}
            onClick={() => { setSaved(false); setWindows((list) => [...list, { weekday: 1, start: "18:00", end: "20:00" }]); }}>
            Add window
          </button>
          <button type="submit" className="desk__action desk__action--primary" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save hours"}</button>
          {save.isError ? (
            <p className="ws-status ws-status--error" role="alert">{errorMessage(save.error)}</p>
          ) : (
            <p className="ws-status" role="status">{saved ? "Saved." : ""}</p>
          )}
        </div>
      </form>
    </section>
  );
}

function Intake({ instructorId, teaching, role }: { instructorId: string; teaching: InstructorTeachingManage; role: WorkspaceRole }) {
  const set = useSetInstructorIntake(instructorId);
  const open = teaching.intake_effective === "open";
  const canPause = teaching.is_controller || role === "admin";
  return (
    <section className="ws-teaching__part" aria-labelledby="teaching-intake">
      <h2 id="teaching-intake">Inquiries</h2>
      <p className="ws-row__title" role="status">{INTAKE_LABELS[teaching.intake_effective]}</p>
      {!teaching.has_controller ? (
        <p className="ws-note">Inquiries stay off until Salsa Segura verifies the instructor who controls this listing. Owners and managers cannot open them.</p>
      ) : !teaching.is_controller ? (
        <p className="ws-note">Only the verified instructor can accept new inquiries.</p>
      ) : (
        <p className="ws-note">Pausing stops new requests only. The inquiry form arrives in a later update.</p>
      )}
      <div className="ws-form__actions">
        {teaching.is_controller && !open && (
          <button type="button" className="desk__action desk__action--primary" disabled={set.isPending} onClick={() => set.mutate("open")}>Accept new inquiries</button>
        )}
        {canPause && open && (
          <button type="button" className="desk__action" disabled={set.isPending} onClick={() => set.mutate("paused")}>Pause new inquiries</button>
        )}
        {set.isError && <p className="ws-status ws-status--error" role="alert">{errorMessage(set.error)}</p>}
      </div>
    </section>
  );
}

/** Offers, usual hours and intake for an instructor listing, below its profile form. */
export default function InstructorTeachingEditor({ instructorId, role }: { instructorId: string; role: WorkspaceRole }) {
  const teaching = useManageInstructorTeaching(instructorId);
  if (teaching.isPending) return <p className="ws-note">Loading lessons…</p>;
  if (teaching.isError) return <p className="ws-status ws-status--error" role="alert">{errorMessage(teaching.error)}</p>;
  return (
    <div className="ws-teaching">
      <Intake instructorId={instructorId} teaching={teaching.data} role={role} />
      <Offers instructorId={instructorId} teaching={teaching.data} />
      {/* Seeded once from the first read; a save replaces the rows with the server's split week. */}
      <Hours instructorId={instructorId} teaching={teaching.data} />
    </div>
  );
}
