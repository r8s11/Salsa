export interface QRScannerPanelProps { onScan: (value: string) => void; scanning?: boolean; }
export function QRScannerPanel({ onScan, scanning = false }: QRScannerPanelProps) { return <div role="region" aria-label="QR scanner">{scanning ? "Scanning…" : "Ready"}<button type="button" onClick={() => onScan("test")}>Simulate scan</button></div>; }
export default QRScannerPanel;
