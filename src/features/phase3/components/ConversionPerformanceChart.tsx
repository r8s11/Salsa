export interface ConversionStage {
  key: string;
  label: string;
}

export interface ConversionPerformanceChartProps {
  /** Stages with labels; shown with denominators when supplied via stage definitions. */
  stages?: Array<{ key: string; label: string; denominator?: (number | null) }>;
  /** Conversion values keyed by stage key; supplied only for selected stages. */
  conversions?: Record<string, (number | null)>;
  /** Selected metric selector key; the parent decides. */
  metricKey?: string | null;
  /** Called when the metric selector changes. */
  onMetricKeyChange?: (metricKey: string) => void;
  /** Stage definitions; shown only when supplied. */
  stageDefinitions?: Record<string, string>;
  /** Reporting period; shown only when supplied. */
  reportingPeriod?: string | null;
  loading?: boolean;
  error?: string | null;
}

export function ConversionPerformanceChart({
  stages,
  conversions,
  metricKey,
  onMetricKeyChange,
  stageDefinitions,
  reportingPeriod,
  loading = false,
  error = null,
}: ConversionPerformanceChartProps) {
  if (loading) return <p role="status">Loading conversion performance chart…</p>;
  if (error) return <p role="alert">{error}</p>;
  if (!stages || stages.length === 0) {
    return <p role="status">No conversion stages supplied.</p>;
  }

  return (
    <section aria-label="Conversion performance chart">
      <h2>Conversion performance</h2>
      {onMetricKeyChange ? (
        <label>
          Metric
          <select value={metricKey ?? ""} onChange={(event) => onMetricKeyChange(event.target.value)}>
            {stages.map((stage) => (
              <option key={stage.key} value={stage.key}>
                {stage.label}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <table>
        <caption>Supplied conversion values by stage</caption>
        <thead>
          <tr>
            <th scope="col">Stage</th>
            <th scope="col">Conversion</th>
          </tr>
        </thead>
        <tbody>
          {stages.map((stage) => (
            <tr key={stage.key}>
              <td>{stage.label}{stage.denominator !== undefined ? ` (denominator ${String(stage.denominator)})` : ""}</td>
              <td>{conversions?.[stage.key] !== undefined && conversions?.[stage.key] !== null ? String(conversions[stage.key]) : "Not available"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {stageDefinitions ? (
        <ul>
          {Object.entries(stageDefinitions).map(([key, definition]) => (
            <li key={key}>
              <strong>{key}:</strong> {definition}
            </li>
          ))}
        </ul>
      ) : null}
      {reportingPeriod ? <p>Reporting period: {reportingPeriod}</p> : null}
    </section>
  );
}

export default ConversionPerformanceChart;
