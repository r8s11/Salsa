export interface TicketCapacitySummaryProps {
  sold?: number;
  capacity?: number;
  reserved?: number;
  remaining?: number;
  progressPercent?: number;
  title?: string;
}

/**
 * Organizer-facing capacity summary. Every figure is supplied by the parent:
 * an omitted metric is left out, never drawn as zero, and progress is shown
 * only when a valid percentage exists.
 */
export function TicketCapacitySummary({
  sold,
  capacity,
  reserved,
  remaining,
  progressPercent,
  title = "Capacity",
}: TicketCapacitySummaryProps) {
  const derived = capacity !== undefined && capacity > 0 && sold !== undefined
    ? Math.round((sold / capacity) * 100)
    : undefined;
  const raw = progressPercent ?? derived;
  const percent = raw !== undefined && Number.isFinite(raw) ? Math.min(100, Math.max(0, raw)) : undefined;
  const rows: [string, number | undefined][] = [
    ["Capacity", capacity],
    ["Sold", sold],
    ["Reserved", reserved],
    ["Remaining", remaining],
  ];
  const shown = rows.filter(([, value]) => value !== undefined);
  return (
    <div role="group" aria-label={title}>
      <dl>
        {shown.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {percent !== undefined && (
        <div>
          <div aria-hidden="true" style={{ height: 4, background: "currentColor", width: `${percent}%` }} />
          <span>{percent}% of capacity</span>
        </div>
      )}
    </div>
  );
}
export default TicketCapacitySummary;
