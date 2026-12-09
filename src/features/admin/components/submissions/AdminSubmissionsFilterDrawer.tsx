import { useMemo } from "react";
import AdminFilterDrawer, { type FilterSection, type FilterOption } from "../common/AdminFilterDrawer";
import type { EventSubmission, SubmissionStatus } from "../../model/submissions";

export interface SubmissionFilters {
  status: SubmissionStatus | null;
  submitter_name: string | null;
}

const SUBMISSION_STATUS_LABELS: Record<SubmissionStatus, string> = {
  pending: "Pending",
  in_review: "In Review",
  needs_information: "Needs Information",
  approved: "Approved",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

const STATUS_OPTIONS: FilterOption[] = [
  { value: "pending", label: SUBMISSION_STATUS_LABELS.pending },
  { value: "in_review", label: SUBMISSION_STATUS_LABELS.in_review },
  { value: "needs_information", label: SUBMISSION_STATUS_LABELS.needs_information },
  { value: "approved", label: SUBMISSION_STATUS_LABELS.approved },
  { value: "rejected", label: SUBMISSION_STATUS_LABELS.rejected },
  { value: "withdrawn", label: SUBMISSION_STATUS_LABELS.withdrawn },
];

const EMPTY_FILTERS: SubmissionFilters = {
  status: null,
  submitter_name: null,
};

interface AdminSubmissionsFilterDrawerProps {
  open: boolean;
  submissions: EventSubmission[];
  filters: SubmissionFilters;
  onFiltersChange: (filters: SubmissionFilters) => void;
  onClose: () => void;
}

export default function AdminSubmissionsFilterDrawer({
  open,
  submissions,
  filters,
  onFiltersChange,
  onClose,
}: AdminSubmissionsFilterDrawerProps) {
  const submitters = useMemo(
    () =>
      Array.from(
        new Set(submissions.map((s) => s.submitter_name).filter((v): v is string => Boolean(v)))
      ).sort(),
    [submissions]
  );

  const sections = useMemo<FilterSection[]>(() => [
    {
      id: "submission-status",
      label: "Status",
      type: "select",
      options: STATUS_OPTIONS,
      value: filters.status ?? "",
      placeholder: "Any status",
      onChange: (value) =>
        onFiltersChange({
          ...filters,
          status: (value as SubmissionStatus) || null,
        }),
    },
    {
      id: "submission-submitter",
      label: "Submitter",
      type: "select",
      options: submitters.map((name) => ({ value: name, label: name })),
      value: filters.submitter_name ?? "",
      placeholder: "Any submitter",
      onChange: (value) => onFiltersChange({ ...filters, submitter_name: value || null }),
    },
  ], [filters, onFiltersChange, submitters]);

  const handleClearAll = () => onFiltersChange({ ...filters, ...EMPTY_FILTERS });

  return (
    <AdminFilterDrawer
      open={open}
      title="Filter submissions"
      sections={sections}
      onClearAll={handleClearAll}
      onApply={onClose}
      onClose={onClose}
      applyLabel="Apply"
    />
  );
}