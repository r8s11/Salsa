import { useState } from "react";
import { AttendeeTable, type AttendeeTableRecord } from "./AttendeeTable";
import { AttendanceSummary } from "./AttendanceSummary";
import { AttendeeDetailDrawer, type AttendeeDetail } from "./AttendeeDetailDrawer";
import { GuestListExportAction, type ExportFormat, type ExportState } from "./GuestListExportAction";
import { ManualGuestEntry, type ManualGuestDraft } from "./ManualGuestEntry";
import type { FilterGroup, FilterSelection } from "./AttendeeFilters";
import type { AttendeeRowAction } from "./AttendeeRow";

export interface GuestListPanelProps {
  eventTitle: string;
  rows: AttendeeTableRecord[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  canManage?: boolean;
  search?: string;
  onSearchChange?: (value: string) => void;
  filterGroups?: FilterGroup[];
  filterSelection?: FilterSelection;
  onFilterChange?: (selection: FilterSelection) => void;
  summary?: { confirmedRegistrations?: number; checkedIn?: number; expectedAttendees?: number; walkIns?: number; attendancePercent?: number };
  detail?: AttendeeDetail | null;
  detailLoading?: boolean;
  detailError?: string | null;
  showContact?: boolean;
  showResponses?: boolean;
  rowActions?: (row: AttendeeTableRecord) => AttendeeRowAction[];
  onExport?: (format: ExportFormat) => void;
  exportFormats?: ExportFormat[];
  exportState?: ExportState;
  manualEntry?: {
    value: ManualGuestDraft;
    onChange: (value: ManualGuestDraft) => void;
    onAdd: () => void;
    onCancel?: () => void;
    errors?: Parameters<typeof ManualGuestEntry>[0]["errors"];
    duplicateWarning?: string | null;
    capacityNote?: string | null;
    loading?: boolean;
    error?: string | null;
  };
}

export function GuestListPanel({
  eventTitle,
  rows,
  loading = false,
  error = null,
  onRetry,
  canManage = true,
  search,
  onSearchChange,
  filterGroups,
  filterSelection,
  onFilterChange,
  summary,
  detail = null,
  detailLoading = false,
  detailError = null,
  showContact = false,
  showResponses = false,
  rowActions,
  onExport,
  exportFormats,
  exportState,
  manualEntry,
}: GuestListPanelProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [addingGuest, setAddingGuest] = useState(false);
  const selectedRow = rows.find((row) => row.id === openId) ?? null;

  if (!canManage) {
    return (
      <section aria-label="Guest list">
        <h1>{eventTitle}</h1>
        <p>You do not have permission to manage this guest list.</p>
      </section>
    );
  }
  return (
    <section aria-label="Guest list">
      <h1>{eventTitle}</h1>
      <AttendanceSummary
        confirmedRegistrations={summary?.confirmedRegistrations}
        checkedIn={summary?.checkedIn}
        expectedAttendees={summary?.expectedAttendees}
        walkIns={summary?.walkIns}
        attendancePercent={summary?.attendancePercent}
      />
      <AttendeeTable
        rows={rows}
        loading={loading}
        error={error}
        onRetry={onRetry}
        search={search}
        onSearchChange={onSearchChange}
        filterGroups={filterGroups}
        filterSelection={filterSelection}
        onFilterChange={onFilterChange}
        rowActions={
          rowActions ??
          ((row) => [
            {
              label: `View ${row.name}`,
              onAction: () => setOpenId(row.id),
            },
          ])
        }
      />
      <AttendeeDetailDrawer
        open={openId !== null}
        onClose={() => setOpenId(null)}
        attendee={
          detail ??
          (selectedRow
            ? {
                name: selectedRow.name,
                email: selectedRow.email,
                ticketType: selectedRow.ticketType,
                registration: selectedRow.registration,
                attendance: selectedRow.attendance,
              }
            : null)
        }
        loading={detailLoading}
        error={detailError}
        showContact={showContact}
        showResponses={showResponses}
      />
      {manualEntry && (
        <section aria-label="Manual entry">
          <button type="button" onClick={() => setAddingGuest((current) => !current)} aria-expanded={addingGuest}>
            Add a guest
          </button>
          {addingGuest && (
            <ManualGuestEntry
              value={manualEntry.value}
              onChange={manualEntry.onChange}
              onAdd={manualEntry.onAdd}
              onCancel={() => {
                setAddingGuest(false);
                manualEntry.onCancel?.();
              }}
              errors={manualEntry.errors}
              duplicateWarning={manualEntry.duplicateWarning}
              capacityNote={manualEntry.capacityNote}
              loading={manualEntry.loading}
              error={manualEntry.error}
            />
          )}
        </section>
      )}
      {onExport && <GuestListExportAction onExport={onExport} formats={exportFormats} state={exportState} />}
    </section>
  );
}
export default GuestListPanel;
