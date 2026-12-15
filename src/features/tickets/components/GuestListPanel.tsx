import { AttendeeSearch } from "./AttendeeSearch";
import { AttendeeFilters } from "./AttendeeFilters";
import { AttendeeTable } from "./AttendeeTable";
import { AttendanceSummary } from "./AttendanceSummary";
import { GuestListExportAction } from "./GuestListExportAction";
import { ManualGuestEntry } from "./ManualGuestEntry";
export interface GuestListPanelProps { search: string; onSearch: (v: string) => void; status: string; onStatus: (v: string) => void; options: string[]; rows: { name: string; email: string; status: string }[]; checkedIn: number; total: number; onExport: () => void; guestName: string; onGuestName: (v: string) => void; onAddGuest: () => void; }
export function GuestListPanel(p: GuestListPanelProps) { return (<section><AttendanceSummary checkedIn={p.checkedIn} total={p.total} /><AttendeeSearch value={p.search} onChange={p.onSearch} /><AttendeeFilters status={p.status} onChange={p.onStatus} options={p.options} /><ManualGuestEntry name={p.guestName} onChange={p.onGuestName} onAdd={p.onAddGuest} /><AttendeeTable rows={p.rows} /><GuestListExportAction onExport={p.onExport} /></section>); }
export default GuestListPanel;
