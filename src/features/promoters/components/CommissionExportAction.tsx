import { useState } from "react";

export interface ExportFormat {
  value: string;
  label: string;
}

export type ExportOutcome = { ok: true; message?: string } | { ok: false; message?: string };

export interface CommissionExportActionProps {
  formats: ExportFormat[];
  /** Describes what the export would contain, in the parent's words. */
  scope: string;
  onExport: (format: string) => Promise<ExportOutcome> | ExportOutcome;
  /** The parent includes sensitive totals when it authorizes it. */
  includesFinancials?: boolean;
  authorized?: boolean;
  unauthorizedMessage?: string;
}

export function CommissionExportAction({ formats, scope, onExport, includesFinancials = false, authorized = true, unauthorizedMessage }: CommissionExportActionProps) {
  const [format, setFormat] = useState(formats[0]?.value ?? "");
  const [state, setState] = useState<"idle" | "running" | "done" | "stopped">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  if (!authorized) {
    return <p role="status">{unauthorizedMessage ?? "You do not have access to export commission records."}</p>;
  }
  const run = async () => {
    setConfirming(false);
    setState("running");
    setMessage(null);
    try {
      const outcome = await onExport(format);
      setState(outcome.ok ? "done" : "stopped");
      setMessage(outcome.message ?? null);
    } catch {
      setState("stopped");
      setMessage(null);
    }
  };
  return (
    <section aria-label="Export commission records">
      <h2>Export</h2>
      <p>{scope}</p>
      <label htmlFor="export-format">Format</label>
      <select id="export-format" value={format} disabled={state === "running"} onChange={(e) => setFormat(e.target.value)}>
        {formats.map((f) => (
          <option key={f.value} value={f.value}>
            {f.label}
          </option>
        ))}
      </select>
      {confirming ? (
        <div role="alertdialog" aria-label="Confirm export">
          <p>
            Export {scope.toLowerCase()}?
            {includesFinancials && " This file includes financial totals. Only share it with people who may see them."}
          </p>
          <button type="button" onClick={run}>
            Yes, export
          </button>
          <button type="button" onClick={() => setConfirming(false)}>
            Cancel
          </button>
        </div>
      ) : (
        <button type="button" disabled={state === "running" || !format} onClick={() => setConfirming(true)}>
          {state === "running" ? "Preparing…" : "Export"}
        </button>
      )}
      {state === "done" && <p role="status">{message ?? "Your export is ready."}</p>}
      {state === "stopped" && <p role="alert">{message ?? "The export did not finish. Please try again."}</p>}
    </section>
  );
}
export default CommissionExportAction;
