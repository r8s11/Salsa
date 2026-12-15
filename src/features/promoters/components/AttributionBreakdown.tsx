import { useId } from "react";

export interface BreakdownEntry {
  key: string;
  label: string;
  /** The parent's formatted value and optional share, never computed here. */
  value: string;
  share?: string;
}

export interface AttributionBreakdownProps {
  entries: BreakdownEntry[];
  metricLabel?: string;
  period?: string;
  /** "other" is just another supplied category; nothing is reassigned to it. */
  presentation?: "chart" | "table" | "both";
}

export function AttributionBreakdown({ entries, metricLabel, period, presentation = "both" }: AttributionBreakdownProps) {
  const id = useId();
  const hasZero = entries.some((e) => /^[^\d]*0([.,]0+)?[^\d]*$/.test(e.value.trim()));
  return (
    <section aria-label="Attribution breakdown">
      <h2>Where {metricLabel ?? "registrations"} came from</h2>
      {period && <p>Period: {period}</p>}
      {entries.length === 0 ? (
        <p>No sources were supplied for this period.</p>
      ) : (
        <>
          {presentation !== "table" && (
            <ul aria-label="Source mix" id={id}>
              {entries.map((entry) => (
                <li key={entry.key} data-key={entry.key}>
                  <p>
                    <strong>{entry.label}</strong>: {entry.value}
                    {entry.share != null && ` (${entry.share})`}
                  </p>
                </li>
              ))}
            </ul>
          )}
          {presentation !== "chart" && (
            <table>
              <caption>{metricLabel ?? "Registrations"} by source</caption>
              <thead>
                <tr>
                  <th scope="col">Source</th>
                  <th scope="col">Value</th>
                  <th scope="col">Share</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.key}>
                    <th scope="row">{entry.label}</th>
                    <td>{entry.value}</td>
                    <td>{entry.share ?? "Not supplied"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {hasZero && <p>Some sources have no activity this period; they are listed with a zero.</p>}
        </>
      )}
    </section>
  );
}
export default AttributionBreakdown;
