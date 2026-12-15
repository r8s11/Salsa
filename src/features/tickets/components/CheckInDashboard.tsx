import type { ComponentProps } from "react";

import { GuestListPanel } from "./GuestListPanel";
import { QRScannerPanel } from "./QRScannerPanel";
export interface CheckInDashboardProps { panel: ComponentProps<typeof GuestListPanel>; onScan: (v: string) => void; scanning?: boolean; }
export function CheckInDashboard({ panel, onScan, scanning }: CheckInDashboardProps) { return <div><GuestListPanel {...panel} /><QRScannerPanel onScan={onScan} scanning={scanning} /></div>; }
export default CheckInDashboard;
