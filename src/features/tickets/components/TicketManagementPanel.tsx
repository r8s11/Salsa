import { TicketTypeList, type TicketTypeListItem } from "./TicketTypeList";
import { TicketCapacitySummary } from "./TicketCapacitySummary";
import { TicketTypeForm, type TicketTypeFormErrors, type TicketTypeFormValue } from "./TicketTypeForm";

export type TicketManagementMode =
  | { kind: "list" }
  | { kind: "create" }
  | { kind: "edit"; initial: TicketTypeFormValue };

export interface TicketManagementPanelProps {
  items: TicketTypeListItem[];
  loading?: boolean;
  error?: string | null;
  canManage?: boolean;
  sold?: number;
  capacity?: number;
  reserved?: number;
  remaining?: number;
  progressPercent?: number;
  mode?: TicketManagementMode;
  formValue?: TicketTypeFormValue;
  formErrors?: TicketTypeFormErrors;
  onModeChange?: (mode: TicketManagementMode) => void;
  onFormChange?: (value: TicketTypeFormValue) => void;
  onFormSubmit?: (value: TicketTypeFormValue) => void;
  onEdit?: (id: string) => void;
  onDelete?: (id: string) => void;
  onRetry?: () => void;
}

export function TicketManagementPanel({
  items,
  loading = false,
  error = null,
  canManage = true,
  sold,
  capacity,
  reserved,
  remaining,
  progressPercent,
  mode = { kind: "list" },
  formValue,
  formErrors,
  onModeChange,
  onFormChange,
  onFormSubmit,
  onEdit,
  onDelete,
  onRetry,
}: TicketManagementPanelProps) {
  if (!canManage) {
    return <p>You do not have permission to manage ticket types for this event.</p>;
  }
  return (
    <section aria-label="Ticket types">
      <TicketCapacitySummary sold={sold} capacity={capacity} reserved={reserved} remaining={remaining} progressPercent={progressPercent} />
      {mode.kind === "list" ? (
        <TicketTypeList
          items={items}
          loading={loading}
          error={error}
          onAdd={onModeChange ? () => onModeChange({ kind: "create" }) : undefined}
          onEdit={onEdit}
          onDelete={onDelete}
          onRetry={onRetry}
        />
      ) : (
        formValue && (
          <TicketTypeForm
            mode={mode.kind}
            value={formValue}
            initialValue={mode.kind === "edit" ? mode.initial : undefined}
            errors={formErrors}
            onChange={onFormChange ?? (() => {})}
            onSubmit={onFormSubmit ?? (() => {})}
            onCancel={onModeChange ? () => onModeChange({ kind: "list" }) : undefined}
          />
        )
      )}
    </section>
  );
}
export default TicketManagementPanel;
