import "./AdminFilterChips.css";

export interface AdminFilterChip {
  key: string;
  label: string;
  onRemove: () => void;
}

interface AdminFilterChipsProps {
  chips: AdminFilterChip[];
  onClearAll: () => void;
  clearLabel?: string;
  /** Hide "clear all" until this many chips are active. */
  minChipsForClear?: number;
  className?: string;
  chipClassName?: string;
  clearClassName?: string;
}

/** Active-filter summary: one dismissible chip per filter, plus clear all. */
export default function AdminFilterChips({
  chips,
  onClearAll,
  clearLabel = "Clear all",
  minChipsForClear = 2,
  className,
  chipClassName,
  clearClassName,
}: AdminFilterChipsProps) {
  if (chips.length === 0) return null;

  const wrapperClassName = ["admin-filter-chips", className].filter(Boolean).join(" ");
  const chipClass = ["admin-chip", "admin-filter-chip", chipClassName].filter(Boolean).join(" ");
  const clearClass = ["admin-btn", "admin-btn--ghost", "admin-filter-chips__clear", clearClassName]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={wrapperClassName} role="group" aria-label="Active filters">
      {chips.map((chip) => (
        <div key={chip.key} className={chipClass}>
          <span>{chip.label}</span>
          <button
            type="button"
            className="admin-filter-chip-dismiss"
            aria-label={`Remove ${chip.label} filter`}
            onClick={chip.onRemove}
          >
            ×
          </button>
        </div>
      ))}
      {chips.length >= minChipsForClear && (
        <button type="button" className={clearClass} onClick={onClearAll}>
          {clearLabel}
        </button>
      )}
    </div>
  );
}
