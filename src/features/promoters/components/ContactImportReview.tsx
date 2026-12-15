import type { ChannelConsent } from "./ConsentStatusBadge";
import { ConsentStatusBadge } from "./ConsentStatusBadge";

export type ImportRowStatus = "valid" | "duplicate" | "invalid" | "skipped";

/** One preview row as prepared by the parent. The component never parses
 *  files or decides validity — it only renders the parent's verdict. */
export interface ImportPreviewRow {
  id: string;
  /** Cell values by target field, in the parent's column order. Missing
   *  values render as "Not set", never fabricated. */
  fields: Record<string, string | null | undefined>;
  status: ImportRowStatus;
  /** Field-level issues the parent computed, keyed by target field. */
  issues?: Record<string, string[]>;
  /** Consent for the imported contact, per channel. Rendered only when the
   *  parent supplies it and `canViewConsent` allows it. */
  consent?: { email?: ChannelConsent; sms?: ChannelConsent };
  /** What an existing contact this row would merge into, when the parent
   *  has matched one. Display only — no merging happens here. */
  duplicateOf?: string;
}

export interface ImportColumnMapping {
  /** Header found in the uploaded file. */
  sourceColumn: string;
  /** Target contact field the parent mapped it to, or null when unmapped. */
  targetField: string | null;
}

export interface ImportSummary {
  fileName: string;
  /** Counts are the parent's; absent categories are simply not shown. */
  valid?: number;
  duplicates?: number;
  invalid?: number;
  skipped?: number;
}

export interface ContactImportReviewProps {
  summary?: ImportSummary;
  /** Target field labels, in display order. Defaults to the union of row keys. */
  columns?: string[];
  rows: ImportPreviewRow[];
  mappings?: ImportColumnMapping[];
  /** Whether contact consent details may be rendered. Defaults to false:
   *  consent is highlighted only when the parent explicitly allows it. */
  canViewConsent?: boolean;
  loading?: boolean;
  error?: string | null;
  /** Parent reports the outcome; nothing here implies the import ran. */
  onConfirm: () => void;
  onCancel: () => void;
  /** Disables confirm/cancel, e.g. while the parent is importing. */
  busy?: boolean;
  /** Parent-supplied label for the confirm action. */
  confirmLabel?: string;
}

const STATUS_LABEL: Record<ImportRowStatus, string> = {
  valid: "Valid",
  duplicate: "Duplicate candidate",
  invalid: "Invalid",
  skipped: "Skipped",
};

export function ContactImportReview({
  summary,
  columns,
  rows,
  mappings,
  canViewConsent = false,
  loading = false,
  error = null,
  onConfirm,
  onCancel,
  busy = false,
  confirmLabel = "Import contacts",
}: ContactImportReviewProps) {
  const derivedColumns = columns ?? [...new Set(rows.flatMap((row) => Object.keys(row.fields)))];
  const hasRows = rows.length > 0;
  const counts: Array<[string, number | undefined]> = summary
    ? [
        ["Valid rows", summary.valid],
        ["Duplicate candidates", summary.duplicates],
        ["Invalid rows", summary.invalid],
        ["Skipped rows", summary.skipped],
      ]
    : [];

  return (
    <section aria-label="Import contacts review">
      <h2>Review import</h2>

      {summary && (
        <p>
          File: {summary.fileName}
          {counts.filter(([, count]) => count !== undefined).map(([label, count]) => (
            <span key={label}> · {label}: {count}</span>
          ))}
        </p>
      )}

      {mappings && mappings.length > 0 && (
        <>
          <h3>Column mapping</h3>
          <ul>
            {mappings.map((mapping) => (
              <li key={mapping.sourceColumn}>
                {mapping.sourceColumn} → {mapping.targetField ?? "Not mapped"}
              </li>
            ))}
          </ul>
        </>
      )}

      {loading ? (
        <p role="status">Preparing import preview…</p>
      ) : error ? (
        <p role="alert">Could not prepare this import: {error}</p>
      ) : !hasRows ? (
        <p>No contact rows to review.</p>
      ) : (
        <table>
          <caption>Rows prepared from the uploaded file, with the parent&apos;s validity verdict for each.</caption>
          <thead>
            <tr>
              <th scope="col">Outcome</th>
              {derivedColumns.map((column) => (
                <th key={column} scope="col">{column}</th>
              ))}
              {canViewConsent && <th scope="col">Consent</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} data-status={row.status}>
                <th scope="row">
                  {STATUS_LABEL[row.status]}
                  {row.status === "duplicate" && row.duplicateOf && <> of {row.duplicateOf}</>}
                  {row.issues && Object.values(row.issues).flat().length > 0 && (
                    <ul>
                      {Object.entries(row.issues).flatMap(([field, messages]) =>
                        messages.map((message) => (
                          <li key={`${field}-${message}`}>{field}: {message}</li>
                        )),
                      )}
                    </ul>
                  )}
                </th>
                {derivedColumns.map((column) => (
                  <td key={column}>{row.fields[column]?.trim() ? row.fields[column] : "Not set"}</td>
                ))}
                {canViewConsent && (
                  <td>
                    {row.consent ? (
                      <ConsentStatusBadge email={row.consent.email} sms={row.consent.sms} variant="detailed" canViewSource />
                    ) : (
                      "Consent not known"
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <div>
        <button type="button" onClick={onCancel} disabled={busy}>Cancel import</button>
        <button type="button" onClick={onConfirm} disabled={busy || loading || !!error} aria-disabled={!hasRows || undefined}>
          {confirmLabel}
        </button>
      </div>
    </section>
  );
}
