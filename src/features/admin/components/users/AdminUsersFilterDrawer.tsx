import { useMemo } from "react";
import AdminFilterDrawer, { type FilterSection, type FilterOption } from "../common/AdminFilterDrawer";
import { ACCOUNT_KIND_LABEL, type AccountKind, type UserFilters } from "../../model/usersQuery";

interface AdminUsersFilterDrawerProps {
  open: boolean;
  filters: UserFilters;
  onFiltersChange: (filters: UserFilters) => void;
  onClose: () => void;
}

const KIND_OPTIONS: FilterOption[] = [
  { value: "profile", label: ACCOUNT_KIND_LABEL.profile },
  { value: "guest", label: ACCOUNT_KIND_LABEL.guest },
];

const EMPTY_FILTERS: Pick<UserFilters, "kind" | "from" | "to"> = {
  kind: null,
  from: null,
  to: null,
};

export default function AdminUsersFilterDrawer({
  open,
  filters,
  onFiltersChange,
  onClose,
}: AdminUsersFilterDrawerProps) {
  const sections = useMemo<FilterSection[]>(() => [
    {
      id: "user-kind",
      label: "Account Type",
      type: "select",
      options: KIND_OPTIONS,
      value: filters.kind ?? "",
      placeholder: "Any account type",
      onChange: (value) =>
        onFiltersChange({ ...filters, kind: (value as AccountKind) || null }),
    },
    {
      id: "user-from",
      label: "Joined after",
      type: "date",
      from: filters.from,
      to: filters.to,
      onFromChange: (value) => onFiltersChange({ ...filters, from: value }),
      onToChange: (value) => onFiltersChange({ ...filters, to: value }),
      fromPlaceholder: "From",
      toPlaceholder: "To",
    },
  ], [filters, onFiltersChange]);

  const handleClearAll = () => onFiltersChange({ ...filters, ...EMPTY_FILTERS });

  return (
    <AdminFilterDrawer
      open={open}
      title="More Filters"
      sections={sections}
      onClearAll={handleClearAll}
      onApply={onClose}
      onClose={onClose}
      applyLabel="Apply"
    />
  );
}