import { useId } from "react";

/** The admission categories event_attendees allows. */
export const ADMISSION_CATEGORIES = ["guest", "comp", "staff", "performer", "instructor", "walk_in"] as const;
export type AdmissionCategory = (typeof ADMISSION_CATEGORIES)[number];

export interface ManualGuestDraft {
  name: string;
  email?: string;
  category: AdmissionCategory;
  partySize?: number;
  notes?: string;
}

export interface ManualGuestEntryProps {
  value: ManualGuestDraft;
  onChange: (value: ManualGuestDraft) => void;
  onAdd: () => void;
  onCancel?: () => void;
  errors?: Partial<Record<keyof ManualGuestDraft, string>>;
  duplicateWarning?: string | null;
  capacityNote?: string | null;
  loading?: boolean;
  error?: string | null;
  disabled?: boolean;
}

export function ManualGuestEntry({
  value,
  onChange,
  onAdd,
  onCancel,
  errors = {},
  duplicateWarning = null,
  capacityNote = null,
  loading = false,
  error = null,
  disabled = false,
}: ManualGuestEntryProps) {
  const id = useId();
  const field = (key: keyof ManualGuestDraft) => ({
    id: `${id}-${key}`,
    "aria-invalid": !!errors[key],
    "aria-describedby": errors[key] ? `${id}-${key}-error` : undefined,
    disabled: disabled || loading,
  });
  const set = (patch: Partial<ManualGuestDraft>) => onChange({ ...value, ...patch });
  return (
    <fieldset disabled={disabled || loading}>
      <legend>Add a guest by hand</legend>
      <label htmlFor={`${id}-name`}>Name</label>
      <input {...field("name")} value={value.name} onChange={(e) => set({ name: e.target.value })} />
      {errors.name && <p id={`${id}-name-error`} role="alert">{errors.name}</p>}
      <label htmlFor={`${id}-email`}>Email (optional)</label>
      <input {...field("email")} type="email" value={value.email ?? ""} onChange={(e) => set({ email: e.target.value })} />
      {errors.email && <p id={`${id}-email-error`} role="alert">{errors.email}</p>}
      <label htmlFor={`${id}-category`}>Admission</label>
      <select {...field("category")} value={value.category} onChange={(e) => set({ category: e.target.value as AdmissionCategory })}>
        {ADMISSION_CATEGORIES.map((category) => (
          <option key={category} value={category}>
            {category.replace("_", " ")}
          </option>
        ))}
      </select>
      <label htmlFor={`${id}-partySize`}>Party size</label>
      <input {...field("partySize")} type="number" min={1} max={20} value={value.partySize ?? 1} onChange={(e) => set({ partySize: Number(e.target.value) })} />
      <label htmlFor={`${id}-notes`}>Notes</label>
      <textarea {...field("notes")} maxLength={500} value={value.notes ?? ""} onChange={(e) => set({ notes: e.target.value })} />
      {duplicateWarning && <p role="status">{duplicateWarning}</p>}
      {capacityNote && <p>{capacityNote}</p>}
      {error && <p role="alert">{error}</p>}
      <div>
        <button type="button" onClick={onAdd} disabled={disabled || loading}>
          {loading ? "Adding…" : "Confirm guest"}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} disabled={disabled || loading}>
            Cancel
          </button>
        )}
      </div>
    </fieldset>
  );
}
export default ManualGuestEntry;
