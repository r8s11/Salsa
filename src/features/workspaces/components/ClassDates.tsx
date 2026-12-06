import "temporal-polyfill/global";
import { useId, useMemo, useState } from "react";
import { expandSchoolClass, resolveClassDate } from "../../calendar/model/schoolClasses";
import { timeZoneForDisplay } from "../../../shared/utils/timezone";
import { errorMessage, useClearClassChange, useSaveClassChange } from "../hooks/useEntityWorkspace";
import type { ClassChangeFields, SchoolClass, SchoolClassChange, SchoolProfile } from "../model";
import { formatTimeRange } from "../offeringForm";

const DATES_SHOWN = 6;

type Scope = SchoolClassChange["scope"];
type Action = "change" | "cancel" | "restore";
type Editing = { date: string; action: Action };

function dateLabel(date: string): string {
  return Temporal.PlainDate.from(date).toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

/**
 * The next dates of one weekly class, each changeable or cancellable for that
 * date only or for that date and every later date. Reads the same overlays the
 * public calendar resolves, so both surfaces show the same dates.
 */
export default function ClassDates({ entry, school }: { entry: SchoolClass; school: SchoolProfile }) {
  const save = useSaveClassChange(school.id);
  const clear = useClearClassChange(school.id);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [error, setError] = useState<string | null>(null);
  const listId = useId();

  const occurrences = useMemo(() => {
    const today = Temporal.Now.plainDateISO(timeZoneForDisplay({ metro: school.city }));
    return expandSchoolClass(
      {
        id: entry.id,
        series_id: entry.series_id,
        school_id: school.id,
        school_slug: school.slug,
        title: entry.title,
        weekday: entry.weekday,
        start_time: entry.start_time,
        duration_minutes: entry.duration_minutes,
        location: school.address_line1,
        city: school.city,
        room: entry.room,
        instructor_name: entry.instructor_name,
        notes: entry.notes,
        changes: entry.changes,
      },
      today,
      DATES_SHOWN,
      { includeCancelled: true }
    );
  }, [entry, school]);

  const changes = entry.changes ?? [];
  const changed = (date: string) =>
    changes.some((change) => change.local_date === date && change.scope === "occurrence" && !change.changes.cancelled);

  const apply = async (date: string, scope: Scope, fields: ClassChangeFields) => {
    setError(null);
    try {
      await save.mutateAsync({ seriesId: entry.series_id, localDate: date, scope, changes: fields });
      setEditing(null);
    } catch (failure) {
      setError(errorMessage(failure));
    }
  };

  const restoreOne = async (date: string) => {
    // A date cancelled by its own single-date change is restored by removing it;
    // one cancelled by a "from here on" change needs an explicit override.
    setError(null);
    const own = changes.find((change) => change.local_date === date && change.scope === "occurrence");
    try {
      if (own && own.changes.cancelled && Object.keys(own.changes).length === 1) {
        await clear.mutateAsync({ seriesId: entry.series_id, localDate: date, scope: "occurrence" });
      } else {
        await save.mutateAsync({ seriesId: entry.series_id, localDate: date, scope: "occurrence", changes: { cancelled: false } });
      }
    } catch (failure) {
      setError(errorMessage(failure));
    }
  };

  return (
    <div className="ws-dates">
      <button
        type="button"
        className="desk__action"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? "Hide dates" : "Dates"}
        <span className="admin-visually-hidden"> for {entry.title}</span>
      </button>
      {open && (
        <ul id={listId} className="ws-dates__list">
          {occurrences.map((occurrence) => {
            const label = dateLabel(occurrence.date);
            const isEditing = editing?.date === occurrence.date;
            return (
              <li key={occurrence.key} className="ws-dates__item" data-occurrence-key={occurrence.key}>
                <p className={`ws-dates__line${occurrence.cancelled ? " ws-dates__line--cancelled" : ""}`}>
                  <span className="ws-dates__date">{label}</span>
                  <span>{formatTimeRange(occurrence.start.slice(11), minutesBetween(occurrence.start, occurrence.end))}</span>
                  {occurrence.cancelled && (
                    <span className="ws-row__flag ws-row__flag--killed">Cancelled</span>
                  )}
                  {!occurrence.cancelled && changed(occurrence.date) && (
                    <span className="ws-row__flag ws-row__flag--unset">Changed</span>
                  )}
                </p>
                {!isEditing && (
                  <span className="ws-dates__actions">
                    {occurrence.cancelled ? (
                      <button type="button" className="desk__action" onClick={() => void restoreOne(occurrence.date)}>
                        Restore {label}
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="desk__action"
                          onClick={() => {
                            setError(null);
                            setEditing({ date: occurrence.date, action: "change" });
                          }}
                        >
                          Change {label}
                        </button>
                        <button
                          type="button"
                          className="desk__action"
                          onClick={() => {
                            setError(null);
                            setEditing({ date: occurrence.date, action: "cancel" });
                          }}
                        >
                          Cancel {label}
                        </button>
                      </>
                    )}
                  </span>
                )}
                {isEditing && editing && (
                  <DateScopeForm
                    entry={entry}
                    date={editing.date}
                    label={label}
                    action={editing.action}
                    pending={save.isPending}
                    error={error}
                    onSubmit={apply}
                    onClose={() => setEditing(null)}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
      {error && !editing && (
        <p className="ws-form__alert" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function minutesBetween(start: string, end: string): number {
  return Temporal.PlainDateTime.from(start.replace(" ", "T")).until(end.replace(" ", "T")).total({ unit: "minutes" });
}

function DateScopeForm({
  entry,
  date,
  label,
  action,
  pending,
  error,
  onSubmit,
  onClose,
}: {
  entry: SchoolClass;
  date: string;
  label: string;
  action: Action;
  pending: boolean;
  error: string | null;
  onSubmit: (date: string, scope: Scope, changes: ClassChangeFields) => Promise<void>;
  onClose: () => void;
}) {
  const current = resolveClassDate(entry, date);
  const [scope, setScope] = useState<Scope>("occurrence");
  const [startTime, setStartTime] = useState(current.start_time);
  const [duration, setDuration] = useState(String(current.duration_minutes));
  const [room, setRoom] = useState(current.room ?? "");
  const [problem, setProblem] = useState<string | null>(null);
  const name = useId();
  const verb = action === "cancel" ? "Cancel" : "Change";

  const submit = () => {
    if (action === "cancel") {
      void onSubmit(date, scope, { cancelled: true });
      return;
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)) return setProblem("Enter a start time.");
    const minutes = Number(duration);
    if (!/^\d+$/.test(duration) || minutes < 15 || minutes > 480) return setProblem("Duration is 15 to 480 minutes.");
    // Store only what differs from what this scope would otherwise inherit, so a
    // later change to another field is not frozen by this one.
    const base = resolveClassDate(entry, date, { scope, local_date: date });
    const next: ClassChangeFields = {};
    if (startTime !== base.start_time) next.start_time = startTime;
    if (minutes !== base.duration_minutes) next.duration_minutes = minutes;
    if (room.trim() !== (base.room ?? "")) next.room = room.trim() || null;
    if (Object.keys(next).length === 0) return setProblem("Change the time, length or room first.");
    setProblem(null);
    void onSubmit(date, scope, next);
  };

  return (
    <form
      className="ws-form ws-dates__form"
      aria-label={`${verb} ${label}`}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!pending) submit();
      }}
    >
      <fieldset className="ws-dates__scope">
        <legend>Apply to</legend>
        <label>
          <input type="radio" name={name} checked={scope === "occurrence"} onChange={() => setScope("occurrence")} />
          Only {label}
        </label>
        <label>
          <input type="radio" name={name} checked={scope === "future"} onChange={() => setScope("future")} />
          {label} and all later dates
        </label>
      </fieldset>
      {action === "change" && (
        <div className="ws-form__grid">
          <div className="admin-field ws-field">
            <label htmlFor={`${name}-start`}>Start time</label>
            <input id={`${name}-start`} className="admin-input" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
          </div>
          <div className="admin-field ws-field">
            <label htmlFor={`${name}-length`}>Duration (minutes)</label>
            <input id={`${name}-length`} className="admin-input" inputMode="numeric" value={duration} onChange={(e) => setDuration(e.target.value)} />
          </div>
          <div className="admin-field ws-field">
            <label htmlFor={`${name}-room`}>Room</label>
            <input id={`${name}-room`} className="admin-input" value={room} onChange={(e) => setRoom(e.target.value)} />
          </div>
        </div>
      )}
      {(problem || error) && (
        <p className="ws-form__alert" role="alert">
          {problem ?? error}
        </p>
      )}
      <div className="ws-form__actions">
        <button type="submit" className="desk__action desk__action--primary" disabled={pending}>
          {pending ? "Saving…" : action === "cancel" ? "Cancel class" : "Save change"}
        </button>
        <button type="button" className="desk__action" onClick={onClose} disabled={pending}>
          Keep as is
        </button>
      </div>
    </form>
  );
}
