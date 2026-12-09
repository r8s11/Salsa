import { useMemo } from "react";
import AdminFilterDrawer, {
  type FilterSection,
  type FilterOption,
} from "../common/AdminFilterDrawer";
import { CATEGORY_LABEL, type ActivityFilters } from "../../model/auditActivityQuery";
import { toggleArrayItem } from "../../../../shared/utils/toggleArrayItem";

interface AdminActivityFilterDrawerProps {
  open: boolean;
  filters: ActivityFilters;
  onFiltersChange: (filters: ActivityFilters) => void;
  onApply: () => void;
  onClose: () => void;
}

const CATEGORY_OPTIONS = [
  "events",
  "submissions",
  "users",
  "organizers",
  "venues",
  "taxonomy",
  "settings",
  "security",
] as const;

const TARGET_TYPE_OPTIONS: FilterOption[] = [
  { value: "event", label: "Event" },
  { value: "event_submission", label: "Submission" },
  { value: "profile", label: "User" },
  { value: "venue", label: "Venue" },
  { value: "school", label: "School" },
  { value: "instructor", label: "Instructor" },
  { value: "dj", label: "DJ" },
  { value: "taxonomy_term", label: "Taxonomy term" },
  { value: "organizer", label: "Organizer" },
  { value: "platform_settings", label: "Platform settings" },
];

const ACTION_OPTIONS: FilterOption[] = [
  { value: "event.created", label: "Event created" },
  { value: "event.approved", label: "Event published" },
  { value: "event.updated", label: "Event updated" },
  { value: "event.deleted", label: "Event deleted" },
  { value: "event.archived", label: "Event archived" },
  { value: "event.restored", label: "Event restored" },
  { value: "submission.created", label: "Submission received" },
  { value: "submission.approved", label: "Submission approved" },
  { value: "submission.rejected", label: "Submission rejected" },
  { value: "submission.edited", label: "Submission edited" },
  { value: "submission.withdrawn", label: "Submission withdrawn" },
  { value: "user.role_changed", label: "Role changed" },
  { value: "user.flagged", label: "Account flagged" },
  { value: "user.suspended", label: "Account suspended" },
  { value: "user.banned", label: "Account banned" },
  { value: "user.restored", label: "Access restored" },
  { value: "venue.created", label: "Venue created" },
  { value: "venue.merged", label: "Venue merged" },
  { value: "platform_settings.updated", label: "Settings updated" },
  { value: "platform_settings.access_policy_changed", label: "Access policy changed" },
  { value: "entity_claim.approved", label: "Entity claim approved" },
  { value: "entity_claim.rejected", label: "Entity claim rejected" },
  { value: "entity_member.added", label: "Team member added" },
  { value: "entity_member.updated", label: "Team member updated" },
  { value: "entity_member.removed", label: "Team member removed" },
];

const EMPTY_FILTERS: Pick<ActivityFilters, "actor" | "action" | "targetType"> = {
  actor: null,
  action: [],
  targetType: [],
};

export default function AdminActivityFilterDrawer({
  open,
  filters,
  onFiltersChange,
  onApply,
  onClose,
}: AdminActivityFilterDrawerProps) {
  const sections = useMemo<FilterSection[]>(
    () => [
      {
        id: "activity-category",
        label: "Category",
        type: "multiselect",
        options: CATEGORY_OPTIONS.map((opt) => ({ value: opt, label: CATEGORY_LABEL[opt] })),
        value: filters.category,
        onToggle: (value) =>
          onFiltersChange({
            ...filters,
            category: toggleArrayItem(filters.category, value) as ActivityFilters["category"],
          }),
      },
      {
        id: "activity-action",
        label: "Action (optional — narrows further)",
        type: "multiselect",
        options: ACTION_OPTIONS,
        value: filters.action,
        onToggle: (value) =>
          onFiltersChange({ ...filters, action: toggleArrayItem(filters.action, value) }),
      },
      {
        id: "activity-target",
        label: "Target type",
        type: "multiselect",
        options: TARGET_TYPE_OPTIONS,
        value: filters.targetType,
        onToggle: (value) =>
          onFiltersChange({ ...filters, targetType: toggleArrayItem(filters.targetType, value) }),
      },
      {
        id: "activity-actor",
        label: "Actor ID (UUID)",
        type: "search",
        value: filters.actor ?? "",
        placeholder: "e.g. 123e4567-e89b-...",
        onChange: (value) => onFiltersChange({ ...filters, actor: value || null }),
      },
    ],
    [filters, onFiltersChange]
  );

  const handleClearAll = () =>
    onFiltersChange({
      ...filters,
      ...EMPTY_FILTERS,
      category: [],
    });

  return (
    <AdminFilterDrawer
      open={open}
      title="More Filters"
      sections={sections}
      onClearAll={handleClearAll}
      onApply={onApply}
      onClose={onClose}
      applyLabel="Apply"
    />
  );
}
