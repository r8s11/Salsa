export interface CampaignSchedulePanelProps {
  /** Send-now option is supported (parent decides). */
  sendNow?: boolean;
  /** Schedule option is supported (parent decides). */
  schedule?: boolean;
  /** Selected date (yyyy-mm-dd); parent controls the value. */
  date?: string;
  /** Selected time (hh:mm); parent controls the value. */
  time?: string;
  /** Called when the date changes. */
  onDateChange?: (date: string) => void;
  /** Called when the time changes. */
  onTimeChange?: (time: string) => void;
  /** Timezone label to display; omit when the contract has none. */
  timezone?: string | null;
  /** Past date/time values are invalid. */
  invalid?: boolean;
  /** Panel is disabled (review state). */
  disabled?: boolean;
  loading?: boolean;
  error?: string | null;
}

export function CampaignSchedulePanel({
  sendNow = false,
  schedule = false,
  date,
  time,
  onDateChange,
  onTimeChange,
  timezone,
  invalid = false,
  disabled = false,
  loading = false,
  error = null,
}: CampaignSchedulePanelProps) {
  if (loading) return <p role="status">Loading schedule options…</p>;
  if (error) return <p role="alert">{error}</p>;

  return (
    <section aria-label="Campaign schedule panel" aria-disabled={disabled || undefined}>
      <h2>Campaign schedule</h2>
      <fieldset disabled={disabled}>
        <legend>Send options</legend>
        <label>
          <input type="checkbox" checked={sendNow} onChange={() => undefined} disabled={disabled} /> Send now
        </label>
        <label>
          <input type="checkbox" checked={schedule} onChange={() => undefined} disabled={disabled} /> Schedule
        </label>
      </fieldset>
      {(sendNow || schedule) ? (
        <div>
          <label>
            Date
            <input type="date" value={date ?? ""} onChange={(event) => onDateChange?.(event.target.value)} disabled={disabled} />
          </label>
          <label>
            Time
            <input type="time" value={time ?? ""} onChange={(event) => onTimeChange?.(event.target.value)} disabled={disabled} />
          </label>
          {timezone ? <p>Timezone: {timezone}</p> : null}
          {invalid ? <p role="alert">Date or time is invalid or in the past.</p> : null}
        </div>
      ) : null}
    </section>
  );
}

export default CampaignSchedulePanel;
