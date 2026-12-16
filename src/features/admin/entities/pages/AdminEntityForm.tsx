import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { TriangleAlert } from "lucide-react";
import type { Dispatch, FormEvent, RefObject, SetStateAction } from "react";
import type { UseMutateAsyncFunction } from "@tanstack/react-query";
import AdminField from "../../components/common/AdminField";
import AdminEntitySelect from "../components/AdminEntitySelect";
import { entityAdminPath, findEntityDuplicates, identityName, slugPreview, statusText, type EntityKind, type EntityStatus } from "../model";
import { NYC_SUBLOCATIONS } from "../../../metros/model/sublocation";
import AdminEntityImageField from "../components/AdminEntityImageField";
import type { EntityForm, AdminEntityRow } from "../model";
import type { Metro } from "../../../metros/model/metro";
import type { VenueRow } from "../../model/venuesQuery";
import type { PendingAction } from "./AdminEntityDetailPage";

export interface AdminEntityFormProps {
  formRef: RefObject<HTMLFormElement | null>;
  submit: (event: FormEvent<HTMLFormElement>) => void;
  savingEntity: boolean;
  validationError: { field: string; message: string; } | null;
  setValidationError: Dispatch<SetStateAction<{ field: string; message: string } | null>>;
  fieldError: (field: string) => string | undefined;
  labels: { singular: string; plural: string };
  nameInput: RefObject<HTMLInputElement | null>;
  form: EntityForm;
  update: (field: keyof EntityForm, value: string) => void;
  creating: boolean;
  current: AdminEntityRow | null;
  kind: EntityKind;
  setForm: Dispatch<SetStateAction<EntityForm>>;
  unregisteredCity: string | null;
  cityOptions: Metro[];
  located: boolean;
  venues: VenueRow[];
  organizers: AdminEntityRow[];
  /** This kind's directory rows, matched as the operator types to catch a second record for the same entity. */
  duplicates: AdminEntityRow[];
  /** Instructor only: active schools offered for the organization field. */
  schools?: AdminEntityRow[];
  /** Public path prefix for a kind, so a duplicate can be opened in a new view. */
  entityPath: string;
  image: { file: File | null; choose: (next: File | null) => void; clear: () => void; resolve: (currentUrl: string) => Promise<string>; };
  setImageError: Dispatch<SetStateAction<string | null>>;
  pendingAction: PendingAction;
  imageError: string | null;
  /** Create mode: stages the current form without saving, for entering several records in a row. */
  onStage?: () => void;
  /** How many entities are staged. When any are, the primary action creates the whole queue. */
  stagedCount?: number;
  onCreateAll?: () => void;
  /** The save error is cleared by the page before it renders the form's alert. */
  actions: { save: UseMutateAsyncFunction<AdminEntityRow, Error, { id: string | null; payload: Record<string, unknown>; }, unknown>; isSaving: boolean; error: string | null };
  cancelEdit: () => void;
}

export function AdminEntityForm({ formRef, submit, savingEntity, validationError, setValidationError, fieldError, labels, nameInput, form, update, creating, current, kind, setForm, unregisteredCity, cityOptions, located, venues, organizers, duplicates, schools, entityPath, image, setImageError, pendingAction, imageError, onStage, stagedCount = 0, onCreateAll, actions, cancelEdit }: AdminEntityFormProps) {
  const [copiedSlug, setCopiedSlug] = useState(false);
  const copiedTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(copiedTimer.current), []);
  const slugLocked = !creating && Boolean(current?.slug);
  const matches = useMemo(
    () => (creating ? findEntityDuplicates(duplicates, form, current?.id) : []),
    [creating, duplicates, form, current?.id]
  );
  const effectiveSlug = form.slug.trim() || slugPreview(form.name);
  // The instructor's organization is the school it teaches at; the same identity match as the
  // duplicate radar (case, accents and extra spaces ignored) earns its record link.
  const chosenSchool = schools?.find((school) => identityName(school.name) === identityName(form.organization));
  // A matched school lends its facts to the new instructor; each is one click and only fills an empty field.
  // City is not offered: an instructor's city is a metro slug, while a school's is a free-text locality,
  // so copying it would write an unregistered value into a select.
  const schoolFills = chosenSchool ? ([
    ["website", "Website", chosenSchool.website],
    ["instagram", "Instagram", chosenSchool.instagram],
  ] as const).filter(([field, , value]) => value && !String(form[field] ?? "").trim()) : [];
  const copySlug = async () => {
    try {
      await navigator.clipboard.writeText(form.slug);
      setCopiedSlug(true);
      window.clearTimeout(copiedTimer.current);
      copiedTimer.current = window.setTimeout(() => setCopiedSlug(false), 2000);
    } catch {
      setCopiedSlug(false);
    }
  };
  return (
    <form ref={formRef} className="admin-card admin-form admin-entity-page__form" onSubmit={submit} noValidate aria-busy={savingEntity || undefined}
      onChange={(event) => {
        if (validationError && (event.target as HTMLElement).id === `entity-${validationError.field}`) setValidationError(null);
      }}>
    <fieldset className="admin-form__fieldset">
      <legend>Identity</legend>
      <AdminField htmlFor="entity-name" label="Name" error={fieldError("name")}><input ref={nameInput} id="entity-name" className="admin-input" value={form.name} onChange={(event) => update("name", event.target.value)} required /></AdminField>
      <div className="admin-entity-page__form-row">
        <AdminField htmlFor="entity-slug" label="Public URL slug" error={fieldError("slug")} helper={slugLocked ? "This existing public URL is stable and cannot be changed." : effectiveSlug ? <>Public URL: <span className="admin-entity-page__ident">/{effectiveSlug}</span></> : "Leave blank to generate a URL slug from the name."}>
          <span className="admin-entity-page__slug-input">
            <input id="entity-slug" className="admin-input admin-entity-page__ident-input" value={form.slug ?? ""} onChange={(event) => update("slug", event.target.value)} readOnly={slugLocked} />
            {slugLocked && form.slug && <button type="button" className="admin-btn admin-btn--ghost admin-btn--sm admin-entity-page__copy" onClick={() => void copySlug()}><span className="admin-entity-page__copy-label">{copiedSlug ? "Copied" : "Copy"}</span></button>}
            <span role="status" className="admin-visually-hidden">{copiedSlug ? "Public URL slug copied." : ""}</span>
          </span>
        </AdminField>
        <AdminField htmlFor="entity-status" label="Status"><AdminEntitySelect id="entity-status" value={form.status} onChange={(event) => update("status", event.target.value as EntityStatus)}><option value="active">Active</option><option value="needs_review">Needs review</option>{kind === "organizer" && <option value="suspended">Suspended</option>}<option value="archived">Archived</option></AdminEntitySelect></AdminField>
      </div>
    </fieldset>

    {matches.length > 0 && (
      <div className="admin-banner admin-banner--warning admin-entity-page__duplicates" role="status">
        <p><TriangleAlert size={16} aria-hidden="true" /> Possible {matches.length === 1 ? "duplicate" : "duplicates"}:</p>
        <ul>
          {matches.slice(0, 3).map((row) => (
            <li key={row.id}>
              <Link to={`${entityPath}/${row.id}`} target="_blank" rel="noreferrer">{row.name}<span className="admin-visually-hidden"> (opens in a new tab)</span></Link>
              <span>{row.city ? ` · ${cityOptions.find((metro) => metro.slug === row.city)?.name ?? row.city}` : ""} · {statusText(row.status)}</span>
            </li>
          ))}
        </ul>
        {matches.length > 3 && <p className="admin-form__helper">{matches.length - 3} more {matches.length - 3 === 1 ? "match is" : "matches are"} not shown.</p>}
        <p className="admin-form__helper">Open the existing record and edit it instead, unless this is a different {labels.singular.toLowerCase()}.</p>
      </div>
    )}

    {kind === "instructor" && schools && (
      <fieldset className="admin-form__fieldset">
        <legend>School</legend>
        <AdminField htmlFor="entity-organization" label="School / organization"
          helper={chosenSchool
            ? "Matches an existing school. Its formal affiliation is confirmed in the school's relationship workflow."
            : form.organization.trim()
              ? "No active school has this exact name; it is saved as free text."
              : "Start typing to pick an existing school, or type a new one."}>
          <input id="entity-organization" className="admin-input" list="entity-school-options" value={form.organization} autoComplete="off" onChange={(event) => update("organization", event.target.value)} />
          <datalist id="entity-school-options">
            {schools.map((school) => <option key={school.id} value={school.name} />)}
          </datalist>
        </AdminField>
        {chosenSchool && (
          <div className="admin-entity-page__school-match" role="group" aria-label={`Link to ${chosenSchool.name}`}>
            <Link to={`${entityAdminPath("school")}/${chosenSchool.id}`} className="admin-entity-page__school-link" target="_blank" rel="noreferrer">{chosenSchool.name}<span className="admin-visually-hidden"> (opens in a new tab)</span></Link>
            <span>{chosenSchool.city ?? "No city"}</span>
            {schoolFills.map(([field, label, value]) => (
              <button key={field} type="button" className="admin-btn admin-btn--ghost admin-btn--sm" onClick={() => update(field, value ?? "")}>Use its {label.toLowerCase()}</button>
            ))}
          </div>
        )}
      </fieldset>
    )}

    <fieldset className="admin-form__fieldset">
      <legend>Place</legend>
      {kind === "school" ? (
        <>
          <AdminField htmlFor="entity-metro" label="Metropolitan area" error={fieldError("metro")} helper="Used for discovery and filtering. It is separate from the physical address; it fills in from the address city, region and country when left unassigned.">
            <AdminEntitySelect id="entity-metro" value={form.metro_slug ?? ""} onChange={(event) => setForm((current) => ({ ...current, metro_slug: event.target.value, borough: event.target.value === "new-york-city" ? current.borough ?? "" : "" }))}>
              <option value="">Unassigned metropolitan area</option>
              {unregisteredCity && <option value={form.metro_slug}>{form.metro_slug} (not registered)</option>}
              {cityOptions.map((metro) => <option key={metro.slug} value={metro.slug}>{metro.name}</option>)}
            </AdminEntitySelect>
          </AdminField>
          <div className="admin-entity-page__form-row">
            <AdminField htmlFor="entity-city" label="Address city / locality"><input id="entity-city" className="admin-input" value={form.city} onChange={(event) => update("city", event.target.value)} placeholder="Brooklyn, Cambridge, Long Island City…" /></AdminField>
            {form.metro_slug === "new-york-city" && (
              <AdminField htmlFor="entity-borough" label="NYC borough" helper="Choose the borough of the school's actual address, not its broader audience.">
                <AdminEntitySelect id="entity-borough" value={form.borough ?? ""} onChange={(event) => update("borough", event.target.value)}>
                  <option value="">Borough unassigned</option>
                  {NYC_SUBLOCATIONS.map((borough) => <option key={borough.slug} value={borough.slug}>{borough.name}</option>)}
                </AdminEntitySelect>
              </AdminField>
            )}
          </div>
          <AdminField htmlFor="entity-address" label="Address"><input id="entity-address" className="admin-input" value={form.address} onChange={(event) => update("address", event.target.value)} /></AdminField>
        </>
      ) : (
        <AdminField htmlFor="entity-city" label="City" error={fieldError("city")}><AdminEntitySelect id="entity-city" value={form.city} onChange={(event) => update("city", event.target.value)}><option value="">No metro</option>{unregisteredCity && <option value={form.city}>{form.city} (not registered)</option>}{cityOptions.map((metro) => <option key={metro.slug} value={metro.slug}>{metro.name}</option>)}</AdminEntitySelect></AdminField>
      )}
      {located && <div className="admin-entity-page__form-row">
        <AdminField htmlFor="entity-state" label="State / region"><input id="entity-state" className="admin-input" value={form.state_region} onChange={(event) => update("state_region", event.target.value)} /></AdminField>
        <AdminField htmlFor="entity-country" label="Country"><input id="entity-country" className="admin-input" value={form.country} onChange={(event) => update("country", event.target.value)} /></AdminField>
      </div>}
    </fieldset>

    <fieldset className="admin-form__fieldset">
      <legend>Profile</legend>
      <AdminField htmlFor="entity-description" label="Description"><textarea id="entity-description" className="admin-textarea" rows={4} value={form.description ?? ""} onChange={(event) => update("description", event.target.value)} /></AdminField>
      <AdminEntityImageField id="entity-image" label={kind === "organizer" ? "Logo" : "Image"}
        imageUrl={form.image_url} file={image.file} disabled={savingEntity}
        onFile={(file) => { image.choose(file); setImageError(null); }} onClear={image.clear}
        onRemoveImage={() => { update("image_url", ""); setImageError(null); }} />
    </fieldset>

    {kind !== "series" && (
      <fieldset className="admin-form__fieldset">
        <legend>Contact</legend>
        <div className="admin-entity-page__form-row">
          <AdminField htmlFor="entity-website" label="Website" helper="A bare domain works — https:// is added when missing." error={fieldError("website")}><input id="entity-website" type="url" className="admin-input" value={form.website ?? ""} onChange={(event) => update("website", event.target.value)} /></AdminField>
          <AdminField htmlFor="entity-instagram" label="Instagram" helper="@handle, handle, or profile URL all work."><input id="entity-instagram" className="admin-input" value={form.instagram ?? ""} onChange={(event) => update("instagram", event.target.value)} /></AdminField>
        </div>
        {(kind === "school" || kind === "organizer") && <div className="admin-entity-page__form-row">
          {kind === "school" && <AdminField htmlFor="entity-phone" label="Phone"><input id="entity-phone" type="tel" className="admin-input" value={form.phone} onChange={(event) => update("phone", event.target.value)} /></AdminField>}
          {kind === "organizer" && <AdminField htmlFor="entity-category" label="Category"><input id="entity-category" className="admin-input" value={form.category} onChange={(event) => update("category", event.target.value)} /></AdminField>}
        </div>}
      </fieldset>
    )}

    {kind === "series" && (
      <fieldset className="admin-form__fieldset">
        <legend>Defaults</legend>
        <div className="admin-entity-page__form-row">
          <AdminField htmlFor="entity-venue" label="Default venue"><AdminEntitySelect id="entity-venue" value={form.venue_id} onChange={(event) => update("venue_id", event.target.value)}><option value="">No default venue</option>{venues.map((venue) => <option key={venue.id} value={venue.id}>{venue.name}</option>)}</AdminEntitySelect></AdminField>
          <AdminField htmlFor="entity-organizer" label="Default organizer"><AdminEntitySelect id="entity-organizer" value={form.organizer_id} onChange={(event) => update("organizer_id", event.target.value)}><option value="">No default organizer</option>{organizers.map((organizer) => <option key={organizer.id} value={organizer.id}>{organizer.name}</option>)}</AdminEntitySelect></AdminField>
        </div>
      </fieldset>
    )}

    {!pendingAction && (imageError || actions.error) && <p className="admin-field__error" role="alert">{imageError || actions.error}</p>}
    <div className="admin-form__actions">
      {creating && onStage && <button type="button" className="admin-btn admin-btn--secondary" onClick={onStage} disabled={savingEntity}>Add to queue{stagedCount ? ` (${stagedCount})` : ""}</button>}
      {creating && stagedCount > 0 && onCreateAll
        ? <button type="button" className="admin-btn admin-btn--primary" onClick={onCreateAll} disabled={savingEntity}>Create all {stagedCount}</button>
        : <button type="submit" className="admin-btn admin-btn--primary" disabled={savingEntity}>{savingEntity ? "Saving…" : creating ? "Continue to create" : "Save changes"}</button>}
      {!creating && <button type="button" className="admin-btn admin-btn--secondary" onClick={cancelEdit} disabled={savingEntity}>Cancel</button>}
    </div>
    </form>
  );
}
