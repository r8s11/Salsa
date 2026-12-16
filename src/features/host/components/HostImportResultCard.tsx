import { Link } from "react-router-dom";
import type { HostImportBatchSummary } from "../hooks/useHostEventImport";

export interface HostImportResultCardProps {
  importResult: HostImportBatchSummary;
  resetBatch: () => void;
}

export function HostImportResultCard({ importResult, resetBatch }: HostImportResultCardProps) {
  return (
    <article className="admin-card host-import-page__results">
      <h2>Import Complete</h2>
      <ul className="host-import-page__results-counts">
        <li>{importResult.totalRows} events processed</li>
        <li>{importResult.createdCount} created</li>
        <li>{importResult.failedCount} failed</li>
      </ul>
      {importResult.createdCount > 0 && (
        <p>
          Imported events are saved as drafts. To publish one, open it from My Events, choose Edit
          Event, then Publish Event.
        </p>
      )}
      {importResult.failedCount > 0 && (
        <div className="admin-banner admin-banner--error" role="alert">
          <p>The following rows failed to import:</p>
          <ul>
            {importResult.rows
              .filter((row) => row.outcome === "failed")
              .map((row) => (
                <li key={row.rowNumber}>
                  Row {row.rowNumber} — {row.title || "(no title)"}: {row.error}
                </li>
              ))}
          </ul>
        </div>
      )}
      <footer className="host-import-page__actions">
        <Link to="/host/events" className="admin-btn admin-btn--primary">
          View Events
        </Link>
        <button type="button" className="admin-btn admin-btn--secondary" onClick={resetBatch}>
          Import another file
        </button>
      </footer>
    </article>
  );
}
