import { useLayoutEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAccessibleDialog } from "../../../../shared/a11y/useAccessibleDialog";
import { useMetros } from "../../../metros/hooks/useMetros";
import { NYC_SUBLOCATIONS } from "../../../metros/model/sublocation";
import AdminConfirmDialog from "../../components/common/AdminConfirmDialog";
import AdminEmptyState from "../../components/common/AdminEmptyState";
import AdminErrorBanner from "../../components/common/AdminErrorBanner";
import AdminLoadingState from "../../components/common/AdminLoadingState";
import AdminSectionCard from "../../components/common/AdminSectionCard";
import AdminPageHeader from "../../components/shell/AdminPageHeader";
import { formatAdminMediumDate } from "../../model/dateFormat";
import AdminDjGigsSection from "../components/AdminDjGigsSection";
import AdminEntityTeamSection from "../components/AdminEntityTeamSection";
import { AdminPendingListingRequestsNote } from "../components/AdminPendingListingRequestsNote";
import AdminEntityPendingSubmissions from "../components/AdminEntityPendingSubmissions";
import AdminEntitySelect from "../components/AdminEntitySelect";
import AdminEntityImageField from "../components/AdminEntityImageField";
import { useAdminEntityImage } from "../hooks/useAdminEntityImage";
import { useAdminEntity, useAdminEntityActions, useAdminEntityDirectory, useAdminVenueOptions } from "../hooks/useAdminEntities";
import {
  buildEntityForm,
  entityPayload,
  ENTITY_LABELS,
  qualityIssueLabel,
  validateEntityForm,
  type EntityForm,
  type EntityKind,
  type EntityStatus,
} from "../model";
import "./AdminEntityPages.css";

type PendingAction = "create" | "archive" | "merge" | null;

function pluralPath(kind: EntityKind): string {
  if (kind === "series") return "/admin/series";
  if (kind === "organizer") return "/admin/organizers";
  return `/admin/${kind}s`;
}

/** One row of the record sheet. `ident` values are read character by character (DESIGN.md › Record Pages). */
type RecordField = { label: string; value: string; as?: "ident" | "link" | "prose" };

function FieldValue({ field }: { field: RecordField }) {
  if (!field.value) return <span className="admin-entity-page__none">Not set</span>;
  if (field.as === "link") {
    return <a className="admin-entity-page__link admin-entity-page__ident" href={field.value} target="_blank" rel="noreferrer">{field.value} ↗</a>;
  }
  const className = field.as === "ident" ? "admin-entity-page__ident" : field.as === "prose" ? "admin-entity-page__prose" : undefined;
  return <span className={className}>{field.value}</span>;
}

export default function AdminEntityDetailPage({ kind, mode }: { kind: EntityKind; mode?: "create" }) {
  const { id: routeId } = useParams<{ id: string }>();
  const creating = mode === "create" || !routeId;
  const id = creating ? null : routeId!;
  const navigate = useNavigate();
  const { entity, isLoading, error, refetch } = useAdminEntity(kind, id);
  const actions = useAdminEntityActions(kind);
  const { rows: candidates = [] } = useAdminEntityDirectory(kind, "", null);
  const { rows: organizers = [] } = useAdminEntityDirectory(
    "organizer",
    "",
    "active",
    kind === "series"
  );
  const venues = useAdminVenueOptions(kind === "series");
  const { metros } = useMetros();
  const cityOptions = [...metros].sort((a, b) => a.name.localeCompare(b.name));
  const [editing, setEditing] = useState(creating);
  const [form, setForm] = useState<EntityForm>(() => buildEntityForm(entity));
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [mergeId, setMergeId] = useState("");
  const [validationError, setValidationError] = useState<{ field: string; message: string } | null>(null);
  const image = useAdminEntityImage();
  const [savingImage, setSavingImage] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const savingEntity = savingImage || actions.isSaving;
  const editButton = useRef<HTMLButtonElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const moveFocus = useRef(false);
  useLayoutEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    (editing ? nameInput.current : editButton.current)?.focus();
  }, [editing]);
  useLayoutEffect(() => {
    if (validationError) formRef.current?.querySelector<HTMLElement>(`#entity-${validationError.field}`)?.focus();
  }, [validationError]);
  const validationProps = (field: string) => validationError?.field === field
    ? { "aria-invalid": true, "aria-describedby": "entity-validation-error" } as const
    : undefined;
  const mergeDialogRef = useRef<HTMLDivElement>(null);
  const mergeCancelRef = useRef<HTMLButtonElement>(null);
  const mergeDialog = useAccessibleDialog({
    dialogRef: mergeDialogRef,
    onDismiss: () => setPendingAction(null),
    isBusy: actions.isMerging,
    initialFocusRef: mergeCancelRef,
    isOpen: pendingAction === "merge",
  });
  const labels = ENTITY_LABELS[kind];
  const basePath = pluralPath(kind);
  // Physical school address localities are free text; only metro selection requires a registered metro slug.
  const metroValue = kind === "school" ? form.metro_slug?.trim() ?? "" : form.city.trim();
  const unregisteredCity = metroValue && metros.length > 0 && !metros.some((metro) => metro.slug === metroValue) ? metroValue : null;

  const beginEdit = () => {
    setForm(buildEntityForm(entity));
    setValidationError(null);
    image.choose(null);
    setImageError(null);
    moveFocus.current = true;
    setEditing(true);
  };
  const cancelEdit = () => {
    moveFocus.current = true;
    setEditing(false);
  };
  const update = (field: keyof EntityForm, value: string) => setForm((current) => ({ ...current, [field]: value }));
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (savingEntity) return;
    const invalid = validateEntityForm(form) ?? (unregisteredCity ? {
      field: kind === "school" ? "metro" : "city",
      message: kind === "school"
        ? `“${unregisteredCity}” is not a registered metropolitan area. Choose an available metro or leave it unassigned.`
        : `“${unregisteredCity}” is not a registered city. Choose one from the list or No city.`,
    } : null);
    if (invalid) {
      setValidationError(invalid);
      return;
    }
    setValidationError(null);
    if (creating) setPendingAction("create");
    else void saveEntity(id);
  };

  async function saveEntity(entityId: string | null) {
    if (savingEntity) return;
    setImageError(null);
    let imageUrl = form.image_url;
    if (image.file) {
      setSavingImage(true);
      try {
        imageUrl = await image.resolve(imageUrl);
      } catch (error) {
        setImageError(error instanceof Error ? error.message : "Couldn’t upload the image. Try again.");
        setSavingImage(false);
        return;
      }
    }
    try {
      const saved = await actions.save({
        id: entityId,
        payload: entityPayload(kind, { ...form, image_url: imageUrl }),
      });
      if (entityId) setEditing(false);
      navigate(`${basePath}/${saved.id}`, { replace: true });
    } catch {
      // The mutation exposes its own save error to the form and confirmation.
    } finally {
      setSavingImage(false);
    }
  }
  const confirmAction = () => {
    if (pendingAction === "create") {
      void saveEntity(null);
    } else if (pendingAction === "archive" && id) {
      void actions.archive(id).then(() => setPendingAction(null)).catch(() => undefined);
    } else if (pendingAction === "merge" && id && mergeId) {
      void actions.merge({ keepId: id, mergeId }).then(() => navigate(basePath)).catch(() => undefined);
    }
  };

  if (!creating && isLoading && !entity) return <div className="admin-entity-page"><AdminLoadingState message={`Loading ${labels.singular.toLowerCase()}…`} /></div>;
  if (!creating && error) return <div className="admin-entity-page"><AdminErrorBanner message={`Could not load ${labels.singular.toLowerCase()}: ${error}`} onRetry={() => refetch()} retryLabel="Try again" /></div>;
  if (!creating && !entity) return (
    <div className="admin-entity-page">
      <AdminEmptyState
        align="center"
        headingLevel="h1"
        title={`${labels.singular} not found`}
        description="It may have been merged into another record or removed."
        action={<Link to={basePath} className="admin-btn admin-btn--secondary">Back to {labels.plural.toLowerCase()}</Link>}
      />
    </div>
  );
  const current = entity;
  const values = buildEntityForm(current);
  const located = kind === "organizer" || kind === "school" || kind === "instructor" || kind === "dj";
  // Rows follow the edit form's field order so view and edit read the same way.
  const fields = ([
    { label: kind === "school" ? "Address city / locality" : "City", value: values.city, as: "ident" },
    kind === "school" && { label: "Metropolitan area", value: metros.find((metro) => metro.slug === values.metro_slug)?.name ?? values.metro_slug ?? "" },
    kind === "school" && { label: "NYC borough", value: NYC_SUBLOCATIONS.find((item) => item.slug === values.borough)?.name ?? "" },
    { label: "Description", value: values.description, as: "prose" },
    located && { label: "State / region", value: values.state_region },
    located && { label: "Country", value: values.country },
    kind === "series" && { label: "Default venue", value: venues.find((venue) => venue.id === values.venue_id)?.name ?? values.venue_id },
    kind === "series" && { label: "Default organizer", value: organizers.find((organizer) => organizer.id === values.organizer_id)?.name ?? values.organizer_id },
    kind === "school" && { label: "Address", value: values.address },
    kind === "instructor" && { label: "Organization", value: values.organization },
    kind === "organizer" && { label: "Category", value: values.category },
    kind === "school" && { label: "Phone", value: values.phone },
    kind !== "series" && { label: "Website", value: values.website, as: "link" },
    kind !== "series" && { label: "Instagram", value: values.instagram, as: "ident" },
    { label: kind === "organizer" ? "Logo" : "Image", value: values.image_url, as: "link" },
  ] satisfies Array<RecordField | false>).filter((field): field is RecordField => field !== false);

  return (
    <div className="admin-entity-page">
      <Link to={basePath} className="admin-entity-page__back">← {labels.plural}</Link>
      <AdminPageHeader
        title={creating ? `New ${labels.singular}` : current?.name ?? labels.singular}
        meta={!creating && current ? (
          <>
            <span className={`admin-entity-page__status admin-entity-page__status--${current.status}`}>{current.status.replace(/_/g, " ")}</span>
            {current.slug ? <span className="admin-entity-page__ident">/{current.slug}</span> : <span className="admin-entity-page__none">No public URL</span>}
          </>
        ) : null}
        actions={!creating && !editing && current ? <button ref={editButton} type="button" className="admin-btn admin-btn--primary" onClick={beginEdit}>Edit {labels.singular.toLowerCase()}</button> : null}
      />
      <div className={current ? "admin-entity-page__record" : "admin-entity-page__create"}>
        {current && <aside className="admin-card admin-entity-page__review" aria-labelledby="entity-review-title">
          <h2 id="entity-review-title">Quality review</h2>
          {current.quality_issues.length ? <ul className="admin-entity-page__flags">{current.quality_issues.map((issue) => <li key={issue}>{qualityIssueLabel(issue)}</li>)}</ul> : <p className="admin-entity-page__quiet">No quality issues detected.</p>}
          {!editing && <footer className="admin-entity-page__record-actions">
            <button type="button" className="admin-btn admin-btn--secondary" onClick={() => setPendingAction("merge")}>Merge duplicate</button>
            {current.status !== "archived" && <button type="button" className="admin-btn admin-btn--danger-quiet" onClick={() => setPendingAction("archive")}>Archive {labels.singular.toLowerCase()}</button>}
          </footer>}
        </aside>}
        <div className="admin-entity-page__main">
          {editing ? <form ref={formRef} className="admin-card admin-form admin-entity-page__form" onSubmit={submit} noValidate aria-busy={savingEntity || undefined}
            onChange={(event) => {
              if (validationError && (event.target as HTMLElement).id === `entity-${validationError.field}`) setValidationError(null);
            }}>
        <fieldset className="admin-form__fieldset"><legend>{labels.singular} details</legend>
          <div className="admin-field"><label htmlFor="entity-name">Name</label><input ref={nameInput} id="entity-name" className="admin-input" value={form.name} onChange={(event) => update("name", event.target.value)} required {...validationProps("name")} /></div>
          <div className="admin-field"><label htmlFor="entity-slug">Public URL slug</label><input id="entity-slug" className="admin-input" value={form.slug ?? ""} onChange={(event) => update("slug", event.target.value)} readOnly={!creating && Boolean(current?.slug)} /><p className="admin-form__helper">{!creating && current?.slug ? "This existing public URL is stable and cannot be changed." : "Leave blank to generate a URL slug from the name."}</p></div>
          <div className="admin-field"><label htmlFor="entity-status">Status</label><AdminEntitySelect id="entity-status" value={form.status} onChange={(event) => update("status", event.target.value as EntityStatus)}><option value="active">Active</option><option value="needs_review">Needs review</option>{kind === "organizer" && <option value="suspended">Suspended</option>}<option value="archived">Archived</option></AdminEntitySelect></div>
          {kind === "school" ? (
            <>
              <div className="admin-field">
                <label htmlFor="entity-metro">Metropolitan area</label>
                <AdminEntitySelect id="entity-metro" value={form.metro_slug ?? ""} {...validationProps("metro")} onChange={(event) => setForm((current) => ({ ...current, metro_slug: event.target.value, borough: event.target.value === "new-york-city" ? current.borough ?? "" : "" }))}>
                  <option value="">Unassigned metropolitan area</option>
                  {unregisteredCity && <option value={form.metro_slug}>{form.metro_slug} (not registered)</option>}
                  {cityOptions.map((metro) => <option key={metro.slug} value={metro.slug}>{metro.name}</option>)}
                </AdminEntitySelect>
                <p className="admin-form__helper">Used for discovery and filtering. It is separate from the physical address.</p>
              </div>
              <div className="admin-field"><label htmlFor="entity-city">Address city / locality</label><input id="entity-city" className="admin-input" value={form.city} onChange={(event) => update("city", event.target.value)} placeholder="Brooklyn, Cambridge, Long Island City…" /></div>
              {form.metro_slug === "new-york-city" && (
                <div className="admin-field">
                  <label htmlFor="entity-borough">NYC borough</label>
                  <AdminEntitySelect id="entity-borough" value={form.borough ?? ""} onChange={(event) => update("borough", event.target.value)}>
                    <option value="">Borough unassigned</option>
                    {NYC_SUBLOCATIONS.map((borough) => <option key={borough.slug} value={borough.slug}>{borough.name}</option>)}
                  </AdminEntitySelect>
                  <p className="admin-form__helper">Choose the borough of the school's actual address, not its broader audience.</p>
                </div>
              )}
            </>
          ) : (
            <div className="admin-field"><label htmlFor="entity-city">City</label><AdminEntitySelect id="entity-city" value={form.city} {...validationProps("city")} onChange={(event) => update("city", event.target.value)}><option value="">No metro</option>{unregisteredCity && <option value={form.city}>{form.city} (not registered)</option>}{cityOptions.map((metro) => <option key={metro.slug} value={metro.slug}>{metro.name}</option>)}</AdminEntitySelect></div>
          )}
          <div className="admin-field"><label htmlFor="entity-description">Description</label><textarea id="entity-description" className="admin-textarea" rows={4} value={form.description ?? ""} onChange={(event) => update("description", event.target.value)} /></div>
          {located && <div className="admin-entity-page__form-row">
            <div className="admin-field"><label htmlFor="entity-state">State / region</label><input id="entity-state" className="admin-input" value={form.state_region} onChange={(event) => update("state_region", event.target.value)} /></div>
            <div className="admin-field"><label htmlFor="entity-country">Country</label><input id="entity-country" className="admin-input" value={form.country} onChange={(event) => update("country", event.target.value)} /></div>
          </div>}
          {kind === "series" && <div className="admin-entity-page__form-row">
            <div className="admin-field"><label htmlFor="entity-venue">Default venue</label><AdminEntitySelect id="entity-venue" value={form.venue_id} onChange={(event) => update("venue_id", event.target.value)}><option value="">No default venue</option>{venues.map((venue) => <option key={venue.id} value={venue.id}>{venue.name}</option>)}</AdminEntitySelect></div>
            <div className="admin-field"><label htmlFor="entity-organizer">Default organizer</label><AdminEntitySelect id="entity-organizer" value={form.organizer_id} onChange={(event) => update("organizer_id", event.target.value)}><option value="">No default organizer</option>{organizers.map((organizer) => <option key={organizer.id} value={organizer.id}>{organizer.name}</option>)}</AdminEntitySelect></div>
          </div>}
          {kind === "school" && <div className="admin-field"><label htmlFor="entity-address">Address</label><input id="entity-address" className="admin-input" value={form.address} onChange={(event) => update("address", event.target.value)} /></div>}
          {kind === "instructor" && <div className="admin-field"><label htmlFor="entity-organization">Organization</label><input id="entity-organization" className="admin-input" value={form.organization} onChange={(event) => update("organization", event.target.value)} /></div>}
          {kind === "organizer" && <div className="admin-field"><label htmlFor="entity-category">Category</label><input id="entity-category" className="admin-input" value={form.category} onChange={(event) => update("category", event.target.value)} /></div>}
          {kind === "school" && <div className="admin-field"><label htmlFor="entity-phone">Phone</label><input id="entity-phone" type="tel" className="admin-input" value={form.phone} onChange={(event) => update("phone", event.target.value)} /></div>}
          {kind !== "series" && <div className="admin-field"><label htmlFor="entity-website">Website</label><input id="entity-website" type="url" className="admin-input" value={form.website ?? ""} onChange={(event) => update("website", event.target.value)} {...validationProps("website")} /></div>}
          {kind !== "series" && <div className="admin-field"><label htmlFor="entity-instagram">Instagram</label><input id="entity-instagram" className="admin-input" value={form.instagram ?? ""} onChange={(event) => update("instagram", event.target.value)} /></div>}
          <AdminEntityImageField id="entity-image" label={kind === "organizer" ? "Logo" : "Image"}
            imageUrl={form.image_url} file={image.file} disabled={savingEntity}
            onFile={(file) => { image.choose(file); setImageError(null); }} onClear={image.clear}
            onRemoveImage={() => { update("image_url", ""); setImageError(null); }} />
        </fieldset>
        {validationError && <p id="entity-validation-error" className="admin-field__error" role="alert">{validationError.message}</p>}
        {!pendingAction && (imageError || actions.error) && <p className="admin-field__error" role="alert">{imageError || actions.error}</p>}
        <div className="admin-form__actions"><button type="submit" className="admin-btn admin-btn--primary" disabled={savingEntity}>{creating ? "Continue to create" : "Save changes"}</button>{!creating && <button type="button" className="admin-btn admin-btn--secondary" onClick={cancelEdit} disabled={savingEntity}>Cancel</button>}</div>
      </form> : current && <>
          <section className="admin-card admin-entity-page__sheet" aria-labelledby="entity-details-title">
            <h2 id="entity-details-title">Details</h2>
            <dl className="admin-entity-page__fields">
              {fields.map((field) => <div key={field.label} className="admin-entity-page__field"><dt>{field.label}</dt><dd><FieldValue field={field} /></dd></div>)}
            </dl>
          </section>
          {(kind === "instructor" || kind === "dj") && current.id && <AdminPendingListingRequestsNote kind={kind} id={current.id} />}
          {kind === "dj" && current.id ? <AdminDjGigsSection djId={current.id} linkedEvents={current.linked_events} /> : <AdminSectionCard headingId="entity-events-title" title="Linked events" count={current.linked_events.length} className="admin-entity-page__linked">
            {current.linked_events.length ? <ul>{current.linked_events.map((event) => <li key={event.id}>
              <Link className="admin-entity-page__event" to={`/admin/events?edit=${event.id}`}>{event.title}</Link>
              <span className="admin-entity-page__event-meta"><time dateTime={event.event_date}>{formatAdminMediumDate(event.event_date)}</time><span className="admin-entity-page__event-status">{event.status.replace(/_/g, " ")}</span></span>
            </li>)}</ul> : <p className="admin-entity-page__quiet">No linked events.</p>}
          </AdminSectionCard>}
          {(kind === "organizer" || kind === "school" || kind === "instructor") && current.id && <AdminEntityPendingSubmissions kind={kind} id={current.id} singular={labels.singular} />}
          {(kind === "school" || kind === "instructor" || kind === "dj") && current.id && <AdminEntityTeamSection kind={kind} id={current.id} />}
        </>}
        </div>
      </div>
      {pendingAction === "create" && <AdminConfirmDialog title={`Create ${labels.singular.toLowerCase()}?`} body={`Create “${form.name.trim()}” as an explicit ${labels.singular.toLowerCase()} record? No account or membership will be created.`} confirmLabel={`Create ${labels.singular.toLowerCase()}`} busyLabel="Creating…" isBusy={savingEntity} tone="neutral" error={imageError || actions.error} onConfirm={confirmAction} onCancel={() => { setPendingAction(null); setImageError(null); }} />}
      {pendingAction === "archive" && current && <AdminConfirmDialog title={`Archive ${labels.singular.toLowerCase()}?`} body={`Archive “${current.name}”? This keeps the record and linked events but removes it from public active listings.`} confirmLabel={`Archive ${labels.singular.toLowerCase()}`} isBusy={actions.isSaving} error={actions.error} onConfirm={confirmAction} onCancel={() => setPendingAction(null)} />}
      {pendingAction === "merge" && current && <div className="admin-confirm-dialog__overlay" onClick={mergeDialog.onBackdropClick}>
        <section ref={mergeDialogRef} className="admin-confirm-dialog admin-card" role="dialog" aria-modal="true" aria-labelledby="entity-merge-title" onKeyDown={mergeDialog.onKeyDown} onClick={mergeDialog.onDialogClick}>
          <h2 id="entity-merge-title">Merge duplicate {labels.plural.toLowerCase()}?</h2>
          <p id="entity-merge-help">Choose the duplicate to archive and transfer its eligible event links to “{current.name}”. This does not transfer organizer memberships.</p>
          <label htmlFor="entity-merge-target">Duplicate {labels.singular.toLowerCase()}</label>
          <AdminEntitySelect id="entity-merge-target" value={mergeId} onChange={(event) => setMergeId(event.target.value)} aria-describedby="entity-merge-help">
            <option value="">Choose a record</option>
            {candidates.filter((candidate) => candidate.id !== current.id && candidate.status !== "archived").map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name}{candidate.city ? ` — ${candidate.city}` : ""}</option>)}
          </AdminEntitySelect>
          {actions.error && <p className="admin-field__error" role="alert">{actions.error}</p>}
          <div className="admin-confirm-dialog__actions">
            <button ref={mergeCancelRef} type="button" className="admin-btn admin-btn--secondary" onClick={() => setPendingAction(null)} disabled={actions.isMerging}>Cancel</button>
            <button type="button" className="admin-btn admin-btn--danger" onClick={confirmAction} disabled={!mergeId || actions.isMerging}>{actions.isMerging ? "Merging…" : "Confirm merge"}</button>
          </div>
        </section>
      </div>}
    </div>
  );
}
