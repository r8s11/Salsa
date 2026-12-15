import type { Dispatch, FormEvent, RefObject, SetStateAction } from "react";
import type { UseMutateAsyncFunction } from "@tanstack/react-query";
import AdminField from "../../components/common/AdminField";
import AdminEntitySelect from "../components/AdminEntitySelect";
import { type EntityKind, type EntityStatus } from "../model";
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
  labels: { singular: string; plural: string; };
  fieldError: (field: string) => string | undefined;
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
  image: { file: File | null; choose: (next: File | null) => void; clear: () => void; resolve: (currentUrl: string) => Promise<string>; };
  setImageError: Dispatch<SetStateAction<string | null>>;
  pendingAction: PendingAction;
  imageError: string | null;
  /** The save error is cleared by the page before it renders the form's alert. */
  actions: { save: UseMutateAsyncFunction<AdminEntityRow, Error, { id: string | null; payload: Record<string, unknown>; }, unknown>; isSaving: boolean; error: string | null };
  cancelEdit: () => void;
}

export function AdminEntityForm({ formRef, submit, savingEntity, validationError, setValidationError, labels, fieldError, nameInput, form, update, creating, current, kind, setForm, unregisteredCity, cityOptions, located, venues, organizers, image, setImageError, pendingAction, imageError, actions, cancelEdit }: AdminEntityFormProps) {
  return (
    <form ref={formRef} className="admin-card admin-form admin-entity-page__form" onSubmit={submit} noValidate aria-busy={savingEntity || undefined}
      onChange={(event) => {
        if (validationError && (event.target as HTMLElement).id === `entity-${validationError.field}`) setValidationError(null);
      }}>
    <fieldset className="admin-form__fieldset"><legend>{labels.singular} details</legend>
    <AdminField htmlFor="entity-name" label="Name" error={fieldError("name")}><input ref={nameInput} id="entity-name" className="admin-input" value={form.name} onChange={(event) => update("name", event.target.value)} required /></AdminField>
    <AdminField htmlFor="entity-slug" label="Public URL slug" error={fieldError("slug")} helper={!creating && current?.slug ? "This existing public URL is stable and cannot be changed." : "Leave blank to generate a URL slug from the name."}><input id="entity-slug" className="admin-input" value={form.slug ?? ""} onChange={(event) => update("slug", event.target.value)} readOnly={!creating && Boolean(current?.slug)} /></AdminField>
    <AdminField htmlFor="entity-status" label="Status"><AdminEntitySelect id="entity-status" value={form.status} onChange={(event) => update("status", event.target.value as EntityStatus)}><option value="active">Active</option><option value="needs_review">Needs review</option>{kind === "organizer" && <option value="suspended">Suspended</option>}<option value="archived">Archived</option></AdminEntitySelect></AdminField>
    {kind === "school" ? (
      <>
        <AdminField htmlFor="entity-metro" label="Metropolitan area" error={fieldError("metro")} helper="Used for discovery and filtering. It is separate from the physical address; it fills in from the address city, region and country when left unassigned.">
          <AdminEntitySelect id="entity-metro" value={form.metro_slug ?? ""} onChange={(event) => setForm((current) => ({ ...current, metro_slug: event.target.value, borough: event.target.value === "new-york-city" ? current.borough ?? "" : "" }))}>
            <option value="">Unassigned metropolitan area</option>
            {unregisteredCity && <option value={form.metro_slug}>{form.metro_slug} (not registered)</option>}
            {cityOptions.map((metro) => <option key={metro.slug} value={metro.slug}>{metro.name}</option>)}
          </AdminEntitySelect>
        </AdminField>
        <AdminField htmlFor="entity-city" label="Address city / locality"><input id="entity-city" className="admin-input" value={form.city} onChange={(event) => update("city", event.target.value)} placeholder="Brooklyn, Cambridge, Long Island City…" /></AdminField>
        {form.metro_slug === "new-york-city" && (
          <AdminField htmlFor="entity-borough" label="NYC borough" helper="Choose the borough of the school's actual address, not its broader audience.">
            <AdminEntitySelect id="entity-borough" value={form.borough ?? ""} onChange={(event) => update("borough", event.target.value)}>
              <option value="">Borough unassigned</option>
              {NYC_SUBLOCATIONS.map((borough) => <option key={borough.slug} value={borough.slug}>{borough.name}</option>)}
            </AdminEntitySelect>
          </AdminField>
        )}
      </>
    ) : (
      <AdminField htmlFor="entity-city" label="City" error={fieldError("city")}><AdminEntitySelect id="entity-city" value={form.city} onChange={(event) => update("city", event.target.value)}><option value="">No metro</option>{unregisteredCity && <option value={form.city}>{form.city} (not registered)</option>}{cityOptions.map((metro) => <option key={metro.slug} value={metro.slug}>{metro.name}</option>)}</AdminEntitySelect></AdminField>
    )}
    <AdminField htmlFor="entity-description" label="Description"><textarea id="entity-description" className="admin-textarea" rows={4} value={form.description ?? ""} onChange={(event) => update("description", event.target.value)} /></AdminField>
    {located && <div className="admin-entity-page__form-row">
      <AdminField htmlFor="entity-state" label="State / region"><input id="entity-state" className="admin-input" value={form.state_region} onChange={(event) => update("state_region", event.target.value)} /></AdminField>
      <AdminField htmlFor="entity-country" label="Country"><input id="entity-country" className="admin-input" value={form.country} onChange={(event) => update("country", event.target.value)} /></AdminField>
    </div>}
    {kind === "series" && <div className="admin-entity-page__form-row">
      <AdminField htmlFor="entity-venue" label="Default venue"><AdminEntitySelect id="entity-venue" value={form.venue_id} onChange={(event) => update("venue_id", event.target.value)}><option value="">No default venue</option>{venues.map((venue) => <option key={venue.id} value={venue.id}>{venue.name}</option>)}</AdminEntitySelect></AdminField>
      <AdminField htmlFor="entity-organizer" label="Default organizer"><AdminEntitySelect id="entity-organizer" value={form.organizer_id} onChange={(event) => update("organizer_id", event.target.value)}><option value="">No default organizer</option>{organizers.map((organizer) => <option key={organizer.id} value={organizer.id}>{organizer.name}</option>)}</AdminEntitySelect></AdminField>
    </div>}
    {kind === "school" && <AdminField htmlFor="entity-address" label="Address"><input id="entity-address" className="admin-input" value={form.address} onChange={(event) => update("address", event.target.value)} /></AdminField>}
    {kind === "instructor" && <AdminField htmlFor="entity-organization" label="Organization"><input id="entity-organization" className="admin-input" value={form.organization} onChange={(event) => update("organization", event.target.value)} /></AdminField>}
    {kind === "organizer" && <AdminField htmlFor="entity-category" label="Category"><input id="entity-category" className="admin-input" value={form.category} onChange={(event) => update("category", event.target.value)} /></AdminField>}
    {kind === "school" && <AdminField htmlFor="entity-phone" label="Phone"><input id="entity-phone" type="tel" className="admin-input" value={form.phone} onChange={(event) => update("phone", event.target.value)} /></AdminField>}
    {kind !== "series" && <AdminField htmlFor="entity-website" label="Website" helper="A bare domain works — https:// is added when missing." error={fieldError("website")}><input id="entity-website" type="url" className="admin-input" value={form.website ?? ""} onChange={(event) => update("website", event.target.value)} /></AdminField>}
    {kind !== "series" && <AdminField htmlFor="entity-instagram" label="Instagram" helper="@handle, handle, or profile URL all work."><input id="entity-instagram" className="admin-input" value={form.instagram ?? ""} onChange={(event) => update("instagram", event.target.value)} /></AdminField>}
    <AdminEntityImageField id="entity-image" label={kind === "organizer" ? "Logo" : "Image"}
      imageUrl={form.image_url} file={image.file} disabled={savingEntity}
      onFile={(file) => { image.choose(file); setImageError(null); }} onClear={image.clear}
      onRemoveImage={() => { update("image_url", ""); setImageError(null); }} />
    </fieldset>
    {!pendingAction && (imageError || actions.error) && <p className="admin-field__error" role="alert">{imageError || actions.error}</p>}
    <div className="admin-form__actions"><button type="submit" className="admin-btn admin-btn--primary" disabled={savingEntity}>{savingEntity ? "Saving…" : creating ? "Continue to create" : "Save changes"}</button>{!creating && <button type="button" className="admin-btn admin-btn--secondary" onClick={cancelEdit} disabled={savingEntity}>Cancel</button>}</div>
    </form>
  );
}
