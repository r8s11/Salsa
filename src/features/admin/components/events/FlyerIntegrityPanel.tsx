import { useState } from "react";

const MAX_ROWS = 200;
const MAX_REPORT_BYTES = 512 * 1024;

type Flyer = { id: string; file: File; url: string | null };
type Intent = "draft" | "publish";
type Finding = { code: string; status: "pass" | "violation" | "inconclusive"; message: string };
type Report = { generated_at: string; rows: { id: string; findings: Finding[] }[] };

function readReport(value: unknown, batch: { id: string; flyers: Flyer[] }): Report {
  if (!value || typeof value !== "object") throw Error();
  const report = value as Partial<Report> & { version?: unknown; mode?: unknown; batch_id?: unknown };
  if (report.version !== 1 || report.mode !== "shadow" || report.batch_id !== batch.id ||
      typeof report.generated_at !== "string" || !Number.isFinite(Date.parse(report.generated_at)) ||
      !Array.isArray(report.rows) || report.rows.length !== batch.flyers.length) throw Error();
  for (const [index, row] of report.rows.entries()) {
    if (row?.id !== batch.flyers[index].id || !Array.isArray(row.findings) ||
        row.findings.length !== 9 || new Set(row.findings.map((finding) => finding?.code)).size !== 9 ||
        row.findings.some((finding) => !finding || typeof finding.code !== "string" ||
          !["pass", "violation", "inconclusive"].includes(finding.status) ||
          typeof finding.message !== "string" || finding.message.length > 200)) throw Error();
  }
  return { generated_at: report.generated_at, rows: report.rows };
}

export default function FlyerIntegrityPanel({ revision, confirmedCount, getFlyers }: {
  revision: readonly Flyer[];
  confirmedCount: number;
  getFlyers: () => Flyer[];
}) {
  const [batch, setBatch] = useState<{ id: string; intent: Intent; revision: typeof revision; flyers: Flyer[] }>();
  const [result, setResult] = useState<{ batchId: string; report?: Report }>();
  const current = batch?.revision === revision ? batch : undefined;
  const ready = current && result?.batchId === current.id ? result : undefined;

  function download(intent: Intent) {
    const flyers = getFlyers();
    if (!flyers.length || flyers.length > MAX_ROWS) return;
    const id = crypto.randomUUID();
    const input = { version: 1, batch_id: id, rows: flyers.map((flyer) => ({ id: flyer.id, facts: {
      channel: "bulk_flyer", intent, reviewed: true, required_fields: true,
      has_provenance: flyer.url ? true : null, timezone_valid: true,
    } })) };
    const url = URL.createObjectURL(new Blob([JSON.stringify(input)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "flyer-integrity-input.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    setBatch({ id, intent, revision, flyers });
  }

  async function load(file: File | undefined) {
    if (!current || !file) return;
    try {
      if (file.size > MAX_REPORT_BYTES) throw Error();
      const report = readReport(JSON.parse(await file.text()), current);
      setResult({ batchId: current.id, report });
    } catch {
      setResult({ batchId: current.id });
    }
  }

  return (
    <details className="admin-card bulk-flyers__integrity">
      <summary>Integrity check (optional)</summary>
      <p>Check confirmed flyers offline. This report does not approve or block any event.</p>
      <p>Download facts, then run <code>python -m scripts.integrity shadow &lt; flyer-integrity-input.json &gt; flyer-integrity-report.json</code> from the project folder.</p>
      {confirmedCount > MAX_ROWS ? <p>Check up to 200 confirmed flyers per batch.</p> : (
        <div className="bulk-flyers__bar-actions">
          <button type="button" className="admin-btn admin-btn--secondary" onClick={() => download("draft")}>Download draft facts</button>
          <button type="button" className="admin-btn admin-btn--secondary" onClick={() => download("publish")}>Download publication facts</button>
        </div>
      )}
      {current ? (
        <p><label>Load integrity report{" "}<input type="file" accept=".json,application/json" onChange={(event) => {
          void load(event.target.files?.[0]);
          event.target.value = "";
        }} /></label></p>
      ) : batch && <p role="status">Flyers changed. Download new facts to check again.</p>}
      {current && ready?.report ? (
        <>
          <p role="status">{current.intent === "draft" ? "Draft" : "Publication"} report. Last checked: <time dateTime={ready.report.generated_at}>{new Date(ready.report.generated_at).toLocaleString()}</time></p>
          <ul>
            {ready.report.rows.map((row, index) => (
              <li key={row.id}>
                <strong>{current.flyers[index].file.name}</strong> — {row.findings.filter((finding) => finding.status === "pass").length} checks passed.
                <ul>
                  {row.findings.filter((finding) => finding.status !== "pass").map((finding) => (
                    <li key={finding.code}>{finding.status === "violation" ? "Review" : "Not verified"}: {finding.message}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </>
      ) : ready && <p role="alert">This report does not match the downloaded batch or is not valid.</p>}
    </details>
  );
}
