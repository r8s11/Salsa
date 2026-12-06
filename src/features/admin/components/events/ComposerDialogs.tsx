import AdminConfirmDialog from "../common/AdminConfirmDialog";
import type { ComposerEntity } from "./ComposerEntitySelect";
import ComposerPreview from "./ComposerPreview";
import type { AdminEventForm } from "../../model/adminEventForm";

/** Organizer change confirmation and the discard-changes prompt. */
export default function ComposerDialogs({
  organizerChange,
  organizerBusy,
  organizerError,
  entityValue,
  applyOrganizer,
  setOrganizerChange,
  setOrganizerError,
  discardOpen,
  onDiscard,
  setDiscardOpen,
  previewOpen,
  setPreviewOpen,
  form,
}: {
  organizerChange: { entity: ComposerEntity | null } | null;
  organizerBusy: boolean;
  organizerError: string | null;
  entityValue: (kind: "organizer", index?: number) => ComposerEntity | null;
  applyOrganizer: (entity: ComposerEntity | null, confirmed: boolean) => Promise<void>;
  setOrganizerChange: (next: { entity: ComposerEntity | null } | null) => void;
  setOrganizerError: (next: string | null) => void;
  discardOpen: boolean;
  onDiscard: () => void;
  setDiscardOpen: (open: boolean) => void;
  previewOpen: boolean;
  setPreviewOpen: (open: boolean) => void;
  form: AdminEventForm;
}) {
  return (
    <>
      {organizerChange && (
        <AdminConfirmDialog
          title={
            organizerChange.entity
              ? `Change organizer to ${organizerChange.entity.name}?`
              : "Remove the organizer?"
          }
          body={`This event currently belongs to ${entityValue("organizer")?.name ?? "another organizer"}. ${
            organizerChange.entity
              ? `Its team will lose access to this event and ${organizerChange.entity.name}'s team will gain it.`
              : "Its team will lose access to this event."
          } Status, schedule and other links stay the same.`}
          confirmLabel={organizerChange.entity ? "Change organizer" : "Remove organizer"}
          tone="neutral"
          initialFocus="cancel"
          isBusy={organizerBusy}
          error={organizerError}
          onConfirm={() => void applyOrganizer(organizerChange.entity, true)}
          onCancel={() => {
            setOrganizerChange(null);
            setOrganizerError(null);
          }}
        />
      )}
      {previewOpen && <ComposerPreview form={form} onClose={() => setPreviewOpen(false)} />}
      {discardOpen && (
        <AdminConfirmDialog
          title="Discard changes?"
          body="Discard this device’s unsaved changes? Any draft already saved to your account will remain."
          confirmLabel="Discard changes"
          cancelLabel="Keep editing"
          tone="danger"
          isBusy={false}
          onConfirm={onDiscard}
          onCancel={() => setDiscardOpen(false)}
        />
      )}
    </>
  );
}
