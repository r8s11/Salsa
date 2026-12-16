import { Plus } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";
import type { EntityWorkspace, Weekday } from "../model";
import { Link } from "react-router-dom";
import { postingPath } from "../model";

export type Editing = { mode: "new"; weekday: Weekday } | { mode: "edit"; id: string };

export interface TimetableStartPickerProps {
  editing: Editing | null;
  setEditing: Dispatch<SetStateAction<Editing | null>>;
  workspace: Extract<EntityWorkspace, { kind: "school" }>;
  schoolId: string;
}

export function TimetableStartPicker({
  editing,
  setEditing,
  workspace,
  schoolId,
}: TimetableStartPickerProps) {
  return (
    <section className="ws-starts" aria-labelledby="ws-starts-title">
      <h2 id="ws-starts-title" className="ws-add__title">
        What are you adding?
      </h2>
      <div className="ws-starts__grid">
        <div className="ws-start">
          <h3 className="ws-row__title">Weekly class</h3>
          <p id="ws-start-weekly" className="ws-note">
            Same day and time every week. It shows in the timetable on your public page and on the
            calendar each week. To change or cancel one date later, open Dates under the class.
          </p>
          <button
            type="button"
            className="desk__action desk__action--set"
            aria-describedby="ws-start-weekly"
            disabled={editing?.mode === "new"}
            onClick={() => setEditing({ mode: "new", weekday: 1 })}
          >
            <Plus size={14} aria-hidden /> Add a weekly class
          </button>
        </div>
        <div className="ws-start">
          <h3 className="ws-row__title">One-off event</h3>
          <p id="ws-start-one-off" className="ws-note">
            A workshop, bootcamp or social on one date. It shows on the calendar on that date only,
            never in the weekly timetable. The form tells you whether it publishes now or goes to
            review first.
          </p>
          {workspace.entity.status === "active" ? (
            <Link
              to={postingPath("school", schoolId, workspace.entity.slug, workspace.role)}
              className="desk__action"
              aria-describedby="ws-start-one-off"
            >
              Post a one-off event
            </Link>
          ) : (
            <p className="ws-note">You can post one once this listing is published.</p>
          )}
        </div>
      </div>
    </section>
  );
}
