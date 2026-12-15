import { AttendeeSearch } from "./AttendeeSearch";
import { AttendeeFilters, type FilterGroup, type FilterSelection } from "./AttendeeFilters";
import { AttendeeTable } from "./AttendeeTable";
import { AttendanceSummary } from "./AttendanceSummary";
import { GuestListExportAction } from "./GuestListExportAction";
import { ManualGuestEntry, type ManualGuestDraft } from "./ManualGuestEntry";
export interface GuestListPanelProps { search: string; onSearch: (v: string) => void; groups: FilterGroup[]; selection: FilterSelection; onSelection: (v: FilterSelection) => void; rows: { id: string; name: string; email?: string; registration?: string; attendance?: string }[]; checkedIn: number; total: number; onExport: () => void; guestDraft: ManualGuestDraft; onGuestDraft: (v: ManualGuestDraft) => void; onAddGuest: () => void; }
export function GuestListPanel(p: GuestListPanelProps) { return (<section><AttendanceSummary checkedIn={p.checkedIn} expectedAttendees={p.total} /><AttendeeSearch value={p.search} onChange={p.onSearch} /><AttendeeFilters groups={p.groups} selection={p.selection} onChange={p.onSelection} /><ManualGuestEntry value={p.guestDraft} onChange={p.onGuestDraft} onAdd={p.onAddGuest} /><AttendeeTable rows={p.rows} /><GuestListExportAction onExport={p.onExport} /></section>); }
export default GuestListPanel;
