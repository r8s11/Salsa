export interface ConversionChartSectionProps {
  onMetricKeyChange: ((metricKey: string) => void) | undefined;
  metricKey: string | null | undefined;
  stages: { key: string; label: string; denominator?: number | null | undefined }[];
  conversions: Record<string, number | null> | undefined;
  stageDefinitions: Record<string, string> | undefined;
  reportingPeriod: string | null | undefined;
}

export function ConversionChartSection({
  onMetricKeyChange,
  metricKey,
  stages,
  conversions,
  stageDefinitions,
  reportingPeriod,
}: ConversionChartSectionProps) {
  return (
    <section aria-label="Conversion performance chart">
      <h2>Conversion performance</h2>
      {onMetricKeyChange ? (
        <label>
          Metric
          <select
            value={metricKey ?? ""}
            onChange={(event) => onMetricKeyChange(event.target.value)}
          >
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
              <td>
                {stage.label}
                {stage.denominator !== undefined
                  ? ` (denominator ${String(stage.denominator)})`
                  : ""}
              </td>
              <td>
                {conversions?.[stage.key] !== undefined && conversions?.[stage.key] !== null
                  ? String(conversions[stage.key])
                  : "Not available"}
              </td>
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
