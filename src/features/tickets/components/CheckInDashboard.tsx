import type { ReactNode } from "react";
import { GuestListPanel, type GuestListPanelProps } from "./GuestListPanel";
import type { ReactNode } from "react";
import { AttendanceSummary } from "./AttendanceSummary";
import { QRScannerPanel, type ScannerState } from "./QRScannerPanel";

export type ScanOutcome = "valid" | "invalid" | "already-used" | "cancelled" | "unrecognized";

const OUTCOME_COPY: Record<ScanOutcome, string> = {
  valid: "Ticket valid. Confirm check-in to record arrival.",
  invalid: "This ticket is not valid.",
  "already-used": "This ticket was already checked in.",
  cancelled: "This registration was cancelled.",
  unrecognized: "We do not recognize this code.",
};

export interface CheckInDashboardProps {
  eventTitle: string;
  summary?: GuestListPanelProps["summary"];
  scannerState?: ScannerState;
  /** Set only after the server validates the code; capture alone is never a result. */
  outcome?: ScanOutcome | null;
  outcomeName?: string;
  onConfirmCheckIn?: () => void;
  onScanAgain?: () => void;
  online?: boolean;
  manualLookup?: ReactNode;
  /** The guest list entry points, without duplicating the whole list. */
  search?: string;
  onSearchChange?: (value: string) => void;
  rows?: GuestListPanelProps["rows"];
}

export function CheckInDashboard({
  eventTitle,
  summary,
  scannerState = "idle",
  outcome = null,
  outcomeName,
  onConfirmCheckIn,
  onScanAgain,
  online = true,
  manualLookup,
  search,
  onSearchChange,
  rows = [],
}: CheckInDashboardProps) {
  return (
    <main>
      <h1>{eventTitle}</h1>
      {summary && <AttendanceSummary {...summary} />}
      {!online && (
        <p role="status">You are offline. Check-ins will be saved when the connection returns.</p>
      )}
      <QRScannerPanel state={scannerState} cameraSlot={undefined} manualLookup={manualLookup} />
      {scannerState === "scan-received" && (
        <section aria-label="Scan result">
          {outcome ? (
            <div role={outcome === "valid" ? "status" : "alert"}>
              <p>
                {OUTCOME_COPY[outcome]}
                {outcomeName ? ` (${outcomeName})` : ""}
              </p>
              {outcome === "valid" && onConfirmCheckIn && (
                <button type="button" onClick={onConfirmCheckIn}>
                  Confirm check-in
                </button>
              )}
              {outcome !== "valid" && onScanAgain && (
                <button type="button" onClick={onScanAgain}>
                  Scan another
                </button>
              )}
            </div>
          ) : (
            <p role="status">Code captured. Checking it with the server…</p>
          )}
        </section>
      )}
      {onSearchChange && (
        <section aria-label="Find an attendee">
          <GuestListPanel
            eventTitle={eventTitle}
            rows={rows}
            search={search}
            onSearchChange={onSearchChange}
          />
        </section>
      )}
    </main>
  );
}
export default CheckInDashboard;
