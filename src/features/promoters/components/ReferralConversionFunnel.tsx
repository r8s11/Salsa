export interface FunnelStage {
  id: string;
  label: string;
  /** The parent's formatted count, shown as given. */
  count: string;
  /** Only rendered when the parent sends it; never derived here. */
  conversion?: string;
}

export interface ReferralConversionFunnelProps {
  stages: FunnelStage[];
  period?: string;
  scope?: string;
}

export function ReferralConversionFunnel({ stages, period, scope }: ReferralConversionFunnelProps) {
  return (
    <section aria-label="Referral conversion funnel">
      <h2>Referral funnel</h2>
      {period && <p>Period: {period}</p>}
      {scope && <p>Scope: {scope}</p>}
      {stages.length === 0 ? (
        <p>No funnel stages were supplied.</p>
      ) : (
        <>
          <ol aria-label="Funnel stages">
            {stages.map((stage, index) => (
              <li key={stage.id} data-step={index + 1}>
                <p>
                  <strong>{stage.label}</strong>
                </p>
                <p>{stage.count}</p>
                {stage.conversion != null && <p>{stage.conversion} from the previous stage</p>}
              </li>
            ))}
          </ol>
          <table>
            <caption>Funnel stages as supplied</caption>
            <thead>
              <tr>
                <th scope="col">Stage</th>
                <th scope="col">Count</th>
                <th scope="col">Conversion</th>
              </tr>
            </thead>
            <tbody>
              {stages.map((stage) => (
                <tr key={stage.id}>
                  <th scope="row">{stage.label}</th>
                  <td>{stage.count}</td>
                  <td>{stage.conversion ?? "Not supplied"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}
export default ReferralConversionFunnel;
