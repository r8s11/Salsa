import { useMemo } from "react";
import AdminFilterDrawer, { type FilterSection, type FilterOption } from "../common/AdminFilterDrawer";
import {
  ORGANIZER_TYPE_LABEL,
  type RequestFilters,
} from "../../model/organizerRequestsQuery";
import { ACCOUNT_STATUS_LABEL } from "../../model/usersQuery";
import { toggleArrayItem } from "../../../../shared/utils/toggleArrayItem";

interface AdminOrganizerRequestsFilterDrawerProps {
  open: boolean;
  filters: RequestFilters;
  onFiltersChange: (filters: RequestFilters) => void;
  onClose: () => void;
}

const TYPE_OPTIONS: FilterOption[] = [
  { value: "promoter", label: ORGANIZER_TYPE_LABEL.promoter },
  { value: "dance-studio", label: ORGANIZER_TYPE_LABEL["dance-studio"] },
  { value: "dj", label: ORGANIZER_TYPE_LABEL.dj },
  { value: "venue", label: ORGANIZER_TYPE_LABEL.venue },
  { value: "dance-company", label: ORGANIZER_TYPE_LABEL["dance-company"] },
  { value: "festival", label: ORGANIZER_TYPE_LABEL.festival },
  { value: "independent", label: ORGANIZER_TYPE_LABEL.independent },
  { value: "other", label: ORGANIZER_TYPE_LABEL.other },
];

const STATUS_OPTIONS: FilterOption[] = [
  { value: "active", label: ACCOUNT_STATUS_LABEL.active },
  { value: "flagged", label: ACCOUNT_STATUS_LABEL.flagged },
  { value: "suspended", label: ACCOUNT_STATUS_LABEL.suspended },
  { value: "banned", label: ACCOUNT_STATUS_LABEL.banned },
];

const EMPTY_FILTERS: Pick<RequestFilters, "type" | "accountStatus" | "from" | "to"> = {
  type: [],
  accountStatus: [],
  from: null,
  to: null,
};

export default function AdminOrganizerRequestsFilterDrawer({
  open,
  filters,
  onFiltersChange,
  onClose,
}: AdminOrganizerRequestsFilterDrawerProps) {
  const sections = useMemo<FilterSection[]>(() => [
    {
      id: "organizer-type",
      label: "Organizer Type",
      type: "multiselect",
      options: TYPE_OPTIONS,
      value: filters.type,
      onToggle: (value) =>
        onFiltersChange({
          ...filters,
          type: toggleArrayItem(filters.type, value) as RequestFilters["type"],
        }),
    },
    {
      id: "organizer-status",
      label: "Account Status",
      type: "multiselect",
      options: STATUS_OPTIONS,
      value: filters.accountStatus,
      onToggle: (value) =>
        onFiltersChange({
          ...filters,
          accountStatus: toggleArrayItem(filters.accountStatus, value) as RequestFilters["accountStatus"],
        }),
    },
    {
      id: "organizer-from",
      label: "Requested after",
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