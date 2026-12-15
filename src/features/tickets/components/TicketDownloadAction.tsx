export interface TicketDownloadActionProps { onDownload: () => void; disabled?: boolean; }
export function TicketDownloadAction({ onDownload, disabled = false }: TicketDownloadActionProps) { return <button type="button" disabled={disabled} onClick={onDownload}>Download ticket</button>; }
export default TicketDownloadAction;
