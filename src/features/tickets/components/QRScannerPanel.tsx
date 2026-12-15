import { useId, type ReactNode } from "react";

export type ScannerState =
  | "idle"
  | "requesting-permission"
  | "permission-denied"
  | "camera-unavailable"
  | "scanning"
  | "scan-received"
  | "error";

export interface QRScannerPanelProps {
  state?: ScannerState;
  /** The camera view the parent mounts (the scanning library is its choice). */
  cameraSlot?: ReactNode;
  /** Manual ticket lookup when the camera cannot be used. */
  manualLookup?: ReactNode;
  canSwitchCamera?: boolean;
  onSwitchCamera?: () => void;
  onRetry?: () => void;
  errorMessage?: string | null;
  lastScan?: string | null;
}

export function QRScannerPanel({
  state = "idle",
  cameraSlot,
  manualLookup,
  canSwitchCamera = false,
  onSwitchCamera,
  onRetry,
  errorMessage = null,
  lastScan = null,
}: QRScannerPanelProps) {
  const id = useId();
  const showCamera = state === "scanning" || state === "scan-received";
  return (
    <section aria-label="QR scanner" aria-describedby={`${id}-instructions`}>
      <h2>Scan a ticket</h2>
      <p id={`${id}-instructions`}>
        Point the camera at the ticket code, or enter the reference below if the camera will not work.
      </p>
      <div
        aria-hidden="true"
        style={{ minHeight: "12rem", display: "grid", placeItems: "center", outline: "2px dashed currentColor" }}
      >
        {showCamera ? cameraSlot ?? <p>Camera view</p> : <p>Camera is off</p>}
      </div>
      {state === "requesting-permission" && <p role="status">Asking for camera permission…</p>}
      {state === "permission-denied" && (
        <div role="alert">
          <p>The camera was not allowed. Allow it in your browser settings, or use the reference lookup.</p>
          {onRetry && (
            <button type="button" onClick={onRetry}>
              Try again
            </button>
          )}
        </div>
      )}
      {state === "camera-unavailable" && <p role="alert">This device has no usable camera. Use the reference lookup.</p>}
      {state === "scanning" && (
        <>
          <p role="status">Scanning…</p>
          {canSwitchCamera && onSwitchCamera && (
            <button type="button" onClick={onSwitchCamera}>
              Switch camera
            </button>
          )}
        </>
      )}
      {state === "scan-received" && (
        <p role="status">Code received{lastScan ? `: ${lastScan}` : ""}.</p>
      )}
      {state === "error" && (
        <div role="alert">
          <p>{errorMessage ?? "The scanner stopped. You can try again."}</p>
          {onRetry && (
            <button type="button" onClick={onRetry}>
              Try again
            </button>
          )}
        </div>
      )}
      {manualLookup && (
        <section aria-label="Look up by reference">
          <h3>Enter the reference</h3>
          {manualLookup}
        </section>
      )}
    </section>
  );
}
export default QRScannerPanel;
