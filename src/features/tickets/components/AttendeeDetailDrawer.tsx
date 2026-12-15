import type { ReactNode } from "react";

export interface AttendeeDetailDrawerProps { open: boolean; onClose: () => void; children: ReactNode; }
export function AttendeeDetailDrawer({ open, onClose, children }: AttendeeDetailDrawerProps) { if (!open) return null; return <aside role="dialog" aria-modal="true"><button onClick={onClose}>Close</button>{children}</aside>; }
export default AttendeeDetailDrawer;
