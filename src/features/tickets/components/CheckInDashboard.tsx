import type { ComponentProps } from "react";

import { GuestListPanel } from "./GuestListPanel";
import { QRScannerPanel, type ScannerState } from "./QRScannerPanel";

export interface CheckInDashboardProps {
  panel: ComponentProps<typeof GuestListPanel>;
  scannerState?: ScannerState;
}

export function CheckInDashboard({ panel, scannerState }: CheckInDashboardProps) {
  return (
    <div>
      <GuestListPanel {...panel} />
      <QRScannerPanel state={scannerState} />
    </div>
  );
}
export default CheckInDashboard;
