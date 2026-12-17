import { useLayoutEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useAccessibleDialog } from "../../../../shared/a11y/useAccessibleDialog";
import { MANAGED_KINDS, type ManagedKind, type MemberConnectionKind } from "../../../workspaces/model";
import { useMetros } from "../../../metros/hooks/useMetros";
import { NYC_SUBLOCATIONS } from "../../../metros/model/sublocation";
import AdminConfirmDialog from "../../components/common/AdminConfirmDialog";
import AdminEmptyState from "../../components/common/AdminEmptyState";
import AdminErrorBanner from "../../components/common/AdminErrorBanner";
import AdminLoadingState from "../../components/common/AdminLoadingState";
import AdminPageHeader from "../../components/shell/AdminPageHeader";
import { useAdminEntityImage } from "../hooks/useAdminEntityImage";
import { uploadAdminEntityImage } from "../api/entitiesRepo";
import { useAdminEntity, useAdminEntityActions, useAdminEntityDirectory, useAdminVenueOptions } from "../hooks/useAdminEntities";
import {
  buildEntityForm,
  entityPayload,
  ENTITY_LABELS,
  entityAdminPath,
  findEntityDuplicates,
  qualityIssueLabel,
  statusText,
  validateEntityForm,
  type EntityForm,
  type EntityKind
} from "../model";
import "./AdminEntityPages.css";
import { AdminRecordBody, type RecordField } from "./AdminRecordBody";
import { AdminEntityForm } from "./AdminEntityForm";
import { AdminEntityQueue } from "../components/AdminEntityQueue";
import AdminAccessInvitePanel from "../components/AdminAccessInvitePanel";
import MemberConnectPrompt from "../../../workspaces/components/MemberConnectPrompt";
import { useEntityDraftQueue } from "../hooks/useEntityDraftQueue";
import { AdminEntityMergeDialog } from "./AdminEntityMergeDialog";

export type PendingAction = "create" | "archive" | "merge" | null;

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
  // Instructor forms offer the active schools for the organization field; only fetched for that kind.
  const { rows: schools = [] } = useAdminEntityDirectory("school", "", "active", kind === "instructor");
  const { metros } = useMetros();
  const cityOptions = [...metros].sort((a, b) => a.name.localeCompare(b.name));
  const [editing, setEditing] = useState(creating);
  const [form, setForm] = useState<EntityForm>(() => buildEntityForm(entity));
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [mergeId, setMergeId] = useState("");
  const queue = useEntityDraftQueue();
  const [queuedError, setQueuedError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<{ field: string; message: string } | null>(null);
  const image = useAdminEntityImage();
  const [savingImage, setSavingImage] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  // The listing this visit created, offered once for the member page after the save.
  const [created, setCreated] = useState<{ id: string; name: string } | null>(null);
  const [connectDismissed, setConnectDismissed] = useState(false);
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
  // AdminField wires aria-describedby/aria-invalid from the helper and error it renders.
  const fieldError = (field: string) => validationError?.field === field ? validationError.message : undefined;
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
  const basePath = entityAdminPath(kind);
  // Kinds a member can connect: every managed kind, plus series. Organizers have no member rows.
  const connectionKind: MemberConnectionKind | null =
    kind === "series" ? "series" : MANAGED_KINDS.includes(kind as ManagedKind) ? (kind as ManagedKind) : null;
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
  const formInvalid = () => validateEntityForm(form) ?? (unregisteredCity ? {
      field: kind === "school" ? "metro" : "city",
      message: kind === "school"
        ? `“${unregisteredCity}” is not a registered metropolitan area. Choose an available metro or leave it unassigned.`
        : `“${unregisteredCity}” is not a registered city. Choose one from the list or No city.`,
    } : null);
  const stageEntity = () => {
    const invalid = formInvalid();
    if (invalid) {
      setValidationError(invalid);
      return;
    }
    setValidationError(null);
    queue.stage(form, image.file);
    setForm(buildEntityForm(null));
    image.choose(null);
    nameInput.current?.focus();
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (savingEntity) return;
    const invalid = formInvalid();
    if (invalid) {
      setValidationError(invalid);
      return;
    }
    setValidationError(null);
    if (creating) setPendingAction("create");
    else void saveEntity(id);
  };

  async function saveEntity(entityId: string | null): Promise<"upload" | "save" | null> {
    if (savingEntity) return null;
    setImageError(null);
    let imageUrl = form.image_url;
    if (image.file) {
      setSavingImage(true);
      try {
        imageUrl = await image.resolve(imageUrl);
      } catch (error) {
        setImageError(error instanceof Error ? error.message : "Couldn’t upload the image. Try again.");
        setSavingImage(false);
        return "upload";
      }
    }
    try {
      const saved = await actions.save({
        id: entityId,
        payload: entityPayload(kind, { ...form, image_url: imageUrl }),
      });
      if (entityId) setEditing(false);
      else setCreated({ id: saved.id, name: form.name.trim() });
      navigate(`${basePath}/${saved.id}`, { replace: true });
      toast.success(creating ? `Created ${kind}.` : `Saved ${kind}.`);
      return null;
    } catch {
      // The mutation exposes its own save error to the form and confirmation.
      toast.error(`Couldn't save ${kind}.`);
      return "save";
    } finally {
      setSavingImage(false);
    }
  }
  /** Saves every staged entity in order, then empties the queue. One failure stops the run and says which stayed. */
  async function createQueued() {
    if (savingEntity || !queue.staged.length) return;
    setQueuedError(null);
    const remaining = [...queue.staged];
    for (const [index, item] of remaining.entries()) {
      try {
        const imageUrl = item.file ? await uploadAdminEntityImage(item.file) : item.form.image_url;
        await actions.save({ id: null, payload: entityPayload(kind, { ...item.form, image_url: imageUrl }) });
      } catch (error) {
        const left = remaining.slice(index);
        setQueuedError(`Stopped at “${item.name}”: ${error instanceof Error ? error.message : "the save failed"}. ${left.length > 1 ? `${left.length} entries are still in the queue.` : "It is still in the queue."}`);
        queue.clear();
        left.forEach((entry) => queue.stage(entry.form, entry.file));
        return;
      }
      queue.remove(item.id);
    }
    setForm(buildEntityForm(null));
    nameInput.current?.focus();
  }
  const confirmAction = async () => {
    if (pendingAction === "create") {
      const failed = await saveEntity(null);
      // A failed save closes the confirmation so the error surfaces once below
      // the form instead of trapping the operator in a retry loop. An upload
      // failure keeps the dialog open so the operator can retry the image.
      if (failed === "save") setPendingAction(null);
      return;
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
  // The directory is already loaded for the merge picker; the create form uses the same rows to warn about a second record.
  const duplicateMatches = findEntityDuplicates(candidates, form, current?.id);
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
      <Link to={basePath} className="admin-entity-page__back"><ArrowLeft size={16} aria-hidden="true" />{labels.plural}</Link>
      <AdminPageHeader
        title={creating ? `New ${labels.singular}` : current?.name ?? labels.singular}
        meta={!creating && current ? (
          <>
            <span className={`admin-entity-page__status admin-entity-page__status--${current.status}`}>{statusText(current.status)}</span>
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
          {!creating && current && (kind === "series" || MANAGED_KINDS.includes(kind as ManagedKind)) && <AdminAccessInvitePanel kind={kind} id={current.id} />}
          {created && current?.id === created.id && !connectDismissed && connectionKind && (
            <MemberConnectPrompt
              kind={connectionKind}
              id={created.id}
              name={created.name}
              onDismiss={() => setConnectDismissed(true)}
            />
          )}
          {creating && <AdminEntityQueue items={queue.staged} onRemove={queue.remove} onClear={queue.clear} />}
          {queuedError && <p className="admin-field__error" role="alert">{queuedError}</p>}
          {editing ? <AdminEntityForm formRef={formRef} submit={submit} savingEntity={savingEntity} validationError={validationError} setValidationError={setValidationError} fieldError={fieldError} labels={labels} nameInput={nameInput} form={form} update={update} creating={creating} current={current} kind={kind} setForm={setForm} unregisteredCity={unregisteredCity} cityOptions={cityOptions} located={located} venues={venues} organizers={organizers} duplicates={candidates} schools={kind === "instructor" ? schools : undefined} entityPath={basePath} image={image} setImageError={setImageError} pendingAction={pendingAction} imageError={imageError} onStage={creating ? stageEntity : undefined} stagedCount={queue.staged.length} onCreateAll={creating && queue.staged.length ? () => void createQueued() : undefined} actions={actions} cancelEdit={cancelEdit} /> : current && <AdminRecordBody fields={fields} kind={kind} current={current} labels={labels} />}
        </div>
      </div>
      {pendingAction === "create" && <AdminConfirmDialog title={`Create ${labels.singular.toLowerCase()}?`} body={`Create “${form.name.trim()}” as an explicit ${labels.singular.toLowerCase()} record? No account or membership will be created.${duplicateMatches.length ? ` ⚠ ${duplicateMatches.length === 1 ? "A record" : `${duplicateMatches.length} records`} with this name or URL ${duplicateMatches.length === 1 ? "already exists" : "already exist"}: ${duplicateMatches.map((row) => row.name).join(", ")}.` : ""}`} confirmLabel={`Create ${labels.singular.toLowerCase()}`} busyLabel="Creating…" isBusy={savingEntity} tone="neutral" error={imageError || actions.error} onConfirm={confirmAction} onCancel={() => { setPendingAction(null); setImageError(null); }} />}
      {pendingAction === "archive" && current && <AdminConfirmDialog title={`Archive ${labels.singular.toLowerCase()}?`} body={`Archive “${current.name}”? This keeps the record and linked events but removes it from public active listings.`} confirmLabel={`Archive ${labels.singular.toLowerCase()}`} isBusy={actions.isSaving} error={actions.error} onConfirm={confirmAction} onCancel={() => setPendingAction(null)} />}
      {pendingAction === "merge" && current && <AdminEntityMergeDialog mergeDialog={mergeDialog} mergeDialogRef={mergeDialogRef} labels={labels} current={current} mergeId={mergeId} setMergeId={setMergeId} actions={actions} candidates={candidates} mergeCancelRef={mergeCancelRef} onClose={() => setPendingAction(null)} confirmAction={confirmAction} />}
    </div>
  );
}
