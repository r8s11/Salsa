export interface GrowthReportExportProps {
  /** Report types available from the parent. */
  reportTypes?: string[];
  /** Export formats available from the parent. */
  formats?: string[];
  /** Selected date range; shown only when supplied. */
  selectedDateRange?: string | null;
  /** Event/program scope; shown only when supplied. */
  eventScope?: string | null;
  /** Selected metric categories; shown only when supplied. */
  metricCategories?: string[];
  /** Privacy reminder; shown only when supplied. */
  privacyReminder?: string | null;
  state?: "loading" | "success" | "error" | "permission-restricted" | null;
  error?: string | null;
  loading?: boolean;
  onRequestExport?: (reportType: string) => void;
}

export function GrowthReportExport({
  reportTypes,
  formats,
  selectedDateRange,
  eventScope,
  metricCategories,
  privacyReminder,
  state,
  error,
  loading = false,
  onRequestExport,
}: GrowthReportExportProps) {
  if (loading || state === "loading") return <p role="status">Loading growth report export options…</p>;
  if (error || state === "error") return <p role="alert">{error ?? "The export request failed."}</p>;
  if (state === "permission-restricted") {
    return (
      <section aria-label="Growth report export">
        <h2>Growth report export</h2>
        <p>Permission restricted: your account cannot request report exports.</p>
      </section>
    );
  }
  return (
    <section aria-label="Growth report export">
      <h2>Growth report export</h2>
      {reportTypes && reportTypes.length > 0 ? <p>Report types: {reportTypes.join(", ")}</p> : null}
      {formats && formats.length > 0 ? <p>Formats: {formats.join(", ")}</p> : null}
      {selectedDateRange ? <p>Date range: {selectedDateRange}</p> : null}
      {eventScope ? <p>Event scope: {eventScope}</p> : null}
      {metricCategories && metricCategories.length > 0 ? <p>Metric categories: {metricCategories.join(", ")}</p> : null}
      {privacyReminder ? <p>Privacy reminder: {privacyReminder}</p> : null}
      {state === "success" ? <p>Report request recorded (not generated in this component).</p> : null}
      {onRequestExport ? (
        <div>
          {reportTypes?.map((reportType) => (
            <button key={reportType} type="button" onClick={() => onRequestExport(reportType)}>
              Request {reportType}
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}

export default GrowthReportExport;
