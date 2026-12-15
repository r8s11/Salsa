export type ExportFormat = "csv" | "xlsx";
export type ExportState = "idle" | "loading" | "success" | "failed" | "permission-denied";

export interface GuestListExportActionProps {
  onExport: (format: ExportFormat) => void;
  formats?: ExportFormat[];
  format?: ExportFormat;
  onFormatChange?: (format: ExportFormat) => void;
  state?: ExportState;
  errorMessage?: string | null;
  disabled?: boolean;
}

export function GuestListExportAction({
  onExport,
  formats = ["csv"],
  format = formats[0],
  onFormatChange,
  state = "idle",
  errorMessage = null,
  disabled = false,
}: GuestListExportActionProps) {
  if (state === "permission-denied") {
    return (
      <p role="alert">You are not allowed to export this guest list.</p>
    );
  }
  const busy = state === "loading";
  return (
    <div>
      <p>Exports attendee names, emails, categories and check-in status. Keep the file private and handle it under your event's privacy rules.</p>
      {formats.length > 1 && (
        <label>
          Format{" "}
          <select
            value={format}
            disabled={disabled || busy}
            onChange={(e) => onFormatChange?.(e.target.value as ExportFormat)}
          >
            {formats.map((f) => (
              <option key={f} value={f}>
                {f.toUpperCase()}
              </option>
            ))}
          </select>
        </label>
      )}
      <button type="button" disabled={disabled || busy} aria-busy={busy} onClick={() => onExport(format)}>
        {busy ? "Preparing the export…" : "Export guest list"}
      </button>
      <p role="status">{state === "success" ? "Your export is ready." : ""}</p>
      {state === "failed" && (
        <p role="alert">{errorMessage ?? "The export did not finish. Please try again."}</p>
      )}
    </div>
  );
}
export default GuestListExportAction;
