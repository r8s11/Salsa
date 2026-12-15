export interface GuestListExportActionProps { onExport: () => void; disabled?: boolean; }
export function GuestListExportAction({ onExport, disabled = false }: GuestListExportActionProps) { return <button type="button" disabled={disabled} onClick={onExport}>Export guest list</button>; }
export default GuestListExportAction;
