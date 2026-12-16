import { useRef } from "react";
import { X } from "lucide-react";
import { useAccessibleDialog } from "../../../../shared/a11y/useAccessibleDialog";
import { LiquidMetalField } from "@/components/ui/LiquidMetalField";
import "./AdminDialog.css";
import "./AdminFilterDrawer.css";

export type FilterFieldType = "select" | "multiselect" | "search" | "date" | "sort";

export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterSectionBase {
  id: string;
  label: string;
  type: FilterFieldType;
}

export interface SelectFilterSection extends FilterSectionBase {
  type: "select";
  options: FilterOption[];
  value: string | null;
  placeholder: string;
  onChange: (value: string | null) => void;
}

export interface MultiSelectFilterSection extends FilterSectionBase {
  type: "multiselect";
  options: FilterOption[];
  value: string[];
  onToggle: (value: string) => void;
  emptyText?: string;
}

export interface SearchFilterSection extends FilterSectionBase {
  type: "search";
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
}

export interface DateFilterSection extends FilterSectionBase {
  type: "date";
  from?: string | null;
  to?: string | null;
  onFromChange: (value: string | null) => void;
  onToChange: (value: string | null) => void;
  fromPlaceholder?: string;
  toPlaceholder?: string;
}

export interface SortFilterSection extends FilterSectionBase {
  type: "sort";
  options: FilterOption[];
  value: string;
  onChange: (value: string) => void;
}

export type FilterSection =
  | SelectFilterSection
  | MultiSelectFilterSection
  | SearchFilterSection
  | DateFilterSection
  | SortFilterSection;

export interface AdminFilterDrawerProps {
  open: boolean;
  title?: string;
  sections: FilterSection[];
  onClearAll?: () => void;
  onClose: () => void;
  onApply?: () => void;
  clearLabel?: string;
  applyLabel?: string;
  closeLabel?: string;
}

function renderSection(section: FilterSection) {
  switch (section.type) {
    case "select":
      return (
        <div className="admin-filter-drawer__field admin-field" key={section.id}>
          <label htmlFor={section.id}>{section.label}</label>
          <select
            id={section.id}
            className="admin-select"
            value={section.value ?? ""}
            onChange={(e) => section.onChange(e.target.value || null)}
          >
            <option value="">{section.placeholder}</option>
            {section.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      );

    case "multiselect":
      return (
        <fieldset className="admin-filter-drawer__multiselect" key={section.id}>
          <legend>{section.label}</legend>
          {section.value.length === 0 && section.emptyText && (
            <p className="admin-filter-drawer__empty">{section.emptyText}</p>
          )}
          {section.options.map((opt) => (
            <label key={opt.value} className="admin-filter-drawer__option">
              <input
                type="checkbox"
                checked={section.value.includes(opt.value)}
                onChange={(e) => section.onToggle(e.target.checked ? opt.value : opt.value)}
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </fieldset>
      );

    case "search":
      return (
        <div className="admin-filter-drawer__field admin-field" key={section.id}>
          <label htmlFor={section.id}>{section.label}</label>
          <LiquidMetalField>
            <input
              id={section.id}
              type="search"
              className="admin-input"
              value={section.value}
              placeholder={section.placeholder}
              onChange={(e) => section.onChange(e.target.value)}
            />
          </LiquidMetalField>
        </div>
      );

    case "date":
      return (
        <fieldset className="admin-filter-drawer__date-group" key={section.id}>
          <legend>{section.label}</legend>
          <div className="admin-filter-drawer__date-row">
            <div className="admin-field">
              <label htmlFor={`${section.id}-from`}>{section.fromPlaceholder ?? "From"}</label>
              <input
                id={`${section.id}-from`}
                type="date"
                className="admin-input"
                value={section.from ?? ""}
                onChange={(e) => section.onFromChange(e.target.value || null)}
              />
            </div>
            <div className="admin-field">
              <label htmlFor={`${section.id}-to`}>{section.toPlaceholder ?? "To"}</label>
              <input
                id={`${section.id}-to`}
                type="date"
                className="admin-input"
                value={section.to ?? ""}
                onChange={(e) => section.onToChange(e.target.value || null)}
              />
            </div>
          </div>
        </fieldset>
      );

    case "sort":
      return (
        <div className="admin-filter-drawer__field admin-field" key={section.id}>
          <label htmlFor={section.id}>{section.label}</label>
          <select
            id={section.id}
            className="admin-select"
            value={section.value}
            onChange={(e) => section.onChange(e.target.value)}
          >
            {section.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      );

    default:
      return null;
  }
}

export default function AdminFilterDrawer({
  open,
  title = "Filters",
  sections,
  onClearAll,
  onClose,
  onApply,
  clearLabel = "Clear all",
  applyLabel = "Apply",
  closeLabel = "Done",
}: AdminFilterDrawerProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const { onKeyDown, onBackdropClick, onDialogClick } = useAccessibleDialog({
    dialogRef,
    isOpen: open,
    onDismiss: onClose,
  });

  if (!open) return null;

  return (
    <div className="admin-dialog-overlay admin-filter-drawer__overlay" onClick={onBackdropClick}>
      <div
        ref={dialogRef}
        className="admin-filter-drawer admin-card"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onClick={onDialogClick}
        onKeyDown={onKeyDown}
      >
        <div className="admin-filter-drawer__header">
          <h2>{title}</h2>
          <button
            type="button"
            className="admin-icon-btn"
            aria-label={`Close ${title.toLowerCase()}`}
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="admin-filter-drawer__body">{sections.map(renderSection)}</div>

        <div className="admin-filter-drawer__footer">
          {onClearAll && (
            <button type="button" className="admin-btn admin-btn--ghost" onClick={onClearAll}>
              {clearLabel}
            </button>
          )}
          {onApply ? (
            <button type="button" className="admin-btn admin-btn--primary" onClick={onApply}>
              {applyLabel}
            </button>
          ) : (
            <button type="button" className="admin-btn admin-btn--primary" onClick={onClose}>
              {closeLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
