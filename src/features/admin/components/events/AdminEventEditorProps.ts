import type { DatabaseEvent } from "../../../events/model/types";
import type { EventTaxonomyTerm } from "../../../events/model/types";
import type { AdminEventForm } from "../../model/adminEventForm";
import type { ComposerIntent, ComposerSaved } from "../../model/eventComposerDraft";

export type AdminEventEditorProps = {
  initial: AdminEventForm;
  initialTaxonomyTerms: EventTaxonomyTerm[];
  heading: string;
  isSaving: boolean;
  error: string | null;
  eventId?: string;
  initialStatus?: DatabaseEvent["status"];
  initialOrganizerId?: string | null;
  seriesEvents?: DatabaseEvent[];
  flyerOwnerId?: string | null;
  onSubmit: (
    form: AdminEventForm,
    flyer: File | null,
    intent?: ComposerIntent,
    eventId?: string
  ) => Promise<ComposerSaved | void>;
  onCancel: () => void;
};
