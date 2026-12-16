import type { NavigateFunction } from "react-router";
import type { Dispatch, FormEvent, SetStateAction } from "react";
import EventForm, { CAPABILITIES } from "../../events/components/EventForm";
import EventFlyersField from "../../events/components/EventFlyersField";
import Button from "../../../components/ui/Button";
import type { EventFormDraft } from "../../events/components/EventForm/types";
import type { DatabaseEvent } from "../../events/model/types";

export type EditFlyer = {
  id: string;
  url: string | null;
  file: File | null;
  previewUrl: string;
};

export interface UserEventEditFormProps {
  handleSubmit: (event: FormEvent<Element>) => Promise<void>;
  form: EventFormDraft;
  setDrafts: Dispatch<SetStateAction<Record<string, EventFormDraft>>>;
  editingEvent: DatabaseEvent;
  flyers: EditFlyer[];
  handleFlyersAdd: (files: File[]) => void;
  handleFlyerRemove: (id: string) => void;
  handleFlyerMove: (id: string, direction: "earlier" | "later") => void;
  isSaving: boolean;
  navigate: NavigateFunction;
  returnPath: "/host/events" | "/profile";
  canWithdraw: boolean;
  setShowWithdrawConfirm: Dispatch<SetStateAction<boolean>>;
}

export function UserEventEditForm({
  handleSubmit,
  form,
  setDrafts,
  editingEvent,
  flyers,
  handleFlyersAdd,
  handleFlyerRemove,
  handleFlyerMove,
  isSaving,
  navigate,
  returnPath,
  canWithdraw,
  setShowWithdrawConfirm,
}: UserEventEditFormProps) {
  return (
    <form onSubmit={handleSubmit} className="submit-form user-edit-page__form">
      <EventForm
        draft={form}
        onChange={(next) => setDrafts((current) => ({ ...current, [editingEvent.id]: next }))}
        capabilities={
          editingEvent.submission_id
            ? CAPABILITIES.organizerSubmissionEdit
            : CAPABILITIES.organizerEdit
        }
        renderFlyerField={() =>
          !editingEvent.submission_id ? (
            <EventFlyersField
              items={flyers.map((flyer) => ({
                id: flyer.id,
                url: flyer.previewUrl,
                status: flyer.file ? undefined : "uploaded",
                sizeCaption: flyer.file
                  ? `${(flyer.file.size / (1024 * 1024)).toFixed(1)} MB`
                  : null,
              }))}
              onAddFiles={handleFlyersAdd}
              onRemove={handleFlyerRemove}
              onMove={handleFlyerMove}
              disabled={isSaving}
            />
          ) : null
        }
      />
      <div className="user-edit-page__actions">
        <Button type="submit" loading={isSaving} loadingLabel="Saving…">
          Save changes
        </Button>
        <Button variant="secondary" onClick={() => navigate(returnPath)} disabled={isSaving}>
          Cancel
        </Button>
        {canWithdraw && (
          <button
            type="button"
            className="user-edit-page__withdraw"
            onClick={() => setShowWithdrawConfirm(true)}
            disabled={isSaving}
          >
            Withdraw submission
          </button>
        )}
      </div>
    </form>
  );
}
